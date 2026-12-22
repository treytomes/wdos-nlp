;;; EDIT-style chrome inside chat's existing owner. No ui-run!/input reader.
(require "chat-model.lisp")
(require 'console-ui/menu-bar)
(define %eliza-chrome-theme
  (ui-theme color:black color:light-gray color:light-gray color:blue
            color:white color:light-red color:dark-gray))
(define %eliza-chat-chrome (make-parameter #f))
(define (%eliza-app-directory)
  (let ((path (current-load-path)))
    (unless (string? path) (error "ELIZA: module path unavailable"))
    (let loop ((i (- (string-length path) 1)))
      (cond ((< i 0) (error "ELIZA: module directory unavailable"))
            ((char=? (string-ref path i) #\/) (substring path 0 (+ i 1)))
            (else (loop (- i 1)))))))
(define (%eliza-chat-title chat)
  (let ((profile (eliza-session-profile (eliza-chat-session chat))))
    (if (eq? (eliza-profile-id profile) 'original) "ELIZA"
        (string-append "ELIZA / " (symbol->string (eliza-profile-id profile))
                       " v" (number->string (eliza-profile-version profile))))))
(define (%eliza-chrome-status! size text)
  (let ((r (ui-rectangle 0 (max 0 (- (cadr size) 1)) (car size) (min 1 (cadr size)))))
    (ui-write! r 0 (vector-ref r 1)
      (string-append text (make-string (car size) #\space))
      color:black color:light-gray)))
(define (%eliza-chat-headings chat)
  (list
    (ui-menu-heading 'file "File" 'f (list (ui-menu-item 'quit "Exit" 'button #f #t)))
    (ui-menu-heading 'view "View" 'v
      (list (ui-menu-item 'why "Why this reply  Ctrl+E" 'checkbox (%eliza-chat-explaining? chat) #t)
            (ui-menu-item 'vader "VADER detail    Ctrl+D" 'checkbox (%eliza-chat-sentiment-open? chat) #t)))
     (ui-menu-heading 'tools "Tools" 't
       (append (list (ui-menu-item 'author "Profile Author" 'button #f #t))
         (if (%eliza-chat-context-menu)
             (list (ui-menu-item 'context-toggle "Wording context" 'checkbox
                       ((%eliza-chat-context-menu) chat 'state) #t)
                   (ui-menu-item 'context-why "Context decision" 'button #f #t))
             '())
         (if (%eliza-chat-response-menu)
             (list (ui-menu-item 'response-toggle "VADER reply selection" 'checkbox
                       ((%eliza-chat-response-menu) chat 'state) #t)
                   (ui-menu-item 'response-why "Reply selection decision" 'button #f #t))
              '())
          (if (%eliza-chat-topic-menu)
              (list (ui-menu-item 'topics-toggle "Structured topic memory" 'checkbox
                        ((%eliza-chat-topic-menu) chat 'state) #t)
                    (ui-menu-item 'topics-why "Topic recall decision" 'button #f #t))
              '())))
    (ui-menu-heading 'help "Help" 'h
      (list (ui-menu-item 'controls "Controls" 'button #f #t)))))
;; Our own #(application bar command background-repair? caption-key status).
(define (%eliza-chat-chrome-create chat)
  (let ((chrome (vector #f #f #f #f #f #f)))
    (vector-set! chrome 0
      (ui-application chat (lambda (app size) '())
        (lambda (app event target)
          (case (vector-ref event 0)
            ((command) (vector-set! chrome 2 target))
            ((menu-close) (vector-set! chrome 3 #t))))
        (lambda (app now elapsed) #f) (lambda (app damage) #f) (lambda (app) #f)))
    chrome))
(define (%eliza-chat-chrome-sync! chrome chat size)
  (let* ((app (vector-ref chrome 0)) (title (%eliza-chat-title chat))
         (key (list title size))
         (profile (eliza-session-profile (eliza-chat-session chat)))
         (short (string-append (symbol->string (eliza-profile-id profile))
                               " v" (number->string (eliza-profile-version profile))))
         (room (max 0 (- (car size) 26)))
         (caption (cond ((<= (string-length title) room) title)
                        ((<= (string-length short) room) short)
                        (else "ELIZA"))))
    (unless (equal? size (ui-size app)) (ui-layout! app size))
    (if (equal? key (vector-ref chrome 4))
        (ui-menu-bar-update! app (vector-ref chrome 1) (%eliza-chat-headings chat))
        (let ((bar (ui-menu-bar (%eliza-chat-headings chat) %eliza-chrome-theme caption)))
          (ui-set-menu-bar! app bar) (vector-set! chrome 1 bar) (vector-set! chrome 4 key)))))
(define (%eliza-chat-chrome-paint! chat . incremental)
  (let* ((size (console-size))
         (chrome (or (%eliza-chat-chrome) (%eliza-chat-chrome-create chat))))
    (%eliza-chat-chrome-sync! chrome chat size)
    (unless (pair? incremental) (ui-invalidate! (vector-ref chrome 0) #t))
    (ui-render! (vector-ref chrome 0))
    (let ((status
      (cond ((ui-menu-bar-active? (vector-ref chrome 1)) "Arrows/Enter menu | Esc back")
            ((eliza-choice-offer (eliza-chat-session chat))
             "F10 menu | Arrows select | Tab Choose/Cancel | Esc cancel")
            ((%eliza-chat-sentiment-open? chat)
             "F10 menu | Ctrl+D close | Ctrl+Shift+D older | Ctrl+Alt+D newer")
            (else "F10 menu | Ctrl+E Why | Ctrl+D VADER | Esc exit"))))
      (when (or (not (pair? incremental)) (not (equal? status (vector-ref chrome 5))))
        (%eliza-chrome-status! size status) (vector-set! chrome 5 status)))
    (when (ui-menu-bar-active? (vector-ref chrome 1)) (set-console-cursor-visible! #f))))
(define (%eliza-choice-cancel-gesture! choices)
  (when (vector-ref choices 1)
    (if eliza-chat-standard-radio?
        (begin (ui-radio-cancel! (vector-ref choices 2))
               (vector-set! choices 4 #f) (vector-set! choices 5 #t))
        (vector-set! choices 5 #f))))
(define (%eliza-chat-global-key? event)
  (and (eq? (vector-ref event 0) 'key)
    (or (and (memq 'ctrl (vector-ref event 4))
             (memq (vector-ref event 2) '(e d u l n home end)))
        (and (null? (vector-ref event 4)) (memq (vector-ref event 2) '(page-up page-down))))))
(define (%eliza-chat-chrome-event! chrome chat choices native)
  (%eliza-chat-chrome-sync! chrome chat (console-size))
  (let* ((app (vector-ref chrome 0)) (bar (vector-ref chrome 1))
         (event (ui-native-event native)) (kind (vector-ref event 0))
         (key (vector-ref event 2)) (mods (vector-ref event 4))
         (point (vector-ref event 5)) (active? (ui-menu-bar-active? bar))
         (activation?
           (or (and (eq? kind 'key) (eq? (vector-ref event 1) 'down)
                    (or (and (eq? key 'f10) (null? mods))
                        (and (memq 'alt mods) (not (any (lambda (m) (memq m '(ctrl meta))) mods))
                             (memq key '(f v t h)))))
               (and (eq? kind 'pointer) point (= (cadr point) 0)
                    (eq? (vector-ref event 1) 'down) (eq? (vector-ref event 6) 'primary)))))
    (vector-set! chrome 2 #f) (vector-set! chrome 3 #f)
    (cond
      ((memq kind '(resize recovery))
       (ui-dispatch! app event) #f) ; chat/choice still perform their existing recovery
      ((and active? (%eliza-chat-global-key? event))
       (ui-menu-bar-close! app bar 'cancel) 'close-and-dispatch)
      ((or active? activation?)
       (%eliza-choice-cancel-gesture! choices)
       ;; Switching headings can uncover a differently sized drop; use the
       ;; retained full background painter, not private toolkit slot mutation.
       (when (and active? (or activation?
                     (and (eq? kind 'key) (memq key '(left right tab)))))
         (vector-set! chrome 3 #t))
       (ui-dispatch! app event)
       (case (vector-ref chrome 2)
         ((author quit) (vector-ref chrome 2))
         ((why) (eliza-chat-toggle-explanation! chat) 'continue)
          ((vader) (eliza-chat-toggle-sentiment! chat) 'continue)
          ((context-toggle context-why)
           (when (%eliza-chat-context-menu)
             ((%eliza-chat-context-menu) chat (vector-ref chrome 2)))
           'continue)
           ((response-toggle response-why)
           (when (%eliza-chat-response-menu)
             ((%eliza-chat-response-menu) chat (vector-ref chrome 2)))
            'continue)
           ((topics-toggle topics-why)
            (when (%eliza-chat-topic-menu)
              ((%eliza-chat-topic-menu) chat (vector-ref chrome 2)))
            'continue)
         ((controls)
           (ui-menu-bar-help! app bar "ELIZA Controls"
             (append '("Enter / Ctrl+Enter sends; Space inserts into the composer."
              "Ctrl+E explains the actual last reply; Ctrl+D reviews stored VADER."
              "PgUp/PgDn review; Ctrl+End follows latest; Ctrl+U clears draft."
              "Ctrl+N resets; Ctrl+L clears only the view."
              "Choices: arrows select; Choose submits; Cancel preserves draft."
               "Tools / Profile Author opens copied staging after chat closes."
               "Optional context: /context on/off/why; /intent; /preference; /wording."
               "Wording reviewed is explicit suitability, not automatic detection."
               "Optional ORIGINAL reply policy: /response on/off/status/why."
              "Authoring never auto-installs. A replaced profile needs explicit reset."
              "= executes one USER Lisp datum, full power; it is not a sandbox."
               )
               (if (%eliza-chat-topic-menu)
                 '("Selected topics: /topics list/why/forget/confirm/correct/resume."
                   "Structured reports are not verified facts; /topics off restores legacy."
                   "No automatic clipboard, file or network operations.")
                 '("No automatic clipboard, file, network or knowledge operations."))))
          'continue)
         (else (if (vector-ref chrome 3) 'continue 'chrome))))
      (else #f))))
