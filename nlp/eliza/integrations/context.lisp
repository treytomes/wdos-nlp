;;; Phase24: optional presentation adapter, not another responder or fact store.
;;; Explicit metadata comes from the caller/user, never from a compound score.
(library eliza-context
  (export make-eliza-context eliza-context? eliza-context-chat
          eliza-context-enable! eliza-context-disable! eliza-context-reset!
          eliza-context-submit! eliza-context-history eliza-context-lines))
;; Compatible images already contain these definitions; a fresh import cache
;; must not replace the record types reachable from their retained models.
(unless (guard (e ((error-object? e) #f)) (procedure? eliza-enable-sentiment!))
  (require "sentiment.lisp"))
(unless (guard (e ((error-object? e) #f)) (procedure? eliza-chat-submit!))
  (require "../app/chat-model.lisp"))

(define-record-type <eliza-context>
  (%make-eliza-context chat enabled history intent preference limitations)
  eliza-context?
  (chat eliza-context-chat)
  (enabled %eliza-context-enabled? %eliza-context-set-enabled!)
  (history %eliza-context-history %eliza-context-set-history!)
  (intent %eliza-context-intent %eliza-context-set-intent!)
  (preference %eliza-context-preference %eliza-context-set-preference!)
  (limitations %eliza-context-limitations %eliza-context-set-limitations!))
(define %eliza-context-type <eliza-context>)

(define (%eliza-context-check adapter)
  (unless (eliza-context? adapter) (error "ELIZA context: expected adapter")))

(define (make-eliza-context chat)
  "(make-eliza-context chat) -- wrap an explicitly supplied chat, disabled.
Use an independent chat/session per conversation. No scoring, reset or UI owner
is acquired. One adapter is intended per chat; no global registry or fact store."
  (%eliza-chat-check chat)
  (%make-eliza-context chat #f '() 'unspecified 'unspecified
                       '(unknown-language unknown-domain)))

(define (%eliza-context-selected? adapter)
  (memq (eliza-profile-id (eliza-session-profile
                          (eliza-chat-session (eliza-context-chat adapter))))
        '(workshop wdos-lisp)))

(define (eliza-context-enable! adapter)
  "(eliza-context-enable! adapter) -- opt into Workshop/wdos-lisp presentation.
Does NOT enable VADER or alter its collection/detail choice. Require and enable
sentiment separately if wanted. ORIGINAL/DOCTOR refuse. No retrospective work."
  (%eliza-context-check adapter)
  (unless (%eliza-context-selected? adapter)
    (error "ELIZA context: only workshop and wdos-lisp are supported"))
  (%eliza-context-set-enabled! adapter #t)
  (if #f #f))

(define (eliza-context-disable! adapter)
  "(eliza-context-disable! adapter) -- stop contextual presentation and drop context
history. Preserve chat history, draft, scoring settings, rotation and topic memory."
  (%eliza-context-check adapter)
  (%eliza-context-set-enabled! adapter #f)
  (%eliza-context-set-history! adapter '())
  (%eliza-context-clear-turn! adapter)
  (if #f #f))

(define (eliza-context-reset! adapter . profiles)
  "(eliza-context-reset! adapter [profile]) -- explicit chat/session reset; drop all
contexts. Retain enable choice only for a supported profile. No automatic scoring."
  (%eliza-context-check adapter)
  (when (> (length profiles) 1) (error "ELIZA context: at most one profile"))
  (apply eliza-chat-new! (append (list (eliza-context-chat adapter)) profiles))
  (%eliza-context-set-history! adapter '())
  (%eliza-context-set-preference! adapter 'unspecified)
  (%eliza-context-clear-turn! adapter)
  (unless (%eliza-context-selected? adapter)
    (%eliza-context-set-enabled! adapter #f))
  (if #f #f))

(define (%eliza-context-clear-turn! adapter)
  (%eliza-context-set-intent! adapter 'unspecified)
  (%eliza-context-set-limitations! adapter '(unknown-language unknown-domain)))

(define (%eliza-context-copy value)
  ;; Only bounded adapter-produced trees, not an untrusted deserializer.
  (cond ((string? value) (string-copy value))
        ((pair? value) (cons (%eliza-context-copy (car value))
                             (%eliza-context-copy (cdr value))))
        (else value)))

(define (%eliza-context-prune! adapter)
  ;; Stable message IDs remain monotonic across chat reset. No old evidence may
  ;; become the latest turn's observation. Keep <=32 retained user contexts.
  (let ((ids (map (lambda (entry) (list-ref entry 3))
                  (%eliza-chat-history (eliza-context-chat adapter)))))
    (%eliza-context-set-history! adapter
      (filter (lambda (entry) (memv (cdr (assq 'message-id entry)) ids))
              (%eliza-context-history adapter)))))

(define (eliza-context-history adapter)
  "(eliza-context-history adapter) -- copied version-1 per-message contexts.
At most32 entries, tied to retained chat IDs; no raw-input or full trace copies.
External chat clear/reset is noticed here and at submission. No scoring."
  (%eliza-context-check adapter)
  (%eliza-context-prune! adapter)
  (%eliza-context-copy (%eliza-context-history adapter)))

(define (%eliza-context-metadata-check intent preference limitations)
  (unless (memq intent '(unspecified debugging factual-answer continue clarify))
    (error "ELIZA context: invalid explicit intent"))
  (unless (memq preference '(unspecified concise no-acknowledgment ask-help))
    (error "ELIZA context: invalid confirmed preference"))
  (unless (and (list? limitations) (<= (length limitations) 8)
               (every (lambda (x) (memq x '(quotation third-person sarcasm
                                             unsupported-language unsupported-domain
                                             unknown-language unknown-domain)))
                      limitations)
               (= (length limitations) (length (delete-duplicates limitations))))
    (error "ELIZA context: invalid limitations")))

(define (%eliza-context-decision scores intent preference limitations truncated?)
  ;; Intent/task > confirmed preference > weak cue. No semantic text inference.
  (cond
    ((memq intent '(debugging factual-answer continue))
     (list 'ignored 'explicit-intent #f))
    ((eq? intent 'clarify)
     (list 'clarification 'explicit-intent "What would you like help with next?"))
    ((eq? preference 'no-acknowledgment) (list 'ignored 'confirmed-preference #f))
    ((eq? preference 'concise)
     (list 'presentation 'confirmed-preference "Brief presentation requested."))
    ((eq? preference 'ask-help)
     (list 'clarification 'confirmed-preference "What kind of help would you prefer?"))
    ((not scores) (list 'ignored 'analysis-unavailable #f))
    ((pair? limitations) (list 'ignored 'declared-limitation #f))
    ((eq? truncated? 'unknown) (list 'ignored 'provenance-unavailable #f))
    (truncated? (list 'ignored 'evidence-truncated #f))
    ((and (> (cdr (assq 'neg scores)) 0) (> (cdr (assq 'pos scores)) 0))
     (list 'ignored 'mixed-wording #f))
    ((<= (cdr (assq 'compound scores)) -0.05)
     (list 'clarification 'negative-wording
           "Would you like a smaller next step, or to continue as planned?"))
    (else (list 'ignored 'no-actionable-cue #f))))

(define (eliza-context-submit! adapter intent preference limitations)
  "(eliza-context-submit! adapter intent preference limitations) -- submit the chat
draft ONCE, then use the accepted message's existing scores for optional notice.
Intent: unspecified/debugging/factual-answer/continue/clarify. Preference:
unspecified/concise/no-acknowledgment/ask-help, only when user-confirmed.
Limitations: a unique list of quotation/third-person/sarcasm/unsupported-language/
unsupported-domain/unknown-language/unknown-domain. Empty means caller explicitly
reviewed suitability, NOT automatic language/subject/sarcasm detection.
Metadata validates before any chat effect. Response/rotation/memory never change.
Failures/commands/evaluation create no context. A context fault after acceptance
disables/clears this adapter and reports 'Do not resend', never retries the reply.
Disabled adapter delegates unchanged. No logs, export or KB."
  (%eliza-context-check adapter)
  (%eliza-context-metadata-check intent preference limitations)
  (let* ((chat (eliza-context-chat adapter))
         (before (%eliza-chat-next-id chat))
          (result (parameterize ((%eliza-chat-accepted-observer #f))
                    (eliza-chat-submit! chat))))
    (%eliza-context-prune! adapter)
    (unless (%eliza-context-selected? adapter)
      (eliza-context-disable! adapter))
    (when (and (memq result '(reply quit)) (%eliza-context-enabled? adapter))
      (%eliza-context-capture! adapter before intent preference limitations))
    result))

(define (%eliza-context-capture! adapter before intent preference limitations)
  ;; Shared by explicit submission and the scoped graphical accepted observer.
  ;; Faults here are post-commit quarantine, not a responder failure or retry.
  (let ((chat (eliza-context-chat adapter)))
      (guard (e ((error-object? e)
                 (eliza-context-disable! adapter)
                 (%eliza-chat-set-notice! chat
                   "Reply accepted; context disabled after failure. Do not resend.")))
      (let ((entry (find (lambda (e) (and (eq? (car e) 'you)
                                         (>= (list-ref e 3) before)))
                         (%eliza-chat-history chat))))
        (when entry
          (let* ((scores (list-ref entry 2)) (analysis (list-ref entry 4))
                 (truncated? (if analysis (cdr (assq 'truncated? analysis)) 'unknown))
                 (decision (%eliza-context-decision scores intent preference limitations truncated?))
                 (context
                   (list (cons 'version 1) (cons 'message-id (list-ref entry 3))
                         (cons 'profile (eliza-profile-id
                                          (eliza-session-profile (eliza-chat-session chat))))
                         (cons 'available? (if scores #t #f))
                         (cons 'truncated? truncated?)
                         (cons 'scores (%eliza-chat-copy-scores scores))
                         (cons 'classification
                           (and scores (let ((c (cdr (assq 'compound scores))))
                             (cond ((<= c -0.05) 'negative) ((>= c 0.05) 'positive)
                                   (else 'neutral)))))
                         (cons 'provenance
                           (and analysis (map (lambda (key)
                             (cons key (%eliza-context-copy (cdr (assq key analysis)))))
                             '(scorer revision lexicon-sha256 emoji-sha256))))
                         (cons 'intent intent) (cons 'confirmed-preference preference)
                         (cons 'limitations (append limitations '()))
                         (cons 'decision (car decision)) (cons 'reason (cadr decision))
                         (cons 'presentation (caddr decision)))))
            (%eliza-context-set-history! adapter
              (let ((entries (append (%eliza-context-history adapter) (list context))))
                (if (> (length entries) 32) (cdr entries) entries)))
            (when (caddr decision) (%eliza-chat-set-notice! chat (caddr decision)))))))))

(define (eliza-context-lines adapter)
  "(eliza-context-lines adapter) -- inspect actual latest context decision, no replay.
Scores are wording measurements, not probability/CF/truth, mood or diagnosis."
  (let ((entries (eliza-context-history adapter)))
    (if (null? entries) (list "No retained contextual decision.")
        (let ((entry (car (reverse entries))))
          (list (string-append "Context for message "
                  (number->string (cdr (assq 'message-id entry))) ": "
                  (symbol->string (cdr (assq 'decision entry))) " / "
                  (symbol->string (cdr (assq 'reason entry))))
                "Explicit intent > confirmed preference > weak wording cue."
                "Wording polarity is not speaker emotion, confidence or logical truth.")))))
