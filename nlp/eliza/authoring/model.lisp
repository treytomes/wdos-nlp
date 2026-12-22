;;; Human authoring, not autonomous learning. Pure copied staging data only.
(library eliza-authoring
  (export make-eliza-author eliza-author? eliza-author-data eliza-author-field
          eliza-author-set! eliza-author-rule eliza-author-set-rule!
          eliza-author-cancel! eliza-author-validate eliza-author-diagnostics
          eliza-author-preview eliza-author-install!))
(require "../core/eliza.lisp")
(require "../diagnostics/trace.lisp")
(require "../core/data.lisp")
(define-record-type <eliza-author>
  (%make-eliza-author baseline data)
  eliza-author?
  (baseline %eliza-author-baseline)
  (data %eliza-author-data %eliza-author-set-data!))
(define %eliza-author-type <eliza-author>)

(define (%eliza-author-check stage)
  (unless (eliza-author? stage) (error "ELIZA author: expected a staging model")))

(define (make-eliza-author source)
  "(make-eliza-author profile-or-data) -- own baseline and editable copies; no installation.
A profile descriptor (current or old) supplies its copied settings. Plain alist
data may be incomplete/invalid while editing; validate explicitly. ORIGINAL's id
is reserved: give its derived copy a new id before preview/install.
Per copy:98304 string scalars,32768 nodes, depth12, lists/vectors256, numeric
magnitude/exact numerator/denominator<=2147483647. No authority."
  (let ((data (%eliza-author-owned
                (if (eliza-profile? source) (eliza-profile-settings source) source))))
    (%eliza-author-fields-check data)
    (%make-eliza-author (%eliza-author-owned data) data)))

(define (eliza-author-data stage)
  "(eliza-author-data stage) -- deep copy of current declarative settings, not registry authority."
  (%eliza-author-check stage)
  (%eliza-author-owned (%eliza-author-data stage)))

(define (eliza-author-field stage field)
  "(eliza-author-field stage field) -- copied field; missing optional field returns #f."
  (%eliza-author-check stage)
  (unless (memq field %eliza-author-fields) (error "ELIZA author: unknown field"))
  (let ((entry (assq field (%eliza-author-data stage))))
    (and entry (%eliza-author-owned (cdr entry)))))

(define (eliza-author-set! stage field value)
  "(eliza-author-set! stage field value) -- atomically replace owned field data.
Edits may be semantically invalid until validation; copy/type/bound errors leave
the prior draft intact. Rules/groups/maps/policies are data, never evaluated."
  (%eliza-author-check stage)
  (unless (memq field %eliza-author-fields) (error "ELIZA author: unknown field"))
  (let* ((data (eliza-author-data stage)) (entry (assq field data))
         (owned (%eliza-author-owned value)))
    (if entry (set-cdr! entry owned) (set! data (append data (list (cons field owned)))))
    ;; Recheck cumulative bounds before committing the new draft.
    (set! data (%eliza-author-owned data))
    (%eliza-author-fields-check data)
    (%eliza-author-set-data! stage data))
  (if #f #f))

(define (eliza-author-rule stage index)
  "(eliza-author-rule stage index) -- copied rule by zero-based declaration index."
  (let ((rules (eliza-author-field stage 'rules)))
    (unless (and (vector? rules) (exact-integer? index) (<= 0 index)
                 (< index (vector-length rules)))
      (error "ELIZA author: invalid rule index"))
    (vector-ref rules index)))

(define (eliza-author-set-rule! stage index field value)
  "(eliza-author-set-rule! stage index field value) -- edit a copied decomposition.
Fields: id priority pattern required replies memory topic. Explicit topic adds
the seventh field when necessary; whole-vector rules replacement can add/remove
or reorder declarations. Invalid edits never alter installed profiles."
  (let* ((rule (eliza-author-rule stage index))
         (fields '(id priority pattern required replies memory topic))
         (at (let find ((rest fields) (n 0))
               (cond ((null? rest) (error "ELIZA author: unknown rule field"))
                     ((eq? (car rest) field) n) (else (find (cdr rest) (+ n 1)))))))
    (unless (and (vector? rule) (memv (vector-length rule) '(6 7)))
      (error "ELIZA author: rule must have six/seven fields before targeted editing"))
    (when (and (= at 6) (= (vector-length rule) 6))
      (set! rule (list->vector (append (vector->list rule) (list value)))))
    (vector-set! rule at (%eliza-author-owned value))
    (let ((rules (eliza-author-field stage 'rules)))
      (vector-set! rules index rule)
      (eliza-author-set! stage 'rules rules)))
  (if #f #f))

(define (eliza-author-cancel! stage)
  "(eliza-author-cancel! stage) -- discard edits and restore the owned starting baseline.
Never uninstall/reset an already installed profile or alter live sessions."
  (%eliza-author-check stage)
  (%eliza-author-set-data! stage (%eliza-author-owned (%eliza-author-baseline stage)))
  (if #f #f))

(define (%eliza-author-snapshot stage)
  (eliza-validate-profile (eliza-author-data stage)))

(define (eliza-author-validate stage)
  "(eliza-author-validate stage) -- full profile/script preflight; #t or actionable error.
Validation is independent of registry capacity/replacement version checks."
  (%eliza-author-snapshot stage)
  #t)

(define (eliza-author-diagnostics stage)
  "(eliza-author-diagnostics stage) -- copied valid?/message report; no effects.
Reports the first whole-profile diagnostic, including rule/template/part location."
  (%eliza-author-check stage)
  (guard (e ((error-object? e)
             (list (cons 'valid? #f) (cons 'message (string-copy (error-object-message e))))))
    (eliza-author-validate stage)
    (list (cons 'valid? #t) (cons 'message (string-copy "Valid detached profile; installation is separate.")))))

(define (eliza-author-preview stage inputs)
  "(eliza-author-preview stage text-or-text-list) -- actual traces from one isolated fresh snapshot/session.
At most4 inputs/8192 total scalars (4096 each); each normalization is limited to
the engine's existing128 words/32 clauses, plus8192 word scalars and16384
conservative reflected-work scalars (possible map/heuristic widths and spaces).
Retain at most8192 reply scalars with explicit
reply-length/reply-truncated? metadata, plus the trace. Validate all input and policy
before any pass. Repeated texts show real rotation/reflection/captures; public
stale-session guards stay unchanged. No live registry/session/VADER/UI effects.
Each returned trace retains existing128-event/16384-scalar/4096-node bounds.
No preview session, callback, live UI or input authority is returned."
  (let* ((profile (%eliza-author-snapshot stage))
         (texts (if (string? inputs) (list inputs) inputs)) (total 0)
         (script (%eliza-profile-script profile)))
    (%eliza-script-list "authoring preview inputs" texts 4)
    (when (null? texts) (error "ELIZA author: preview needs1..4 inputs"))
    (for-each
      (lambda (text)
        (let ((clauses (%eliza-clauses text (vector-ref script 3))) (scalars 0) (reflected 0))
          (for-each
            (lambda (clause)
              (for-each (lambda (word)
                          (set! scalars (+ scalars (string-length word)))
                          ;; Conservative work preflight, not a second responder
                          ;; or a reconstructed explanation. Five covers the
                          ;; built-in short pronoun/verb substitutions.
                          (let ((entry (assoc word (vector-ref script 4))))
                            (set! reflected (+ reflected 1
                              (max 5 (string-length word)
                                   (if entry (string-length (cdr entry)) 0)))))
                          (when (> scalars 8192)
                            (error "ELIZA author: preview normalization exceeds8192 word scalars"))
                          (when (> reflected 16384)
                            (error "ELIZA author: preview reflected work exceeds16384 scalars")))
                        clause))
            clauses))
        (set! total (+ total (string-length text)))
        (when (> total 8192) (error "ELIZA author: preview exceeds8192 input scalars")))
      texts)
    (let ((session (%make-eliza (make-hash-table) '() #f #f script profile 0 #f 0 #f #f)))
      (map (lambda (text)
             (let* ((result (%eliza-reply/trace-pass session text %eliza-reply-snapshot-pass))
                    (reply (cdr (assq 'reply result))) (size (string-length reply)))
               (when (> size 8192)
                 (set-cdr! (assq 'reply result) (string-append (substring reply 0 8189) "...")))
               (append result (list (cons 'reply-length size) (cons 'reply-truncated? (> size 8192))))))
           texts))))

(define (eliza-author-install! stage)
  "(eliza-author-install! stage) -- explicitly validate/copy/install current data.
Existing registry capacity/increasing-version rules apply. Failed install changes
nothing; success stales only that id's sessions. Reset/switch remains a separate
eliza-reset!/eliza-chat-new! action. No I/O, scoring, export or autosave."
  (eliza-register-profile! (eliza-author-data stage)))
