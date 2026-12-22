;;; Optional author owner. Chat navigation always unwinds before entering it.
(library eliza-author-workbench
  (export eliza-author-application eliza-author-run))
(require "../authoring/model.lisp")
(require "../authoring/data.lisp")
(require 'console-ui)
(require "chrome.lisp")

(define (eliza-author-application stage . navigation)
  "(eliza-author-application stage [navigation/#f [chrome?]]) -- transient console-ui workbench.
F2 Field, F3 Rule, F4 isolated two-turn Preview, F5 Validate, F6 confirmed Install,
F7 confirmed Revert; Escape exits. Tab and release-activated buttons also work.
One ui-run! owner; standard dialogs are in-loop. Optional navigation signals
Chat/Exit before cleanup; standalone calls still return the stage. Chrome is on
by default; model-only injected drivers can explicitly omit its native painter.
No files, extra reader, scoring or implicit session reset. Store only stage data."
  (%eliza-author-check stage)
  (unless (and (<= (length navigation) 2)
               (or (null? navigation) (not (car navigation)) (procedure? (car navigation)))
               (or (< (length navigation) 2) (boolean? (cadr navigation))))
    (error "ELIZA author: expected optional navigation callback/#f and chrome flag"))
  (let ((status "Human-authored policy; no automatic learning or files.")
        (navigate (and (pair? navigation) (car navigation)))
        (chrome? (if (> (length navigation) 1) (cadr navigation) #t))
        (bar #f) (bar-visible? #f)
        (field 'description) (rule-index 0) (rule-field 'replies)
        (preview '()) (offset 0)
        (theme (ui-theme color:light-gray (color 24 36 56) (color 45 60 80)
                         (color 65 100 145) color:white color:light-cyan color:dark-gray)))
    (define (notice app text)
      (set! status (string-copy (substring text 0 (min 512 (string-length text)))))
      (ui-invalidate! app #t))
    (define (attempt app thunk)
      (guard (e ((error-object? e) (notice app (error-object-message e))))
        (thunk)))
    (define (shown value)
      (let ((text (format #f "~S" value)))
        (if (> (string-length text) 512) "" text)))
    (define (edit-value key text)
      (cond
        ((and (not (eq? key 'rule-id)) (eq? key 'id)) (eliza-author-id (string-trim text)))
        ((memq key '(description provenance greeting farewell blank-response)) (string-copy text))
        (else (eliza-author-parse stage text))))
    (define (edit-field app chosen)
      (if (not chosen) (notice app "Field selection cancelled; stage unchanged.")
          (begin
        (set! field chosen)
        (let* ((old (eliza-author-field stage field))
               (initial (cond ((string? old)
                               (if (and (<= (string-length old) 512)
                                        (not (any (lambda (c) (< (char->integer c) 32)) (string->list old))))
                                   old ""))
                              ((eq? field 'id) (if (symbol? old) (symbol->string old) ""))
                              (else (shown old)))))
          (ui-open-dialog! app
            (ui-prompt-dialog "Edit field" (string-append "Field: " (symbol->string field)
              ". Text fields use literal text; tables use data grammar. Long/multiline fields: pure API.") initial
              (lambda (app result)
                (if (eq? result #f) (notice app "Field edit cancelled; stage unchanged.")
                    (attempt app (lambda ()
                      (eliza-author-set! stage field (edit-value field result))
                      (set! preview '())
                      (notice app "Field staged only. Validate/preview/install are separate.")))))))))))
    (define (edit-rule-value app chosen)
      (when chosen
        (set! rule-field chosen)
        (let* ((rule (eliza-author-rule stage rule-index))
               (at (case rule-field ((id) 0) ((priority) 1) ((pattern) 2)
                         ((required) 3) ((replies) 4) ((memory) 5) (else 6)))
               (old (if (< at (vector-length rule)) (vector-ref rule at) #f)))
          (ui-open-dialog! app
            (ui-prompt-dialog "Edit rule" (string-append "Rule " (number->string rule-index)
              " / " (symbol->string rule-field) ". Existing IDs only in data grammar.")
              (shown old)
              (lambda (app result)
                (if (eq? result #f) (notice app "Rule edit cancelled; stage unchanged.")
                    (attempt app (lambda ()
                      (eliza-author-set-rule! stage rule-index rule-field
                        (eliza-author-parse stage result))
                      (set! preview '())
                      (notice app "Decomposition staged only; validate before installation."))))))))))
    (define (choose-rule-field app chosen)
      (when chosen
        (set! rule-index chosen)
        (ui-open-dialog! app (ui-choice-dialog "Rule field" "Select a copied rule field:"
          '(id priority pattern required replies memory topic) rule-field edit-rule-value))))
    (define (choose-rule app start)
      (when start
        (let* ((rules (eliza-author-field stage 'rules))
               (indices (map (lambda (i) (+ start i)) (iota (min 32 (- (vector-length rules) start))))))
          (ui-open-dialog! app (ui-choice-dialog "Rule" "Select zero-based declaration index:"
            (map (lambda (i)
                   (let* ((r (vector-ref rules i))
                          (label (string-append (number->string i) " "
                            (if (and (vector? r) (> (vector-length r) 0))
                                (shown (vector-ref r 0)) "malformed"))))
                     (cons i (substring label 0 (min 64 (string-length label))))))
                 indices)
            (if (memv rule-index indices) rule-index start) choose-rule-field)))))
    (define (do-preview app result)
      (if (eq? result #f) (notice app "Preview cancelled; no decision pass.")
          (attempt app (lambda ()
            ;; Two legitimate turns in ONE new unscored session, never a live replay.
            (set! preview (eliza-author-preview stage (list result result)))
            (set! offset 0)
            (notice app "Isolated two-turn preview; PgUp/PgDn review actual trace. No live effects.")))))
    (define (action app id)
      (attempt app (lambda ()
        (unless (or (memq id '(exit quit)) (and (>= (car (ui-size app)) 24) (>= (cadr (ui-size app)) 12)))
          (error "ELIZA author: enlarge to24x12 before authoring actions; stage unchanged"))
        (case id
          ((field)
           (ui-open-dialog! app (ui-choice-dialog "Profile field" "Inspect/edit owned field data:"
             %eliza-author-fields field edit-field)))
          ((rule)
           (let ((rules (eliza-author-field stage 'rules)))
             (unless (and (vector? rules) (<= 1 (vector-length rules) 64))
               (error "ELIZA author: stage needs1..64 rules for the rule selector"))
             (if (> (vector-length rules) 32)
                 (ui-open-dialog! app (ui-choice-dialog "Rule page" "Each page contains at most32 declarations."
                   '((0 . "Rules 0..31") (32 . "Rules 32..63"))
                   (if (< rule-index 32) 0 32) choose-rule))
                 (choose-rule app 0))))
          ((preview) (ui-open-dialog! app (ui-prompt-dialog "Preview wording"
                       "Literal conversation text, never Lisp. Two isolated turns show rotation."
                       "I feel sad" do-preview)))
          ((validate)
           (let ((report (eliza-author-diagnostics stage)))
             (notice app (cdr (assq 'message report)))))
          ((install)
           (ui-open-dialog! app (ui-confirm-dialog "Install profile"
             (string-append "Validate/install "
               (shown (eliza-author-field stage 'id)) " version "
               (shown (eliza-author-field stage 'version))
               "? Does NOT reset sessions or write files. Existing version must increase.")
             (lambda (app yes?)
               (if (not yes?) (notice app "Install cancelled; registry unchanged.")
                   (attempt app (lambda ()
                     (eliza-author-install! stage)
                     (notice app "Installed. Existing sessions require a SEPARATE explicit reset."))))))))
          ((revert)
           (ui-open-dialog! app (ui-confirm-dialog "Discard staged edits"
             "Restore the starting copied baseline? This does not uninstall or reset any session."
             (lambda (app yes?)
               (if (not yes?) (notice app "Revert cancelled; stage unchanged.")
                   (begin (eliza-author-cancel! stage) (set! preview '())
                          (notice app "Stage reverted only. Registry and sessions unchanged.")))))))
          ((exit quit)
           (when navigate (navigate (if (eq? id 'quit) 'quit 'chat)))
           (ui-quit! app))))))
    (define (views size)
      (if (or (< (car size) 24) (< (cadr size) 12)) '()
          (map (lambda (i)
                 (ui-view (list-ref '(field rule preview validate install revert exit) i) 'button
                   (ui-rectangle (+ 2 (* 16 (modulo i 3))) (+ 3 (* 3 (quotient i 3))) 14 2)
                   #t '()))
               (iota 7))))
    (define (rows)
      (if (pair? preview)
          (append
            (list (list 'trace-heading "Last successful isolated preview - not live dialogue"))
            (map (lambda (result) (list 'trace-summary (string-append "Preview reply: " (cdr (assq 'reply result))))) preview)
            (eliza-trace-rows (cdr (assq 'trace (cadr preview))) 72))
          (let* ((data (eliza-author-data stage))
                 (text (format #f "~S" (eliza-author-field stage field))))
            (list (list 'trace-summary (string-append "Selected field: " (symbol->string field)))
                  (list 'trace-code (substring text 0 (min 1800 (string-length text))) '())
                  (list 'trace-summary "Inspection is clipped; eliza-author-data returns complete copied data.")))))
    (define (paint app)
      (set-console-colors! (vector-ref theme 0) (vector-ref theme 1))
      (%ui-render-clear! (vector-ref theme 0) (vector-ref theme 1))
      (ui-write! (ui-surface app) 1 1 status color:yellow (vector-ref theme 1))
      (ui-write! (ui-surface app) 1 2
        (string-append "Draft id " (shown (eliza-author-field stage 'id))
                       " | version " (shown (eliza-author-field stage 'version))
                       " | not installed by editing")
        color:light-cyan (vector-ref theme 1))
      (if (or (< (car (ui-size app)) 24) (< (cadr (ui-size app)) 12))
          (ui-write! (ui-surface app) 1 3 "Enlarge to24x12; stage preserved." color:yellow (vector-ref theme 1))
          (begin
            (for-each (lambda (view)
                        (let ((r (ui-intersection (vector-ref view 2) (ui-surface app))))
                           (when r (ui-draw-raised-button! r
                                     (if (and navigate (eq? (vector-ref view 0) 'exit))
                                         "Chat" (symbol->string (vector-ref view 0)))
                                     (ui-button-state app (vector-ref view 0)) theme))))
                      (views (ui-size app)))
            (let* ((all (rows)) (height (max 0 (- (cadr (ui-size app)) 13)))
                   (start (min offset (max 0 (- (length all) height))))
                   (selected (list-tail all start)))
              (set! offset start)
              (let loop ((rest selected) (y 12) (left height))
                (when (and (pair? rest) (> left 0))
                  (ui-write! (ui-surface app) 1 y (cadar rest)
                    (case (caar rest) ((trace-title trace-heading) color:white)
                                      ((trace-summary) color:light-cyan) (else color:light-gray))
                    (vector-ref theme 1))
                  (loop (cdr rest) (+ y 1) (- left 1)))))))
      (%eliza-chrome-status! (ui-size app)
        (cond ((ui-modal app) "Tab controls | Enter accept | Esc cancel")
              ((and bar-visible? (ui-menu-bar-active? bar)) "Arrows/Enter menu | Esc back")
              (navigate "F10 menu | F2 field F4 preview F6 install | Esc Chat")
              (else "F10 menu | F2 field F4 preview F6 install | Esc close")))
      (when (ui-modal app)
        (ui-draw-dialog! (ui-modal app) (ui-size app) (ui-dialog-theme (vector-ref theme 1)) #t)))
    (let ((app
            (ui-application stage
              (lambda (app size) (views size))
              (lambda (app event target)
                (cond
                  ((memq (vector-ref event 0) '(activate command)) (action app target))
                  ((memq (vector-ref event 0) '(menu-open menu-close))
                   (ui-invalidate! app (ui-rectangle 0 (max 0 (- (cadr (ui-size app)) 1))
                     (car (ui-size app)) (min 1 (cadr (ui-size app))))))
                   ((eq? (vector-ref event 0) 'recovery)
                    ;; Authoring owns this policy even when the shared toolkit
                    ;; retains ordinary dialogs on recovery. Never commit a draft.
                    (when (ui-modal app) (ui-close-dialog! app #f))
                    (notice app "Input recovered; pending dialog cancelled, stage preserved."))
                  ((and (eq? (vector-ref event 0) 'key) (eq? (vector-ref event 1) 'down)
                        (null? (vector-ref event 4)))
                   (case (vector-ref event 2)
                     ((escape) (action app 'exit)) ((f2) (action app 'field)) ((f3) (action app 'rule))
                     ((f4) (action app 'preview)) ((f5) (action app 'validate))
                     ((f6) (action app 'install)) ((f7) (action app 'revert))
                     ((page-up) (set! offset (max 0 (- offset 5))) (ui-invalidate! app #t))
                     ((page-down) (set! offset (+ offset 5)) (ui-invalidate! app #t))))))
              (lambda (app now elapsed)
                ;; A tall standard modal may own row0. Hide the bar using public
                ;; APIs before painting; it must never erase the modal's title.
                (when chrome?
                  (cond ((and (ui-modal app) bar-visible?)
                         (ui-set-menu-bar! app #f) (set! bar-visible? #f))
                        ((and (not (ui-modal app)) (not bar-visible?))
                         (ui-set-menu-bar! app bar) (set! bar-visible? #t)))))
              (lambda (app damage)
                (if (eq? damage #t) (paint app)
                    (for-each (lambda (r) (%ui-uncover! r (lambda () (paint app)))) damage)))
              (lambda (app) (set! preview '()) (set! status "Workbench closed; stage data retained.")))))
      (ui-enable-button-states! app #t)
      (when chrome?
      (set! bar (ui-menu-bar
        (list
          (ui-menu-heading 'file "File" 'f
            (if navigate
                (list (ui-menu-item 'exit "Return to Chat" 'button #f #t)
                      (ui-menu-item 'quit "Exit workbench" 'button #f #t))
                (list (ui-menu-item 'exit "Close author" 'button #f #t))))
          (ui-menu-heading 'tools "Tools" 't
            (map (lambda (entry) (ui-menu-item (car entry) (cdr entry) 'button #f #t))
              '((field . "Field       F2") (rule . "Rule        F3")
                (preview . "Preview     F4") (validate . "Validate    F5")
                (install . "Install     F6") (revert . "Revert      F7")))))
        %eliza-chrome-theme "ELIZA Profile Author"))
      (ui-set-menu-bar! app bar) (set! bar-visible? #t))
      app)))

(define (eliza-author-run stage)
  "(eliza-author-run stage) -- explicitly attach one new console-ui workbench to persistent stage data.
Return the stage after cleanup; do not store the transient application in images.
Not an indefinitely suspended reference-VM or physical renderer certification."
  (ui-run! (eliza-author-application stage)))

(define (%eliza-author-drive! stage)
  (let ((request 'chat))
    (ui-run! (eliza-author-application stage (lambda (mode) (set! request mode))))
    request))
