;;; Ordinary Chat integration: four scoped seams, no new input owner/model map.
(library eliza-context-chat
  (export eliza-context-resume! eliza-context-settings eliza-context-configure!))
(unless (guard (e ((error-object? e) #f)) (procedure? make-eliza-context))
  (require "context.lisp"))
(unless (guard (e ((error-object? e) #f)) (procedure? eliza-chat-resume!))
  (require "../app/chat.lisp"))

(define (eliza-context-configure! adapter intent preference limitations)
  "(eliza-context-configure! adapter intent preference limitations) -- validate
before replacing explicit settings. Intent/limitations apply to the next accepted
turn only; preference is user-confirmed conversation data. No scoring or enable."
  (%eliza-context-check adapter)
  (%eliza-context-metadata-check intent preference limitations)
  (%eliza-context-set-intent! adapter intent)
  (%eliza-context-set-preference! adapter preference)
  (%eliza-context-set-limitations! adapter (append limitations '()))
  (if #f #f))

(define (eliza-context-settings adapter)
  "(eliza-context-settings adapter) -- copied enable/next-turn/preference data.
Unknown language/domain is the default, not a measured neutral observation."
  (%eliza-context-check adapter)
  (list (cons 'enabled? (%eliza-context-enabled? adapter))
        (cons 'intent (%eliza-context-intent adapter))
        (cons 'confirmed-preference (%eliza-context-preference adapter))
        (cons 'limitations (append (%eliza-context-limitations adapter) '()))))

(define (%eliza-context-sync! adapter)
  (%eliza-context-prune! adapter)
  (unless (%eliza-context-selected? adapter) (eliza-context-disable! adapter)))

(define (%eliza-context-status! adapter)
  (%eliza-context-sync! adapter)
  (%eliza-chat-set-notice! (eliza-context-chat adapter)
    (string-append "Context " (if (%eliza-context-enabled? adapter) "on" "off")
      "; intent " (symbol->string (%eliza-context-intent adapter))
      "; preference " (symbol->string (%eliza-context-preference adapter)))))

(define (%eliza-context-menu! adapter chat action)
  (and (eq? chat (eliza-context-chat adapter))
    (begin
      (%eliza-context-sync! adapter)
      (case action
        ((state) (%eliza-context-enabled? adapter))
        ((context-toggle)
         (if (%eliza-context-enabled? adapter) (eliza-context-disable! adapter)
             (if (%eliza-context-selected? adapter) (eliza-context-enable! adapter)
                 (%eliza-chat-set-notice! chat "Context supports only Workshop/wdos-lisp.")))
         (when (%eliza-context-selected? adapter) (%eliza-context-status! adapter)))
        ((context-why)
         (%eliza-chat-set-notice! chat (car (eliza-context-lines adapter))))))))

(define (%eliza-context-command! adapter chat)
  ;; Fixed allowlists: never intern arbitrary input, load paths or evaluate data.
  (and (eq? chat (eliza-context-chat adapter))
    (let* ((text (string-downcase (string-trim (eliza-chat-draft chat))))
           (parts (filter (lambda (s) (not (string=? s ""))) (string-split text #\space)))
           (command (and (pair? parts) (car parts)))
           (argument (and (= (length parts) 2) (cadr parts))))
      (and (member command '("/context" "/intent" "/preference" "/wording"))
        (let ((valid? #t))
          (%eliza-context-sync! adapter)
          (cond
            ((string=? command "/context")
             (cond
               ((or (and (= (length parts) 1)) (equal? argument "status"))
                (%eliza-context-status! adapter))
               ((equal? argument "on")
                (if (%eliza-context-selected? adapter)
                    (begin (eliza-context-enable! adapter) (%eliza-context-status! adapter))
                    (begin (set! valid? #f)
                      (%eliza-chat-set-notice! chat "Context supports only Workshop/wdos-lisp."))))
               ((equal? argument "off")
                (eliza-context-disable! adapter) (%eliza-context-status! adapter))
               ((equal? argument "why")
                (%eliza-chat-set-notice! chat (car (eliza-context-lines adapter))))
               (else (set! valid? #f)
                 (%eliza-chat-set-notice! chat "Use /context on, off, status or why."))))
            ((string=? command "/intent")
             (let ((value (find (lambda (s) (equal? argument (symbol->string s)))
                               '(unspecified debugging factual-answer continue clarify))))
               (if value
                   (begin (%eliza-context-set-intent! adapter value) (%eliza-context-status! adapter))
                   (begin (set! valid? #f)
                     (%eliza-chat-set-notice! chat "Intent: unspecified/debugging/factual-answer/continue/clarify.")))))
            ((string=? command "/preference")
             (let ((value (find (lambda (s) (equal? argument (symbol->string s)))
                               '(unspecified concise no-acknowledgment ask-help))))
               (if value
                   (begin (%eliza-context-set-preference! adapter value) (%eliza-context-status! adapter))
                   (begin (set! valid? #f)
                     (%eliza-chat-set-notice! chat "Preference: unspecified/concise/no-acknowledgment/ask-help.")))))
            (else
              (let ((value
                (cond ((equal? argument "reviewed") '())
                      ((equal? argument "unknown") '(unknown-language unknown-domain))
                      (else (let ((s (find (lambda (s) (equal? argument (symbol->string s)))
                           '(quotation third-person sarcasm unsupported-language unsupported-domain))))
                              (and s (list s)))))))
                (if (list? value)
                    (begin
                      (%eliza-context-set-limitations! adapter value)
                      (%eliza-chat-set-notice! chat
                        (if (null? value) "Next turn: you explicitly reviewed wording suitability."
                            "Next turn: declared wording limitation; no automatic detection.")))
                    (begin (set! valid? #f)
                      (%eliza-chat-set-notice! chat "Wording: reviewed/unknown/quotation/third-person/sarcasm/unsupported-*."))))))
          (when valid? (eliza-chat-edit! chat 'clear-draft))
          'command)))))

(define (%eliza-context-accepted! adapter chat id)
  (when (eq? chat (eliza-context-chat adapter))
    (%eliza-context-sync! adapter)
    (dynamic-wind (lambda () #f)
      (lambda ()
        (when (%eliza-context-enabled? adapter)
          (%eliza-context-capture! adapter id (%eliza-context-intent adapter)
            (%eliza-context-preference adapter) (%eliza-context-limitations adapter))))
      (lambda () (%eliza-context-clear-turn! adapter)))))

(define (%eliza-context-lifecycle! adapter chat action)
  (when (eq? chat (eliza-context-chat adapter))
    (%eliza-context-set-history! adapter '())
    (%eliza-context-clear-turn! adapter)
    (when (eq? action 'reset) (%eliza-context-set-preference! adapter 'unspecified))
    (%eliza-context-sync! adapter)))

(define (%eliza-with-context-chat adapter thunk)
  ;; Scoped over the outer workbench so Chat↔Author uses the same adapter. Each
  ;; callback checks exact chat identity; unrelated author previews stay untouched.
  (%eliza-context-check adapter)
  (%eliza-context-sync! adapter)
  (parameterize
    ((%eliza-chat-command-handler (lambda (chat) (%eliza-context-command! adapter chat)))
     (%eliza-chat-accepted-observer (lambda (chat id) (%eliza-context-accepted! adapter chat id)))
     (%eliza-chat-lifecycle-observer (lambda (chat action) (%eliza-context-lifecycle! adapter chat action)))
     (%eliza-chat-context-menu (lambda (chat action) (%eliza-context-menu! adapter chat action))))
    (thunk)))

(define (eliza-context-resume! adapter . flags)
  "(eliza-context-resume! adapter [stats?]) -- ordinary compiled Chat with scoped
context controls and the existing workbench/input owner. Retains closed adapter
data across calls/images. Does not enable context or VADER automatically.
Commands: /context on/off/status/why, /intent NAME, /preference NAME,
/wording reviewed/unknown/quotation/third-person/sarcasm/unsupported-language/
unsupported-domain. Intent/suitability are one accepted turn, preference lasts
until reset/change. Tools offers enable/decision. Ctrl+E/D are unchanged."
  (%eliza-context-check adapter)
  (when (> (length flags) 1) (error "ELIZA context: at most one stats flag"))
  (let ((stats? (and (pair? flags) (car flags))))
    (unless (boolean? stats?) (error "ELIZA context: expected Boolean stats flag"))
    (%eliza-with-context-chat adapter
      (lambda () (eliza-chat-resume! (eliza-context-chat adapter) stats?))))
  (if #f #f))
