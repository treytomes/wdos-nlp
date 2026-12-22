;;; Bounded chat state/projection. No command dispatcher, evaluator or renderer.
;;; Optional collection/trace settings remain explicit; import executes no actions.
(library eliza-chat-model
  (export make-eliza-chat eliza-chat? eliza-chat-session eliza-chat-history
          eliza-chat-message-scores
          eliza-chat-message-id eliza-chat-message-analysis eliza-chat-analysis-lines
          eliza-chat-set-sentiment-detail! eliza-chat-select-sentiment!
          eliza-chat-toggle-sentiment! eliza-chat-step-sentiment!
          eliza-chat-set-tracing! eliza-chat-trace eliza-chat-toggle-explanation!
          eliza-chat-history-count eliza-chat-dropped-count eliza-chat-draft
          eliza-chat-edit! eliza-chat-wrap eliza-chat-lines eliza-chat-scroll!))
;; A data-only image may already own canonical sessions without Chat types.
;; First UI import must not redefine their core record type.
(unless (guard (e ((error-object? e) #f)) (procedure? make-eliza))
  (require "../core/eliza.lisp"))
(require "markdown.lisp")

(define %eliza-chat-message-limit 64)
(define %eliza-chat-history-limit 32768)
(define %eliza-chat-message-size 8192)
(define %eliza-chat-draft-limit 4096)

(define-record-type <eliza-chat>
  (%make-eliza-chat session history size dropped draft cursor offset notice tracing trace explaining
                   next-id sentiment-detail selected sentiment-open saved-offset)
  eliza-chat?
  (session eliza-chat-session)
  (history %eliza-chat-history %eliza-chat-set-history!)
  (size %eliza-chat-size %eliza-chat-set-size!)
  (dropped eliza-chat-dropped-count %eliza-chat-set-dropped!)
  (draft %eliza-chat-draft %eliza-chat-set-draft!)
  (cursor %eliza-chat-cursor %eliza-chat-set-cursor!)
  (offset %eliza-chat-offset %eliza-chat-set-offset!)
  (notice %eliza-chat-notice %eliza-chat-set-notice!)
  (tracing %eliza-chat-tracing? %eliza-chat-set-tracing!)
  (trace %eliza-chat-trace %eliza-chat-set-trace!)
  (explaining %eliza-chat-explaining? %eliza-chat-set-explaining!)
  (next-id %eliza-chat-next-id %eliza-chat-set-next-id!)
  (sentiment-detail %eliza-chat-sentiment-detail? %eliza-chat-set-detail!)
  (selected %eliza-chat-selected %eliza-chat-set-selected!)
  (sentiment-open %eliza-chat-sentiment-open? %eliza-chat-set-sentiment-open!)
  (saved-offset %eliza-chat-saved-offset %eliza-chat-set-saved-offset!))
(define %eliza-chat-type <eliza-chat>)

(define (%eliza-chat-check chat)
  "(%eliza-chat-check chat) -- reject values not made by this model."
  (unless (eliza-chat? chat) (error "ELIZA chat: expected a chat model")))

(define (make-eliza-chat . sessions)
  "(make-eliza-chat [session]) -- make an independent, empty presentation model.
The supplied ELIZA session is reused, not reset. History is at most 64 messages
and 32768 scalar characters; this is separate from ELIZA topic memory. No I/O."
  (when (> (length sessions) 1) (error "ELIZA chat: expected at most one session"))
  (let ((session (if (null? sessions) (make-eliza) (car sessions))))
    (%eliza-session-check session)
    (%make-eliza-chat session '() 0 0 "" 0 0 "" #f #f #f 1 #f #f #f 0)))

(define (%eliza-chat-close-sentiment! chat)
  (when (%eliza-chat-sentiment-open? chat)
    (%eliza-chat-set-sentiment-open! chat #f)
    (%eliza-chat-set-offset! chat (%eliza-chat-saved-offset chat))))

(define (eliza-chat-set-sentiment-detail! chat enabled?)
  "(eliza-chat-set-sentiment-detail! chat enabled?) -- opt into future VADER detail.
Require sentiment.lisp first. Disabling clears retained detail and selection but
preserves message scores/statistics and draft. Reset retains this choice."
  (%eliza-chat-check chat)
  (unless (boolean? enabled?) (error "ELIZA chat: expected Boolean detail flag"))
  (when enabled? (eliza-enable-sentiment-trace! (eliza-chat-session chat)))
  (unless enabled?
    (when (%eliza-scorer (eliza-chat-session chat))
      (eliza-enable-sentiment! (eliza-chat-session chat)))
    (%eliza-chat-close-sentiment! chat)
    (%eliza-chat-set-selected! chat #f)
    (for-each (lambda (entry) (set-car! (list-tail entry 4) #f)) (%eliza-chat-history chat)))
  (%eliza-chat-set-detail! chat enabled?)
  (if #f #f))

(define (%eliza-chat-entry chat index)
  (%eliza-chat-check chat)
  (unless (and (exact-integer? index) (<= 0 index) (< index (eliza-chat-history-count chat)))
    (error "ELIZA chat: invalid message index"))
  (list-ref (%eliza-chat-history chat) index))

(define (eliza-chat-message-id chat index)
  "(eliza-chat-message-id chat index) -- stable positive ID of a retained message."
  (list-ref (%eliza-chat-entry chat index) 3))

(define (eliza-chat-message-analysis chat index)
  "(eliza-chat-message-analysis chat index) -- copied version-1 VADER evidence or #f.
Only accepted analyzed user messages have evidence; no latest-session fallback."
  (let ((analysis (list-ref (%eliza-chat-entry chat index) 4)))
    (and analysis (vader-trace-copy analysis))))

(define (eliza-chat-analysis-lines chat index)
  "(eliza-chat-analysis-lines chat index) -- copied CLI wording explanation, without scoring."
  (let ((analysis (eliza-chat-message-analysis chat index)))
    (if analysis (vader-trace-lines analysis)
        (list (string-copy "No stored VADER analysis for this message.")))))

(define (%eliza-chat-analysis-entries chat)
  (filter (lambda (entry) (list-ref entry 4)) (%eliza-chat-history chat)))

(define (eliza-chat-select-sentiment! chat id)
  "(eliza-chat-select-sentiment! chat id) -- expand one retained analyzed ID; preserve draft/review."
  (%eliza-chat-check chat)
  (unless (and (exact-integer? id) (<= 1 id 2147483647))
    (error "ELIZA chat: invalid message ID"))
  (let ((entry (find (lambda (e) (= (list-ref e 3) id)) (%eliza-chat-analysis-entries chat))))
    (if (not entry)
        (%eliza-chat-set-notice! chat "No stored VADER detail for that retained ID.")
        (begin
          (unless (%eliza-chat-sentiment-open? chat)
            (%eliza-chat-set-saved-offset! chat (%eliza-chat-offset chat)))
          (%eliza-chat-set-explaining! chat #f)
          (%eliza-chat-set-selected! chat id)
          (%eliza-chat-set-sentiment-open! chat #t)
          (%eliza-chat-set-offset! chat 2147483647)
          (%eliza-chat-set-notice! chat "Ctrl+D close | Ctrl+Shift+D older | Ctrl+Alt+D newer"))))
  (if #f #f))

(define (eliza-chat-toggle-sentiment! chat)
  "(eliza-chat-toggle-sentiment! chat) -- expand selected/latest analyzed message or close."
  (%eliza-chat-check chat)
  (if (%eliza-chat-sentiment-open? chat) (%eliza-chat-close-sentiment! chat)
      (let ((entries (%eliza-chat-analysis-entries chat)))
        (if (null? entries) (%eliza-chat-set-notice! chat "No retained VADER detail; collection is optional.")
            (eliza-chat-select-sentiment! chat
              (or (%eliza-chat-selected chat) (list-ref (car (reverse entries)) 3))))))
  (if #f #f))

(define (eliza-chat-step-sentiment! chat direction)
  "(eliza-chat-step-sentiment! chat direction) -- older (-1)/newer (+1) analyzed message."
  (%eliza-chat-check chat)
  (unless (memv direction '(-1 1)) (error "ELIZA chat: expected -1 or 1"))
  (let* ((entries (%eliza-chat-analysis-entries chat))
         (ids (map (lambda (e) (list-ref e 3)) entries))
         (current (or (%eliza-chat-selected chat) 2147483647))
         (eligible (filter (lambda (id) (if (= direction -1) (< id current) (> id current))) ids)))
    (if (null? eligible) (%eliza-chat-set-notice! chat "No further retained analyzed message.")
        (eliza-chat-select-sentiment! chat
          (if (= direction -1) (car (reverse eligible)) (car eligible)))))
  (if #f #f))

(define (eliza-chat-set-tracing! chat enabled?)
  "(eliza-chat-set-tracing! chat enabled?) -- explicitly enable future tracing; no reply/scoring effects.
Require trace.lisp before enabling. Store only the latest trace (128 events,
16384 string scalars, 4096 copied data nodes). Disable clears it and the why view;
reset/view clear also remove it while retaining the tracing choice."
  (%eliza-chat-check chat)
  (unless (boolean? enabled?) (error "ELIZA chat: expected a Boolean trace flag"))
  (when enabled?
    (unless (procedure? eliza-reply/trace) (error "ELIZA chat: require trace.lisp first")))
  (%eliza-chat-set-tracing! chat enabled?)
  (unless enabled?
    (%eliza-chat-set-trace! chat #f) (%eliza-chat-set-explaining! chat #f)
    (%eliza-chat-set-offset! chat 0))
  (if #f #f))

(define (eliza-chat-trace chat)
  "(eliza-chat-trace chat) -- independent copy of the latest successful reply trace, or #f.
No trace history, automatic persistence, session authority or responder replay."
  (%eliza-chat-check chat)
  (and (%eliza-chat-trace chat) (eliza-trace-copy (%eliza-chat-trace chat))))

(define (eliza-chat-toggle-explanation! chat)
  "(eliza-chat-toggle-explanation! chat) -- toggle the latest reply's why view; retain the draft.
Tracing is off by default. No current trace means a notice, never fabricated reasoning."
  (%eliza-chat-check chat)
  (%eliza-chat-close-sentiment! chat)
  (cond
    ((not (%eliza-chat-tracing? chat))
     (%eliza-chat-set-notice! chat "Tracing is off; enable eliza-app-trace? in init.lisp."))
    ((not (%eliza-chat-trace chat))
     (%eliza-chat-set-notice! chat "No trace for the latest reply attempt."))
    (else
      (%eliza-chat-set-explaining! chat (not (%eliza-chat-explaining? chat)))
      (%eliza-chat-set-offset! chat (if (%eliza-chat-explaining? chat) 2147483647 0))
      (%eliza-chat-set-notice! chat "Ctrl+E toggles why/conversation; draft preserved.")))
  (if #f #f))

(define (eliza-chat-history chat)
  "(eliza-chat-history chat) -- return copied (role text) entries, oldest first.
Mutating the returned lists/strings cannot change model history. Per-message
score snapshots are available separately through eliza-chat-message-scores."
  (%eliza-chat-check chat)
  (map (lambda (entry) (list (car entry) (string-copy (cadr entry))))
       (%eliza-chat-history chat)))

(define (%eliza-chat-copy-scores scores)
  "(%eliza-chat-copy-scores scores) -- copy four bounded VADER numeric fields, or #f.
Keep no scorer closures or references to the session's mutable latest-score list."
  (and scores
       (map (lambda (key)
              (let* ((entry (assq key scores)) (value (and entry (cdr entry))))
                (unless (and (real? value) (<= (if (eq? key 'compound) -1 0) value 1))
                  (error "ELIZA chat: invalid sentiment snapshot"))
                (cons key value)))
            '(neg neu pos compound))))

(define (eliza-chat-message-scores chat index)
  "(eliza-chat-message-scores chat index) -- copied scores for one retained message, or #f.
Index is zero-based in eliza-chat-history. Assistant/error/unscored messages have
no scores. Old snapshots remain unchanged as new turns update the session."
  (%eliza-chat-check chat)
  (unless (and (exact-integer? index) (<= 0 index) (< index (eliza-chat-history-count chat)))
    (error "ELIZA chat: invalid message index"))
  (let ((entry (list-ref (%eliza-chat-history chat) index)))
    (and (pair? (cddr entry)) (%eliza-chat-copy-scores (caddr entry)))))

(define (eliza-chat-history-count chat)
  "(eliza-chat-history-count chat) -- return retained message count, not sentiment turns."
  (%eliza-chat-check chat)
  (length (%eliza-chat-history chat)))

(define (eliza-chat-draft chat)
  "(eliza-chat-draft chat) -- return a copy of the current single-line draft."
  (%eliza-chat-check chat)
  (string-copy (%eliza-chat-draft chat)))

(define (%eliza-chat-add! chat role text . scores)
  "(%eliza-chat-add! chat role text [scores]) -- append a bounded, copied presentation message.
Evict oldest messages, never ELIZA topics or sentiment measurements. Oversized
rendered messages are visibly abbreviated; the original responder is unchanged.
An optional #f denotes enabled tracking with no measurement for this message."
  (when (> (length scores) 2) (error "ELIZA chat: expected scores and analysis"))
  (when (> (%eliza-chat-next-id chat) 2147483647) (error "ELIZA chat: message ID exhausted"))
  (let* ((text (if (> (string-length text) %eliza-chat-message-size)
                   (string-append (substring text 0 (- %eliza-chat-message-size 3)) "...")
                   (string-copy text)))
         (entry (list role text (and (pair? scores) (%eliza-chat-copy-scores (car scores)))
                      (%eliza-chat-next-id chat)
                      (and (pair? scores) (pair? (cdr scores)) (cadr scores)
                           (vader-trace-copy (cadr scores)))
                      (pair? scores)))
         (history (append (%eliza-chat-history chat) (list entry)))
         (size (+ (%eliza-chat-size chat) (string-length text))))
    (%eliza-chat-set-next-id! chat (+ 1 (%eliza-chat-next-id chat)))
    (let trim ((history history) (size size))
      (if (or (> (length history) %eliza-chat-message-limit) (> size %eliza-chat-history-limit))
          (begin
            (%eliza-chat-set-dropped! chat (+ 1 (eliza-chat-dropped-count chat)))
            (trim (cdr history) (- size (string-length (cadar history)))))
          (begin (%eliza-chat-set-history! chat history) (%eliza-chat-set-size! chat size))))
    (%eliza-chat-bound-detail! chat)))

(define (%eliza-chat-bound-detail! chat)
  ;; Aggregate detail <=32768 scalars and 32768 nodes. Older evidence becomes
  ;; an explicit compact measurement, never a substituted newest-message trace.
  (let ((scalars 0) (nodes 0))
    (for-each
      (lambda (entry)
        (let ((a (list-ref entry 4)))
          (when a
            (let ((s (+ (cdr (assq 'detail-scalars a))
                        (string-length (cdr (assq 'original a)))
                        (string-length (cdr (assq 'expanded a)))))
                  (n (cdr (assq 'detail-nodes a))))
              (if (or (> (+ scalars s) 32768) (> (+ nodes n) 32768))
                  (begin
                    (set-cdr! (assq 'events a) '())
                    (set-cdr! (assq 'original a) "")
                    (set-cdr! (assq 'expanded a) "")
                    (set-cdr! (assq 'omitted-events a) (cdr (assq 'event-count a)))
                    (set-cdr! (assq 'truncated? a) #t)
                    (set-cdr! (assq 'retention-omitted? a) #t)
                    (set-cdr! (assq 'detail-scalars a) 0)
                    (set-cdr! (assq 'detail-nodes a) 0))
                  (begin (set! scalars (+ scalars s)) (set! nodes (+ nodes n))))))))
      (reverse (%eliza-chat-history chat))))
  (when (and (%eliza-chat-selected chat)
             (not (find (lambda (e) (= (list-ref e 3) (%eliza-chat-selected chat)))
                        (%eliza-chat-analysis-entries chat))))
    (%eliza-chat-close-sentiment! chat)
    (%eliza-chat-set-selected! chat #f)))

(define (eliza-chat-edit! chat action . characters)
  "(eliza-chat-edit! chat action [character]) -- edit one single-line draft; return changed?.
Actions: insert, left, right, home, end, backspace, delete, clear-draft.
Insertion is one non-control scalar character; at most 4096 are retained.
Edits never call the responder or score sentiment. No selection or multiline mode."
  (%eliza-chat-check chat)
  (unless (and (symbol? action) (memq action '(insert left right home end backspace delete clear-draft)))
    (error "ELIZA chat: unknown edit action"))
  (unless (= (length characters) (if (eq? action 'insert) 1 0))
    (error "ELIZA chat: invalid edit arguments"))
  (let ((text (%eliza-chat-draft chat)) (cursor (%eliza-chat-cursor chat)))
    (case action
      ((insert)
       (let ((c (car characters)))
         (unless (and (char? c) (>= (char->integer c) 32) (not (= (char->integer c) 127)))
           (error "ELIZA chat: expected a non-control character"))
         (if (>= (string-length text) %eliza-chat-draft-limit)
             (begin (%eliza-chat-set-notice! chat "Draft limit: 4096 characters.") #f)
             (begin
               (%eliza-chat-set-draft! chat
                 (string-append (substring text 0 cursor) (string c) (substring text cursor)))
               (%eliza-chat-set-cursor! chat (+ cursor 1)) #t))))
      ((left) (%eliza-chat-set-cursor! chat (max 0 (- cursor 1))) (not (= cursor 0)))
      ((right) (%eliza-chat-set-cursor! chat (min (string-length text) (+ cursor 1)))
               (< cursor (string-length text)))
      ((home) (%eliza-chat-set-cursor! chat 0) (not (= cursor 0)))
      ((end) (%eliza-chat-set-cursor! chat (string-length text)) (not (= cursor (string-length text))))
      ((backspace)
       (if (= cursor 0) #f
           (begin
             (%eliza-chat-set-draft! chat (string-append (substring text 0 (- cursor 1)) (substring text cursor)))
             (%eliza-chat-set-cursor! chat (- cursor 1)) #t)))
      ((delete)
       (if (= cursor (string-length text)) #f
           (begin (%eliza-chat-set-draft! chat
                    (string-append (substring text 0 cursor) (substring text (+ cursor 1)))) #t)))
      ((clear-draft) (%eliza-chat-set-draft! chat "") (%eliza-chat-set-cursor! chat 0)
                     (not (string=? text ""))))))

(define (%eliza-chat-visible-text text)
  "(%eliza-chat-visible-text text) -- map display-only text to atlas glyph indices.
Expand tabs to four spaces, preserve newline boundaries, replace other controls
and unsupported Unicode with spaces/?. Original history/input remain unchanged."
  (apply string-append
    (map (lambda (c)
           (cond ((char=? c #\newline) "\n")
                 ((char=? c #\tab) "    ")
                 ((or (< (char->integer c) 32) (= (char->integer c) 127)) " ")
                 ((> (char->integer c) 255) "?")
                 (else (string c))))
         (string->list text))))

(define (eliza-chat-wrap text width)
  "(eliza-chat-wrap text width) -- return bounded, display-only word-wrapped lines.
Width is 1..512; text at most 8192 scalars. Prefer space boundaries; hard-wrap
long words without dropping characters. Trim line-edge spaces for presentation.
Normalize only display glyphs, never the responder's original input."
  (unless (and (string? text) (<= (string-length text) %eliza-chat-message-size)
               (exact-integer? width) (<= 1 width 512))
    (error "ELIZA chat: invalid wrap arguments"))
  (define (wrap-line source)
    (let loop ((line (string-trim source)) (out '()))
      (if (<= (string-length line) width)
          (reverse (cons line out))
          (let* ((split (let find ((i (- width 1)))
                          (cond ((<= i 0) width)
                                ((char=? (string-ref line i) #\space) i)
                                (else (find (- i 1))))))
                 (part (string-trim (substring line 0 split))))
            (loop (string-trim (substring line split)) (cons part out))))))
  (apply append (map wrap-line (string-split (%eliza-chat-visible-text text) #\newline))))

(define (eliza-chat-lines chat width)
  "(eliza-chat-lines chat width) -- return fresh (role display-text) rows for retained messages.
Speaker headings and blank separators are UI data, not new response text."
  (%eliza-chat-check chat)
  (unless (and (exact-integer? width) (<= 1 width 512))
    (error "ELIZA chat: invalid row width"))
  (apply append (map (lambda (entry) (%eliza-chat-entry-lines entry width))
                    (%eliza-chat-history chat))))

(define (%eliza-chat-entry-lines entry width)
           (let* ((role (car entry))
                   (heading (case role ((you) "You") ((eliza) "ELIZA")
                                   ((lisp-input) "You (Lisp)") ((lisp-result) "Lisp result")
                                   ((topic-info) "Topics (inspection)") (else "Error"))))
             (append (list (list role heading))
                      (cond
                        ((memq role '(lisp-input lisp-result))
                         (let* ((visible (%eliza-chat-visible-text (cadr entry)))
                                (visible (if (> (string-length visible) 8192)
                                             (string-append (substring visible 0 8160) "\n[display clipped]") visible)))
                           (map (lambda (row) (cons 'markdown-code row)) (pretty-text-rows visible width))))
                         ((memq role '(you eliza))
                          (map (lambda (row)
                                 (if (and (eq? role 'you) (eq? (car row) 'eliza-body))
                                     (cons 'you-body (cdr row)) row))
                                (eliza-markdown-rows (cadr entry) width)))
                         ((eq? role 'topic-info)
                          (map (lambda (line) (list 'topic-info-body line)) (eliza-chat-wrap (cadr entry) width)))
                        (else
                          (map (lambda (line)
                                 (list 'error-body line))
                               (eliza-chat-wrap (cadr entry) width))))
                     (if (and (eq? role 'you) (list-ref entry 5))
                         (append (%eliza-chat-vader-lines (caddr entry) width)
                                 (if (list-ref entry 4)
                                     (map (lambda (line) (list 'vader-detail line))
                                       (eliza-chat-wrap
                                         (string-append "Detail #" (number->string (list-ref entry 3))
                                                        " | Ctrl+D /vader ID") width))
                                     '()))
                         '())
                      (list (list 'body "")))))

(define (%eliza-chat-compound value)
  "(%eliza-chat-compound value) -- signed four-decimal display, independent of optional libraries."
  (let* ((n (inexact->exact (floor (+ (* (abs value) 10000) 1/2))))
         (digits (number->string (modulo n 10000))))
    (string-append (if (and (< value 0) (> n 0)) "-" "+")
                   (number->string (quotient n 10000)) "."
                   (make-string (- 4 (string-length digits)) #\0) digits)))

(define (%eliza-chat-meter label value)
  "(%eliza-chat-meter label value) -- six-cell CP437 proportion meter and rounded percentage.
219 is a solid block, 176 light shade; these are atlas indices, not Unicode glyphs."
  (let ((filled (max 0 (min 6 (inexact->exact (floor (+ (* value 6) 1/2))))))
        (percent (inexact->exact (floor (+ (* value 100) 1/2)))))
    (string-append label " [" (make-string filled (integer->char 219))
                   (make-string (- 6 filled) (integer->char 176))
                   "] " (number->string percent) "%")))

(define (%eliza-chat-vader-lines scores width)
  "(%eliza-chat-vader-lines scores width) -- stylized rows from an already measured snapshot.
Classification uses VADER's +/-0.05 thresholds. Proportions are not confidence
probabilities or the user's mood. Narrow views wrap the strip without rescoring."
  (if (not scores)
      (map (lambda (text) (list 'vader-detail text))
           (eliza-chat-wrap "VADER: not analyzed (blank or farewell)" width))
      (let* ((compound (cdr (assq 'compound scores)))
             (kind (cond ((>= compound 0.05) 'vader-positive)
                         ((<= compound -0.05) 'vader-negative)
                         (else 'vader-neutral)))
             (label (case kind ((vader-positive) "[+] positive") ((vader-negative) "[-] negative")
                              (else "[=] neutral")))
             (title (string-append "VADER " label " | compound " (%eliza-chat-compound compound)))
             (detail (string-join
                       (list (%eliza-chat-meter "pos" (cdr (assq 'pos scores)))
                             (%eliza-chat-meter "neu" (cdr (assq 'neu scores)))
                             (%eliza-chat-meter "neg" (cdr (assq 'neg scores))))
                       "  ")))
        (append (map (lambda (text) (list kind text)) (eliza-chat-wrap title width))
                (map (lambda (text) (list 'vader-detail text)) (eliza-chat-wrap detail width))))))

(define (%eliza-chat-slice rows start count)
  "(%eliza-chat-slice rows start count) -- copy a finite row interval; no unsupported take/drop helpers."
  (let skip ((rows rows) (n start))
    (if (and (pair? rows) (> n 0))
        (skip (cdr rows) (- n 1))
        (let collect ((rows rows) (left count) (out '()))
          (if (or (null? rows) (= left 0)) (reverse out)
              (collect (cdr rows) (- left 1) (cons (car rows) out)))))))

(define (%eliza-chat-view-lines chat width)
  "(%eliza-chat-view-lines chat width) -- actual history or latest trace rows; never replay a turn."
  (cond
    ((and (%eliza-chat-sentiment-open? chat) (%eliza-chat-selected chat))
     (let ((entry (find (lambda (e) (= (list-ref e 3) (%eliza-chat-selected chat)))
                        (%eliza-chat-analysis-entries chat))))
       (if entry
            (apply append
              (map
                (lambda (row)
                  (let ((role (case (car row)
                                ((title) 'vader-title) ((heading) 'vader-heading)
                                ((positive) 'vader-positive) ((negative) 'vader-negative)
                                ((neutral) 'vader-analysis-neutral) ((warning) 'vader-warning)
                                ((muted) 'vader-muted) (else 'vader-analysis)))
                        (text (cadr row)))
                    (map (lambda (line) (list role line)) (eliza-chat-wrap text width))))
                (cons (list 'title (string-append "Message #" (number->string (list-ref entry 3))))
                      (vader-trace-summary-rows (list-ref entry 4)))))
           (eliza-chat-lines chat width))))
    ((and (%eliza-chat-explaining? chat) (%eliza-chat-trace chat))
     (eliza-trace-rows (%eliza-chat-trace chat) width))
    (else (eliza-chat-lines chat width))))

(define (eliza-chat-scroll! chat delta width height)
  "(eliza-chat-scroll! chat delta width height) -- move review offset in visual rows; return it.
Zero means follow latest. Positive reviews older rows, negative returns towards
latest. Resize reflows retained original text and clamps offset. Sending follows
latest; editing never discards history or the draft."
  (%eliza-chat-check chat)
  (unless (and (exact-integer? delta) (<= -2147483648 delta 2147483647)
               (exact-integer? height) (<= 0 height 4096))
    (error "ELIZA chat: invalid scroll arguments"))
  (%eliza-chat-clamp-offset! chat (length (%eliza-chat-view-lines chat width)) height delta))

(define (%eliza-chat-clamp-offset! chat total height delta)
  "(%eliza-chat-clamp-offset! chat total height delta) -- clamp using already reflowed rows."
  (let ((maximum (max 0 (- total height))))
    (%eliza-chat-set-offset! chat (max 0 (min maximum (+ (%eliza-chat-offset chat) delta))))
    (%eliza-chat-offset chat)))
