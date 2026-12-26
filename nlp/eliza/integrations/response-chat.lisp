;;; Phase28 controls over the ordinary Chat/workbench. No new owning loop.
(library eliza-response-chat
  (export eliza-response-chat-resume! eliza-response-selection-lines))
(unless (guard (e ((error-object? e) #f)) (procedure? eliza-enable-response-policy!))
  (require "response-policy.lisp"))
(unless (guard (e ((error-object? e) #f)) (procedure? eliza-chat-resume!))
  ;; Finite command callers can explicitly request state and dispatch only.
  ;; Direct imports retain the full Chat facade. Never catch a failed import.
  (let ((mode (guard (e ((error-object? e) #f)) %eliza-command-only?)))
    (if (and (procedure? mode) (eq? (mode) #t))
        (require "../app/chat-model.lisp")
        (require "../app/chat.lisp"))))

(define (eliza-response-selection-lines session)
  "(eliza-response-selection-lines session) -- inspect actual last selected reply
without matching/scoring/rotation. Full scores/provenance remain in copied query."
  (let ((selection (eliza-response-selection session)))
    (if (not selection) (list "No retained reply-selection decision.")
        (list (string-append "Reply selection: " (symbol->string (cdr (assq 'reason selection)))
                 (if (cdr (assq 'template-id selection))
                     (string-append " / " (symbol->string (cdr (assq 'template-id selection)))) ""))
              "Matched rule and explicit constraints precede weak wording cues."
              "VADER scores measure wording, not speaker emotion or logical truth."))))

(define (%eliza-response-status! chat)
  (%eliza-chat-set-notice! chat
    (if (cdr (assq 'enabled? (eliza-response-policy-settings (eliza-chat-session chat))))
         "VADER reply selection on; matched rules and memory unchanged."
        "VADER reply selection off; legacy rotation.")))

(define (%eliza-response-menu! chat action)
  (let ((session (eliza-chat-session chat)))
    (if (not (memq (eliza-profile-id (eliza-session-profile session)) '(original baseline)))
        (begin
          (unless (eq? action 'state)
            (%eliza-chat-set-notice! chat "Reply selection controls require ORIGINAL or BASELINE."))
          #f)
    (case action
      ((state) (cdr (assq 'enabled? (eliza-response-policy-settings session))))
      ((response-toggle)
       (if (cdr (assq 'enabled? (eliza-response-policy-settings session)))
           (eliza-disable-response-policy! session)
           (guard (e ((error-object? e) (%eliza-chat-set-notice! chat (error-object-message e))))
             (eliza-enable-response-policy! session)))
        (when (memq (eliza-profile-id (eliza-session-profile session)) '(original baseline))
         (%eliza-response-status! chat)))
      ((response-why)
        (%eliza-chat-set-notice! chat (car (eliza-response-selection-lines session))))))))

(define (%eliza-response-command! chat . controls)
  (let* ((text (string-downcase (string-trim (eliza-chat-draft chat))))
         (parts (filter (lambda (s) (not (string=? s ""))) (string-split text #\space)))
         (name (and (pair? parts) (car parts)))
         (argument (and (= (length parts) 2) (cadr parts)))
         (session (eliza-chat-session chat)))
      (or (let ((status (eliza-emotion-command! session (eliza-chat-draft chat))))
            (and status (begin (%eliza-chat-set-notice! chat status)
              (eliza-chat-edit! chat 'clear-draft) 'command)))
      (and (pair? controls) (car controls)
           (let ((status (eliza-baseline-control! (car controls) (eliza-chat-draft chat))))
             (and status (begin (%eliza-chat-set-notice! chat status)
                                (eliza-chat-edit! chat 'clear-draft) 'command))))
     (and (member name '("/response" "/intent" "/preference" "/wording"))
      (begin
        (guard (e ((error-object? e)
                   (%eliza-chat-set-notice! chat (error-object-message e))))
          (cond
            ((string=? name "/response")
             (cond
               ((equal? argument "on") (eliza-enable-response-policy! session) (%eliza-response-status! chat))
               ((equal? argument "off") (eliza-disable-response-policy! session) (%eliza-response-status! chat))
               ((equal? argument "why")
                (%eliza-chat-set-notice! chat (car (eliza-response-selection-lines session))))
               ((or (= (length parts) 1) (equal? argument "status")) (%eliza-response-status! chat))
               (else (%eliza-response-error "use /response on/off/status/why"))))
            (else
              (let* ((state (%eliza-response-selection session))
                     (metadata (and state (vector-ref state 5))))
                 (unless state (%eliza-response-error "enable response policy first"))
                 (%eliza-response-owned-state session)
                (cond
                  ((string=? name "/intent")
                   (let ((value (find (lambda (s) (equal? argument (symbol->string s)))
                                '(unspecified debugging factual-answer continue clarify))))
                     (unless value (%eliza-response-error "invalid intent"))
                     (eliza-response-policy-context! session value (cadr metadata) (caddr metadata))))
                  ((string=? name "/preference")
                   (let ((value (find (lambda (s) (equal? argument (symbol->string s)))
                                '(unspecified concise no-acknowledgment ask-help))))
                     (unless value (%eliza-response-error "invalid confirmed preference"))
                     (eliza-response-policy-context! session (car metadata) value (caddr metadata))))
                  (else
                    (let ((value
                      (cond ((equal? argument "reviewed") '())
                            ((equal? argument "unknown") '(unknown-language unknown-domain))
                            (else (let ((s (find (lambda (s) (equal? argument (symbol->string s)))
                                           '(quotation third-person sarcasm unsupported-language unsupported-domain))))
                                    (and s (list s)))))))
                      (unless (list? value) (%eliza-response-error "invalid wording limitation"))
                      (eliza-response-policy-context! session (car metadata) (cadr metadata) value))))
                (%eliza-chat-set-notice! chat "Explicit reply-selection constraints updated; no scoring."))))
          (eliza-chat-edit! chat 'clear-draft))
         'command)))))

(define (eliza-response-chat-resume! chat . flags)
  "(eliza-response-chat-resume! chat [stats?]) -- ordinary Chat/Author navigation
with ORIGINAL reply-selection controls. No implicit scoring or enable/reset.
Tools toggles/inspects; /response on/off/status/why, /intent, /preference, /wording.
Ctrl+E explains actual selection; Ctrl+D independently explains VADER arithmetic."
  (%eliza-chat-check chat)
  (when (> (length flags) 1) (%eliza-response-error "at most one stats flag"))
   (let ((stats? (and (pair? flags) (car flags)))
         (controls (and (eq? (eliza-profile-id (eliza-session-profile (eliza-chat-session chat))) 'baseline)
                        (make-eliza-baseline-controls (eliza-chat-session chat)))))
    (unless (boolean? stats?) (%eliza-response-error "expected Boolean stats flag"))
    (parameterize
      ((%eliza-chat-command-handler
         (lambda (target) (and (eq? target chat)
           (guard (e ((error-object? e) (%eliza-chat-set-notice! chat (error-object-message e)) 'error))
             (%eliza-response-command! chat controls)))))
       (%eliza-chat-response-menu
        (lambda (target action) (and (eq? target chat) (%eliza-response-menu! chat action))))
       (%eliza-chat-lifecycle-observer
         (lambda (target action)
             (when (eq? target chat)
               (when (eq? action 'clear) (%eliza-character-clear! (eliza-chat-session chat)))
              (when (eq? action 'reset) (%eliza-character-after-reset! (eliza-chat-session chat)))
              (when (and (eq? action 'reset) (not controls)
                         (eq? (eliza-profile-id (eliza-session-profile (eliza-chat-session chat))) 'baseline))
                (set! controls (make-eliza-baseline-controls (eliza-chat-session chat))))
             (when (and controls (memq action '(clear reset)))
               (vector-set! controls 1 #f) (vector-set! controls 2 #f)))
           (when (and (eq? target chat) (eq? action 'clear)
                      (let ((s (%eliza-response-selection (eliza-chat-session chat))))
                        (and (vector? s) (= (vector-length s) 8))))
            (let* ((state (%eliza-response-selection (eliza-chat-session chat)))
                   (metadata (vector-ref state 5)))
               (vector-set! state 5 (append (list 'unspecified (cadr metadata) '())
                                           (list-tail metadata 3)))
               (vector-set! state 6 #f)
               (let ((p (%eliza-baseline-persona state)))
                  (when p (vector-set! p 8 #f) (vector-set! p 9 (vector #f #f #f))
                    (vector-set! p 11 (%eliza-baseline-conversation-new)))))))))
      (eliza-chat-resume! chat stats?)))
  (if #f #f))
