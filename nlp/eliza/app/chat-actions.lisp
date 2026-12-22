;;; Explicit conversation commands and USER-only evaluation, moved unchanged.
;;; No renderer/input owner; canonical choices use ordinary source submission.
(library eliza-chat-model
  (export eliza-chat-submit! eliza-chat-clear-history! eliza-chat-new!
          eliza-chat-choose! eliza-chat-cancel-choice!))
(unless (guard (e ((error-object? e) #f)) (procedure? make-eliza-chat))
  (require "chat-state.lisp"))
(require "evaluate.lisp")
;; Optional scope-local integrations. Default submission has no new dependency.
;; A handler returns #f for ordinary input, or an existing command result.
;; Accepted observers run after history/score copies and cannot resubmit a turn.
(define %eliza-chat-command-handler (make-parameter #f))
(define %eliza-chat-accepted-observer (make-parameter #f))
(define %eliza-chat-lifecycle-observer (make-parameter #f))
(define %eliza-chat-context-menu (make-parameter #f))
(define %eliza-chat-response-menu (make-parameter #f))
(define %eliza-chat-topic-menu (make-parameter #f))
(define %eliza-chat-reply-handler (make-parameter #f))

(define (eliza-chat-clear-history! chat)
  "(eliza-chat-clear-history! chat) -- clear only presentation history and any
pending offer, preserving draft and conversation/scoring counters."
  (%eliza-chat-clear-history! chat #f))
(define (%eliza-chat-clear-history! chat keep-offer?)
  "(%eliza-chat-clear-history! chat keep-offer?) -- internal reset/clear presentation.
Topic memory, response rotation and sentiment statistics are unchanged. Logical
clearing is not secure erasure of strings already held elsewhere."
  (%eliza-chat-check chat)
  (let ((offer (and (not keep-offer?) (eliza-choice-offer (eliza-chat-session chat)))))
    (when offer (eliza-dismiss-choice! (eliza-chat-session chat) (car offer))))
  (%eliza-chat-close-sentiment! chat) (%eliza-chat-set-selected! chat #f)
  (%eliza-chat-set-history! chat '()) (%eliza-chat-set-size! chat 0)
  (%eliza-chat-set-dropped! chat 0) (%eliza-chat-set-offset! chat 0)
  (%eliza-chat-set-trace! chat #f) (%eliza-chat-set-explaining! chat #f)
  (%eliza-chat-set-notice! chat "View history cleared; session unchanged.")
  (when (%eliza-chat-lifecycle-observer)
    ((%eliza-chat-lifecycle-observer) chat 'clear))
  (if #f #f))

(define (eliza-chat-new! chat . profiles)
  "(eliza-chat-new! chat) -- explicitly reset session, UI history and draft.
Retain VADER/tracing choices and the current profile. An optional registered
profile id/descriptor explicitly switches-and-resets. No files or evaluation."
  (%eliza-chat-check chat)
  (when (> (length profiles) 1) (error "ELIZA chat: expected at most one profile"))
  (if (null? profiles) (eliza-reset! (eliza-chat-session chat))
      (eliza-reset! (eliza-chat-session chat) (car profiles)))
  (%eliza-chat-clear-history! chat #t)
  (%eliza-chat-set-draft! chat "") (%eliza-chat-set-cursor! chat 0)
  (%eliza-chat-set-notice! chat "New conversation; session and statistics reset.")
  (when (%eliza-chat-lifecycle-observer)
    ((%eliza-chat-lifecycle-observer) chat 'reset))
  (if #f #f))

(define (eliza-chat-cancel-choice! chat receipt)
  "(eliza-chat-cancel-choice! chat receipt) -- dismiss the current offer; preserve
draft/history and all response/scoring counters. Stale receipts refuse."
  (%eliza-chat-check chat)
  (eliza-dismiss-choice! (eliza-chat-session chat) receipt)
  (%eliza-chat-set-notice! chat "Choice cancelled; draft kept.") (if #f #f))

(define (eliza-chat-choose! chat receipt index)
  "(eliza-chat-choose! chat receipt index) -- submit a current option's canonical
input through the ordinary pipeline exactly once. Preserve composer draft/caret.
The accepted turn invalidates the receipt. Failure retains the offer for explicit
retry/Cancel. No evaluated callback, fake keyboard event or second reader."
  (%eliza-chat-check chat)
  (let ((source (eliza-choice-input (eliza-chat-session chat) receipt index))
        (draft (%eliza-chat-draft chat)) (cursor (%eliza-chat-cursor chat)))
    (dynamic-wind (lambda () #f)
      (lambda () (%eliza-chat-submit-source! chat source))
      (lambda () (%eliza-chat-set-draft! chat draft) (%eliza-chat-set-cursor! chat cursor)))))

(define (eliza-chat-submit! chat)
  "(eliza-chat-submit! chat) -- submit the draft once through normal response/
trace/scoring machinery. A current choice accepts a number or cancel; other
text remains free-form. Leading = explicitly evaluates one USER expression.
Return reply, error, command, empty or quit.
Direct eliza-chat-choose! preserves a pre-existing draft for graphical adapters."
  (%eliza-chat-check chat)
  (let ((handler (%eliza-chat-command-handler)))
    (or (and handler (handler chat)) (%eliza-chat-submit-base! chat))))

(define (%eliza-chat-submit-base! chat)
  (let* ((text (%eliza-chat-draft chat)) (command (string-downcase (string-trim text)))
         (offer (eliza-choice-offer (eliza-chat-session chat)))
         (number (and offer (<= 1 (string-length command) 2)
                      (every (lambda (c) (char<=? #\0 c #\9)) (string->list command))
                      (string->number command))))
    (cond
      ((and (> (string-length text) 0) (char=? (string-ref text 0) #\=))
       (%eliza-chat-evaluate! chat text))
      ((and offer (string=? command "cancel"))
       (eliza-chat-cancel-choice! chat (car offer))
       (eliza-chat-edit! chat 'clear-draft) 'command)
      (number
       (if (<= 1 number (length (caddr offer)))
           (let ((result (eliza-chat-choose! chat (car offer) (- number 1))))
             (unless (eq? result 'error) (eliza-chat-edit! chat 'clear-draft)) result)
           (begin (%eliza-chat-set-notice! chat "Invalid choice number; offer/draft kept.") 'command)))
      (else (%eliza-chat-submit-source! chat text)))))

(define (%eliza-chat-evaluate! chat text)
  ;; Parse/preflight before effects. Once evaluation begins, clear the draft so
  ;; continue/abort/reopen cannot implicitly replay a side-effecting expression.
  (let ((started? #f) (finished? #f))
    (guard (e ((error-object? e)
               (%eliza-chat-set-trace! chat #f) (%eliza-chat-set-explaining! chat #f)
               (%eliza-chat-close-sentiment! chat)
               (when (<= (%eliza-chat-next-id chat) 2147483647)
                 (%eliza-chat-add! chat 'error
                   (string-append (if started? "Lisp failed; effects may remain. Do not repeat blindly: "
                                      "Lisp not evaluated: ") (error-object-message e))))
               (%eliza-chat-set-notice! chat
                 (if started? "Lisp call failed; effects may remain, no automatic retry."
                     "Invalid Lisp command; edit the retained draft."))
               'error))
      (let ((datum (eliza-read-evaluation text)))
        (when (> (%eliza-chat-next-id chat) 2147483646) (error "ELIZA chat: message ID exhausted"))
        (let ((offer (eliza-choice-offer (eliza-chat-session chat))))
          (when offer (eliza-dismiss-choice! (eliza-chat-session chat) (car offer))))
        (%eliza-chat-set-trace! chat #f) (%eliza-chat-set-explaining! chat #f)
        (%eliza-chat-close-sentiment! chat)
        (%eliza-chat-add! chat 'lisp-input text)
        (eliza-chat-edit! chat 'clear-draft)
        (%eliza-chat-set-offset! chat 0) (%eliza-chat-set-notice! chat "Evaluating explicit Lisp...")
        (set! started? #t)
        (dynamic-wind (lambda () #f)
          (lambda ()
            (let ((result (eliza-evaluate-datum datum)))
              (%eliza-chat-add! chat 'lisp-result result)
              (set! finished? #t) (%eliza-chat-set-notice! chat "") 'reply))
          (lambda ()
            (unless finished?
              (%eliza-chat-set-notice! chat "Lisp call unwound; effects may remain, no automatic retry."))))))))

(define (%eliza-chat-submit-source! chat text)
  "(%eliza-chat-submit-source! chat text) -- shared canonical/source submission; return reply, error, command, empty or quit.
Explicit /new resets the session; /clear clears UI history only; /quit exits.
Explicit /why toggles the latest reply's trace view without sending/scoring it.
Other text goes unchanged to eliza-reply. Empty whitespace is not submitted.
On validation/scoring failure retain the draft and record a bounded Error message;
do not repeat a successful responder call. No user text is evaluated as Lisp."
  (%eliza-chat-check chat)
  (let* ((command (string-downcase (string-trim text)))
         (committed? #f))
    (cond
      ((string=? command "") 'empty)
      ((string=? command "/quit") 'quit)
      ((string=? command "/new") (eliza-chat-new! chat) 'command)
      ((string=? command "/profile")
       (eliza-chat-edit! chat 'clear-draft)
       (%eliza-chat-set-notice! chat
         (string-append "Profiles: " (string-join (map symbol->string (eliza-profile-ids)) ", ")
                        ". /profile NAME resets the conversation."))
       'command)
      ((string-prefix? "/profile " command)
       ;; Match registered names; never intern arbitrary user strings or guess
       ;; filenames to load/evaluate. An explicit switch resets before rebinding.
       (let* ((name (string-trim (substring (string-trim text) 9)))
              (id (let find ((ids (eliza-profile-ids)))
                    (and (pair? ids) (if (string=? (symbol->string (car ids)) name)
                                        (car ids) (find (cdr ids)))))))
         (if id
             (begin (eliza-chat-new! chat id)
                    (%eliza-chat-set-notice! chat (string-append "Profile: " name ". New conversation.")))
             (%eliza-chat-set-notice! chat "Unknown profile. /profile lists registered names; draft retained.")))
       'command)
      ((string=? command "/clear")
       (eliza-chat-clear-history! chat) (eliza-chat-edit! chat 'clear-draft) 'command)
      ((string=? command "/why")
       (eliza-chat-edit! chat 'clear-draft) (eliza-chat-toggle-explanation! chat) 'command)
       ((string=? command "/vader")
        (eliza-chat-edit! chat 'clear-draft) (eliza-chat-toggle-sentiment! chat) 'command)
       ((string-prefix? "/vader " command)
        (let ((id (string->number (string-trim (substring command 7)))))
          (if (and (exact-integer? id) (<= 1 id 2147483647))
              (begin (eliza-chat-edit! chat 'clear-draft) (eliza-chat-select-sentiment! chat id))
              (%eliza-chat-set-notice! chat "Use /vader ID; draft retained.")))
        'command)
      (else
        (guard (e ((error-object? e)
                   (%eliza-chat-set-trace! chat #f) (%eliza-chat-set-explaining! chat #f)
                   (if committed?
                       (begin
                         (eliza-chat-edit! chat 'clear-draft)
                         (%eliza-chat-set-notice! chat "Reply accepted; presentation failed. Do not resend."))
                       (begin
                         (when (<= (%eliza-chat-next-id chat) 2147483647)
                           (%eliza-chat-add! chat 'error (error-object-message e)))
                         (%eliza-chat-set-notice! chat "Not sent. Edit the retained draft and try again.")))
                   'error))
          ;; Compute first: rejected input does not masquerade as an accepted turn.
           (let* ((session (eliza-chat-session chat))
                  (message-id (%eliza-chat-next-id chat))
                 (room (when (> (%eliza-chat-next-id chat) 2147483646)
                         (error "ELIZA chat: message ID exhausted")))
                 (tracking? (if (%eliza-scorer session) #t #f))
                 (before (if (%eliza-stats session) (vector-ref (%eliza-stats session) 0) 0))
                  (handler (%eliza-chat-reply-handler))
                  (result (and (%eliza-chat-tracing? chat)
                    (if handler (handler chat text message-id #t) (eliza-reply/trace session text))))
                  (reply (if result (cdr (assq 'reply result))
                    (if handler (handler chat text message-id #f) (eliza-reply session text))))
                 (accepted (set! committed? #t))
                 (after (%eliza-stats session)))
            (%eliza-chat-set-trace! chat
              (and result (cons (cons 'message-id message-id) (cdr (assq 'trace result)))))
            (%eliza-chat-set-explaining! chat #f)
            (%eliza-chat-close-sentiment! chat)
            ;; A count increment proves this turn was measured. Never attach the
            ;; preceding turn's latest score to punctuation-only/farewell input.
            ;; The responder already called VADER: rendering must NOT call it again.
            (if tracking?
                (%eliza-chat-add! chat 'you text
                  (and after (= (vector-ref after 0) (+ before 1)) (vector-ref after 5))
                  (and (%eliza-chat-sentiment-detail? chat) after
                       (= (vector-ref after 0) (+ before 1)) (> (vector-length after) 6)
                       (vector-ref after 6)))
                (%eliza-chat-add! chat 'you text))
            (%eliza-chat-add! chat 'eliza reply)
             (eliza-chat-edit! chat 'clear-draft)
             (%eliza-chat-set-offset! chat 0) (%eliza-chat-set-notice! chat "")
             (when (%eliza-chat-accepted-observer)
               ((%eliza-chat-accepted-observer) chat message-id))
             (if (eliza-quit? text (eliza-session-profile session)) 'quit 'reply)))))))
