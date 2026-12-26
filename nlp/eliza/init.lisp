;;; (run-file "nlp/eliza") starts ELIZA. load/require install definitions quietly.
;;; wdos selects this exact initializer for an explicit directory entry.
;;; Keep the library reusable: never put the input loop at its top level.

;;; App configuration: edit these definitions, then run-file this directory.
;;; They are ordinary Lisp bindings, used as startup constants (not immutable).
;;; Loading this initializer only installs definitions; optional libraries are
;;; required below ONLY when explicitly starting the corresponding app mode.
(define eliza-app-vader? #t)       ; #t: track original user input with ../vader
(define eliza-app-panel? #t)       ; graphical stats panel; ignored without VADER
(define eliza-app-clear? #t)       ; clear on graphical hosts; never draw on CLI
(define eliza-app-summary? #t)     ; print mean/count after quit/EOF, if VADER is on
(define eliza-app-chat? #t)        ; #t: restoring chat screen on the compiled console
(define eliza-app-trace? #t)       ; opt-in latest-reply trace and Ctrl+E /why in chat
(define eliza-app-loading? #t)     ; bounded visual preparation; quiet on CLI/import
(define eliza-app-context? #t)     ; applicable Workshop/wdos-lisp Chat context controls
(define eliza-app-response-policy? #t) ; ORIGINAL authored reply selection when VADER is on
(define eliza-app-topics? #t)      ; Expert-backed ORIGINAL/BASELINE topic memory
(define eliza-app-personality? #t) ; BASELINE character or independent PARRY study
(define eliza-app-profile 'baseline) ; baseline, original, parry, workshop, doctor, patterns or wdos-lisp

(if (not (main-module?))
    ;; Reusable imports stay quiet and do not load the preparation UI/lexicons.
    (require "core/eliza.lisp")
    (begin
  ;; Validate all options before loading lexicons, clearing or starting input.
  (for-each
    (lambda (entry)
      (unless (boolean? (cdr entry))
        (error (string-append "ELIZA configuration: " (car entry) " must be #t or #f"))))
    (list (cons "eliza-app-vader?" eliza-app-vader?)
          (cons "eliza-app-panel?" eliza-app-panel?)
          (cons "eliza-app-clear?" eliza-app-clear?)
          (cons "eliza-app-summary?" eliza-app-summary?)
          (cons "eliza-app-chat?" eliza-app-chat?)
          (cons "eliza-app-trace?" eliza-app-trace?)
          (cons "eliza-app-loading?" eliza-app-loading?)
          (cons "eliza-app-context?" eliza-app-context?)
          (cons "eliza-app-response-policy?" eliza-app-response-policy?)
           (cons "eliza-app-topics?" eliza-app-topics?)
           (cons "eliza-app-personality?" eliza-app-personality?)))
  (unless (symbol? eliza-app-profile) (error "ELIZA configuration: eliza-app-profile must be a symbol"))
   ;; Defaults enable compatible integrations only. A profile switch never
   ;; forces an unsupported policy onto another profile.
  (require "app/loading.lisp")
  (let ((prepared
    (eliza-with-loading
      (lambda (progress)
        (progress "Loading ELIZA core")
        (require "core/eliza.lisp")
        (progress "Loading development baseline")
        (require "profiles/baseline.lisp")
        (progress "Loading independent PARRY-inspired profile")
        (require "profiles/parry.lisp")
        (progress "Loading Workshop profile")
        (require "profiles/workshop.lisp")
        (progress "Loading DOCTOR profile")
        (require "profiles/doctor.lisp")
        (progress "Loading Pattern Lab profile")
        (require "profiles/patterns.lisp")
        (progress "Loading wdos Lisp teacher")
        (require "profiles/wdos-lisp.lisp")
        (when eliza-app-personality?
          (progress "Loading available character states")
          (require "integrations/parry.lisp"))
        (let ((session (make-eliza eliza-app-profile))
               (console? (guard (e ((error-object? e) #f)) (console-size) #t))
               (topics #f))
          (guard (e (#t (when topics (eliza-topics-release! topics)) (raise e)))
          (when eliza-app-vader?
            (progress "Loading VADER library and lexicons")
            (require "integrations/sentiment.lisp")
            (eliza-enable-sentiment! session))
           (when (and (or (and eliza-app-response-policy? eliza-app-vader?)
                          (and eliza-app-personality? (eq? eliza-app-profile 'baseline)))
                      (memq eliza-app-profile '(original baseline)))
             (progress "Loading authored reply selection and BASELINE character")
             (require "integrations/response-policy.lisp")
             (eliza-enable-response-policy! session)
             (when (eq? eliza-app-profile 'baseline)
               (vector-set! (%eliza-baseline-owned session) 2 eliza-app-personality?))
             (unless (and eliza-app-response-policy? eliza-app-vader?)
               (eliza-disable-response-policy! session)))
           (when (and eliza-app-personality? (eq? eliza-app-profile 'parry))
             (progress "Loading fictional PARRY-study state")
             (require "integrations/parry.lisp")
             (eliza-enable-parry! session))
          (cond
            ((and eliza-app-chat? console?)
             (progress "Loading Chat, EDIT menus and workbench")
             (require "app/chat.lisp")
             (progress "Loading workbench navigation")
              (require "app/workbench.lisp")
               (when (and eliza-app-context? (memq eliza-app-profile '(workshop wdos-lisp)))
                (progress "Loading explicit wording context controls")
                 (require "integrations/context-chat.lisp"))
               (when (and (%eliza-response-selector session)
                          (memq eliza-app-profile '(original baseline parry)))
                (progress "Loading reply selection controls")
                (require "integrations/response-chat.lisp"))
             (when eliza-app-trace?
               (progress "Loading rule explanations")
               (require "diagnostics/trace.lisp"))
             (when (and eliza-app-vader? eliza-app-panel?)
               (progress "Loading sentiment panel")
               (require "app/panel.lisp")))
            ((and eliza-app-vader? eliza-app-panel? console?)
             (progress "Loading sentiment panel")
             (require "app/panel.lisp"))
            (else (progress "Loading text adapter") (require "app/stream.lisp")))
            (when (and eliza-app-topics? (memq eliza-app-profile '(original baseline)))
             (progress "Loading explicit Expert topic memory and controls")
             ;; Keep the renderer out of plain CLI and panel-only sessions.
             (if (and eliza-app-chat? console?)
                 (require "integrations/topics-chat.lisp")
                 (begin (require "app/stream.lisp") (require "integrations/topics.lisp")))
             (set! topics (make-eliza-topics session))
             (eliza-topics-enable! topics))
           (progress "Ready")
           (list session console? topics))))
      eliza-app-loading?)))
    (when prepared
    ;; The preparation screen/input scope has CLOSED before any app driver starts.
    (let ((session (car prepared)) (console? (cadr prepared)) (topics (caddr prepared)))
    ;; Keep the graphical theme out of the non-graphics CLI. The capability
    ;; probe above is the only guarded operation; requested setup errors surface.
    (when console?
      (hash-table-set! *env* 'tab-width 4)
      (require 'display)
      (set-display-mode! 7 'solid-color)
      (set-display-color! (display-layer 7) (color 24 36 56))
      (set-display-alpha! (display-layer 7) 1)
      (set-console-colors! color:white color:transparent))
    ;; The dedicated chat scope clears/restores its OWN screen; never clear the
    ;; prior REPL before saving it, regardless of the ordinary clear option.
    (when (and eliza-app-clear? console? (not eliza-app-chat?)) (console-clear!))
    (dynamic-wind (lambda () #f) (lambda ()
    (cond
        ((and topics eliza-app-chat? console?)
          (let ((chat (make-eliza-chat session)))
            (eliza-chat-set-tracing! chat eliza-app-trace?)
            (when eliza-app-vader? (eliza-chat-set-sentiment-detail! chat #t))
            (eliza-topics-chat-resume! topics chat (and eliza-app-vader? eliza-app-panel?))))
       (topics (eliza-topics-stream-run topics))
       ((and eliza-app-chat? console?)
          (if (and eliza-app-context? (memq eliza-app-profile '(workshop wdos-lisp)))
             (let* ((chat (make-eliza-chat session)) (adapter (make-eliza-context chat)))
               (eliza-chat-set-tracing! chat eliza-app-trace?)
               (when eliza-app-vader? (eliza-chat-set-sentiment-detail! chat #t))
               (eliza-context-enable! adapter)
               (eliza-context-resume! adapter (and eliza-app-vader? eliza-app-panel?)))
               (if (and (%eliza-response-selector session)
                        (memq eliza-app-profile '(original baseline parry)))
                  (let ((chat (make-eliza-chat session)))
                    (eliza-chat-set-tracing! chat eliza-app-trace?)
                    (eliza-chat-set-sentiment-detail! chat #t)
                    (eliza-response-chat-resume! chat (and eliza-app-vader? eliza-app-panel?)))
                  (eliza-chat-run session (and eliza-app-vader? eliza-app-panel?) eliza-app-trace?))))
      ((and eliza-app-vader? eliza-app-panel? console?)
        (eliza-panel-run session))
      (else (eliza-run session))))
      (lambda () (when topics (eliza-topics-release! topics))))
    (when (and eliza-app-vader? eliza-app-summary?)
      (display (eliza-sentiment-summary session))
      (newline)))))))
