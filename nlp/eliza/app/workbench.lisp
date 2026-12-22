;;; Outer mode orchestration. Every owning driver returns BEFORE the next starts.
(library eliza-workbench
  (export make-eliza-workbench eliza-workbench? eliza-workbench-chat
          eliza-workbench-mode eliza-workbench-stages eliza-workbench-stage
          eliza-workbench-run!))
;; A restored image may already own canonical chat records even though a new
;; worker has no transient import-cache entry. Do not redefine their types.
(unless (guard (e ((error-object? e) #f)) (procedure? %eliza-chat-drive!))
  (require "chat.lisp"))
(define %eliza-workbench-author-path (string-append (%eliza-app-directory) "author.lisp"))
(define %eliza-workbench-authoring-path (string-append (%eliza-app-directory) "../authoring/model.lisp"))
(define-record-type <eliza-workbench>
  (%make-eliza-workbench chat stages mode)
  eliza-workbench?
  (chat eliza-workbench-chat)
  (stages %eliza-workbench-stages %eliza-workbench-set-stages!)
  (mode eliza-workbench-mode %eliza-workbench-set-mode!))
(define %eliza-workbench-type <eliza-workbench>)
(define (%eliza-workbench-check work)
  (unless (eliza-workbench? work) (error "ELIZA: expected a workbench model")))
(define (make-eliza-workbench chat)
  "(make-eliza-workbench chat) -- explicit retained chat plus up to8 copied stages.
No UI, authoring import, reset, matching, scoring or file operation. Stages are
keyed by the selected session profile ID; later replacements do not silently
rebase pending edits. Only this data record belongs in closed-scope images."
  (%eliza-chat-check chat)
  (%make-eliza-workbench chat '() 'closed))
(define (eliza-workbench-stages work)
  "(eliza-workbench-stages work) -- copied (profile-id stage) containers, retaining stage identity."
  (%eliza-workbench-check work)
  (map (lambda (entry) (list (car entry) (cdr entry))) (%eliza-workbench-stages work)))
(define (eliza-workbench-stage work)
  "(eliza-workbench-stage work) -- explicitly obtain/create selected-profile staging.
Lazy-loads only authoring data. Retains the same owned stage across visits to the
same selected ID, even after installation; changing profile ID selects a separate
stage. Eight distinct IDs refuse rather than discard edits. No install/reset."
  (%eliza-workbench-check work)
  (let* ((profile (eliza-session-profile (eliza-chat-session (eliza-workbench-chat work))))
         (id (eliza-profile-id profile)) (entry (assq id (%eliza-workbench-stages work))))
    (if entry (cdr entry)
        (begin
          (when (>= (length (%eliza-workbench-stages work)) 8)
            (error "ELIZA: eight retained profile stages; use an existing profile or a new explicit workbench"))
          (require %eliza-workbench-authoring-path)
          (let ((stage (make-eliza-author profile)))
            (%eliza-workbench-set-stages! work
              (append (%eliza-workbench-stages work) (list (cons id stage))))
            stage)))))
(define (%eliza-workbench-current? chat)
  (let* ((session (eliza-chat-session chat)) (profile (eliza-session-profile session)))
    (and (%eliza-profile-current? profile) (eq? (%eliza-script session) (%eliza-profile-script profile)))))
(define (%eliza-workbench-reset! work)
  ;; This is only reached from the explicit stale gate action. Unlike Ctrl+N,
  ;; adoption keeps the user's draft/caret while visibly clearing history/counters.
  (let* ((chat (eliza-workbench-chat work)) (draft (eliza-chat-draft chat))
         (cursor (%eliza-chat-cursor chat))
         (id (eliza-profile-id (eliza-session-profile (eliza-chat-session chat)))))
    (eliza-chat-new! chat id)
    (%eliza-chat-set-draft! chat draft) (%eliza-chat-set-cursor! chat cursor)
    (%eliza-chat-set-notice! chat "Explicit reset adopted installed profile; history/counters cleared, draft kept.")))
(define (%eliza-workbench-stale! work)
  (let ((request 'quit))
    (define (action app id)
      (when (memq id '(reset author quit)) (set! request id) (ui-quit! app)))
    (define (views size)
      (if (or (< (car size) 24) (< (cadr size) 12)) '()
        (map (lambda (i)
          (ui-button-view (list-ref '(reset author quit) i)
            (list-ref '("Reset session" "Profile Author" "Exit") i)
            (list-ref '(r a x) i)
            (ui-rectangle 2 (+ 5 (* i 2)) (min 20 (- (car size) 4)) 2) #t))
          '(0 1 2))))
    (let ((app (ui-application work
      (lambda (app size) (views size))
      (lambda (app event target)
        (cond ((memq (vector-ref event 0) '(command activate)) (action app target))
              ((and (eq? (vector-ref event 0) 'key) (eq? (vector-ref event 1) 'down))
               (cond ((eq? (vector-ref event 2) 'escape) (action app 'quit))
                     ((and (eq? (vector-ref event 2) 'n) (equal? (vector-ref event 4) '(ctrl)))
                      (action app 'reset))))))
      (lambda (app now elapsed) #f)
      (lambda (app damage)
        (let ((surface (ui-surface app)) (bg (color 24 36 56)))
          (do ((y 0 (+ y 1))) ((= y (cadr (ui-size app))))
            (ui-write! surface 0 y (make-string (car (ui-size app)) #\space) color:light-gray bg))
          (ui-write! surface 2 2 "Profile changed; chat is stale." color:light-red bg)
          (ui-write! surface 2 3 "Reset clears history/counters; draft kept." color:yellow bg)
          (for-each (lambda (view)
            (let ((r (ui-intersection (vector-ref view 2) surface)) (id (vector-ref view 0)))
              (when r (ui-draw-raised-button! r
                (case id ((reset) "Reset session") ((author) "Profile Author") (else "Exit"))
                (ui-button-state app id) %eliza-chrome-theme))))
            (views (ui-size app)))
          (%eliza-chrome-status! (ui-size app) "F10 menu | Explicit reset only | Esc exit")))
      (lambda (app) #f))))
      ;; Layout callback is kept locally instead of relying on private app slots.
      (ui-enable-button-states! app #t)
      (ui-set-menu-bar! app (ui-menu-bar
        (list (ui-menu-heading 'file "File" 'f
          (list (ui-menu-item 'reset "Reset session (draft kept)" 'button #f #t)
                (ui-menu-item 'author "Profile Author" 'button #f #t)
                (ui-menu-item 'quit "Exit" 'button #f #t))))
        %eliza-chrome-theme "ELIZA - stale"))
      (ui-run! app))
    request))
(define (eliza-workbench-run! work . flags)
  "(eliza-workbench-run! work [show-stats?]) -- explicit outer Chat/Author driver.
Private chat, author and stale-gate owners never nest. Returning from Author
reattaches the SAME chat only after its scope closes; a replaced profile gates
visibly until explicit Reset (history/counters clear, draft/caret retained).
Return this data record. Last mode is informational, never automatic authority
on restore. No automatic install, scoring, knowledge, clipboard or file work."
  (%eliza-workbench-check work)
  (when (> (length flags) 1) (error "ELIZA: expected one optional stats flag"))
  (let ((stats? (and (pair? flags) (car flags))) (chat (eliza-workbench-chat work)))
    (unless (boolean? stats?) (error "ELIZA: expected a Boolean stats flag"))
    (dynamic-wind (lambda () #f)
    (lambda ()
    (let loop ((mode 'chat))
      (case mode
        ((author)
         (%eliza-workbench-set-mode! work 'author)
         (let ((stage (eliza-workbench-stage work)))
           (require %eliza-workbench-author-path)
           (if (eq? (%eliza-author-drive! stage) 'quit) work (loop 'chat))))
        (else
         (if (%eliza-workbench-current? chat)
             (begin
               (%eliza-workbench-set-mode! work 'chat)
               (if (eq? (%eliza-chat-drive! chat stats?) 'author) (loop 'author) work))
             (begin
               (%eliza-workbench-set-mode! work 'stale)
               (case (%eliza-workbench-stale! work)
                 ((reset) (%eliza-workbench-reset! work) (loop 'chat))
                 ((author) (loop 'author))
                  (else work))))))))
    (lambda () (%eliza-workbench-set-mode! work 'closed)))
    work))

;; A closed retained model can reattach in a fresh worker without re-importing
;; the record definitions already carried by its compatible image.
(set! %eliza-chat-workbench-loaded? #t)
