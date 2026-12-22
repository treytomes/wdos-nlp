;;; Console adapter: opt-in compiled view with one general input owner, no DOM,
;;; read-line competition, clipboard promise, fake streaming or automatic save.
(library eliza-chat-view
  (export eliza-chat-layout eliza-chat-render! eliza-chat-run eliza-chat-resume!
          eliza-chat-standard-radio? eliza-chat-partial-review?))
(require "chat-model.lisp")
(require "choice-view.lisp")
(require "choice-legacy.lisp")
(require "chrome.lisp")
(require 'console-ui/markdown)
(define %eliza-workbench-path (string-append (%eliza-app-directory) "workbench.lisp"))
;; Declared before the lazy caller and retained as ordinary image data.
(define %eliza-chat-workbench-loaded? #f)
;; User-approved standard UX. Explicit legacy opt-out is available BEFORE attach.
(define eliza-chat-standard-radio? #t)
;; Read-only review repairs status/body/notice/footer; full painting stays available.
(define eliza-chat-partial-review? #t)
(define %eliza-chat-review-paint (make-parameter #f))
(define (%eliza-chat-paint-row? row)
  (let ((layout (%eliza-chat-review-paint)))
    (or (not layout)
        (and (<= (if (> (vector-ref layout 2) 1) (- (vector-ref layout 2) 1)
                     (vector-ref layout 2)) row)
             (< row (+ (vector-ref layout 2) (vector-ref layout 3))))
        (= row (vector-ref layout 6)) (= row (vector-ref layout 7)))))
;; Scope-local #(projection-key rows ids (viewport-key . hits) capture).
;; Keys copy scalar generations/view/geometry, never mutable value snapshots.
;; No image/model roots or idle driver.
(define %eliza-chat-view-cache (make-parameter #f))
(define (%eliza-chat-view-key chat width)
  (list (%eliza-chat-history chat) width (%eliza-chat-explaining? chat)
        (%eliza-chat-trace chat) (%eliza-chat-sentiment-open? chat)
        (%eliza-chat-selected chat) (%eliza-chat-sentiment-detail? chat)
        (%eliza-chat-next-id chat) (%eliza-chat-size chat) (eliza-chat-dropped-count chat)))
(define (%eliza-chat-view-key=? a b)
  ;; History and trace change by identity; never walk their mutable value graphs.
  (and (pair? a) (pair? b)
    (let loop ((a a) (b b) (index 0))
      (cond ((null? a) (null? b)) ((null? b) #f)
            ((and (if (memv index '(0 3)) (eq? (car a) (car b)) (eqv? (car a) (car b)))
                  (loop (cdr a) (cdr b) (+ index 1))) #t)
            (else #f)))))
(define (%eliza-chat-hit-key chat layout)
  (list (%eliza-chat-view-key chat (vector-ref layout 1)) (%eliza-chat-offset chat)
        (list (vector-ref layout 0) (vector-ref layout 2)
              (vector-ref layout 1) (vector-ref layout 3))))
(define (%eliza-chat-hit-key=? a b)
  (and (pair? a) (pair? b) (%eliza-chat-view-key=? (car a) (car b))
       (= (cadr a) (cadr b)) (equal? (caddr a) (caddr b))))
(define (%eliza-chat-projection chat width)
  (let* ((cache (%eliza-chat-view-cache)) (key (%eliza-chat-view-key chat width)))
    (if (and cache (%eliza-chat-view-key=? key (vector-ref cache 0))) (vector-ref cache 1)
        (let* ((history? (not (or (%eliza-chat-explaining? chat) (%eliza-chat-sentiment-open? chat))))
               (parts (and history? (map (lambda (entry)
                 (cons (%eliza-chat-entry-lines entry width)
                       (and (list-ref entry 4) (list-ref entry 3)))) (%eliza-chat-history chat))))
               (rows (if history? (apply append (map car parts)) (%eliza-chat-view-lines chat width))))
          (when cache
            (vector-set! cache 0 key) (vector-set! cache 1 rows)
            ;; Each projected row maps to the retained entry ID, never text/row identity.
            (vector-set! cache 2
              (if (not history?) '()
                  (apply append (map (lambda (part)
                    (map (lambda (ignored) (cdr part)) (car part))) parts)))))
          rows))))

(define (%eliza-chat-emotion? chat)
  (guard (e ((error-object? e) #f))
    (%eliza-emotion-owned (eliza-chat-session chat)) #t))
(define (eliza-chat-layout columns rows stats? . emotion)
  "(eliza-chat-layout columns rows stats?) -- return layout vector or #f below 12x6 cells.
Vector: margin, content-width, header-height, body-height, separator-row,
composer-row, notice-row, footer-row, full-stats?, draft-width. Actual cells only."
  (unless (and (exact-integer? columns) (<= 0 columns 2147483647)
               (exact-integer? rows) (<= 0 rows 2147483647) (boolean? stats?))
    (error "ELIZA chat: invalid layout arguments"))
  (and (>= columns 12) (>= rows 6)
       (let* ((width (min 72 (- columns 4)))
              (margin (max 1 (quotient (- columns width) 2)))
              (full? (and stats? (>= columns 64) (>= rows 14)))
              (header (cond (full? (if (and (pair? emotion) (car emotion)) 9 6))
                            ((>= rows 10) 3) (else 1))))
         (vector margin width header (max 1 (- rows 4 header))
                 (- rows 4) (- rows 3) (- rows 2) (- rows 1) full? (- width 5)))))

(define (%eliza-chat-row! x y text width foreground)
  "(%eliza-chat-row! x y text width foreground) -- clipped positioned text, never stream output."
  (when (%eliza-chat-paint-row? y)
    (let ((text (string-join (string-split (%eliza-chat-visible-text text) #\newline) " ")))
      (console-write-at! x y (substring text 0 (min width (string-length text))) foreground color:transparent))))

(define (%eliza-chat-code-row! x y text width spans . background-style)
  "(%eliza-chat-code-row! x y text width spans [foreground]) -- draw bounded display spans.
Use prepared scalar spans; never read/eval source or borrow trusted prompt syntax
metadata. Positioned writes preserve the composer caret and selected style."
  (when (%eliza-chat-paint-row? y)
    (ui-write-markdown-row! (ui-rectangle x y width 1) (list 'body text spans)
      (if (null? background-style) color:light-gray (car background-style)) color:transparent)))

(define (%eliza-chat-notice! chat layout)
  (%eliza-chat-row! (vector-ref layout 0) (vector-ref layout 6)
    (if (string=? (%eliza-chat-notice chat) "")
         "Enter sends; Esc exits."
        (%eliza-chat-notice chat))
    (vector-ref layout 1) color:yellow))

(define (%eliza-chat-composer! chat layout)
  "(%eliza-chat-composer! chat layout) -- redraw only the single-line editor/notice, never transcript rows."
  (let* ((x (vector-ref layout 0)) (width (vector-ref layout 1))
         (draft (%eliza-chat-draft chat)) (cursor (%eliza-chat-cursor chat))
         (draft-width (vector-ref layout 9))
         (start (max 0 (+ 1 (- cursor draft-width))))
         (end (min (string-length draft) (+ start draft-width))))
    (console-clear-region! x (vector-ref layout 5) width 2)
    (%eliza-chat-row! x (vector-ref layout 5)
      (string-append "You> " (substring draft start end)) width color:white)
    (%eliza-chat-notice! chat layout)
    (set-console-position! (+ x 5 (- cursor start)) (vector-ref layout 5))
    (set-console-cursor-visible! #t) (set-console-cursor-blink! #t)))

(define (%eliza-chat-edit-render! chat stats?)
  "(%eliza-chat-edit-render! chat stats?) -- avoid clearing/reflowing history on every keystroke."
  (let* ((size (console-size)) (layout (eliza-chat-layout (car size) (cadr size) stats? (%eliza-chat-emotion? chat))))
    (when layout (%eliza-chat-composer! chat layout))
    (console-flush)))

(define (%eliza-chat-review-render! chat stats? choices)
  (if eliza-chat-partial-review?
      (parameterize ((%eliza-chat-review-paint #t))
        (eliza-chat-render! chat stats? choices))
      (eliza-chat-render! chat stats? choices)))

(define (eliza-chat-render! chat stats? . choices)
  "(eliza-chat-render! chat stats?) -- redraw an owned application screen at a safe event boundary.
Call inside with-console-screen. Does not generate replies or change statistics.
If stats? is true, explicitly require panel.lisp beforehand and enable the session.
Uses original history for reflow; the single-line composer horizontally scrolls
around its scalar cursor. Tiny surfaces hide content, preserving the draft/model."
  (%eliza-chat-check chat)
  (when (%eliza-chat-view-cache) (vector-set! (%eliza-chat-view-cache) 4 #f))
  (let* ((size (console-size)) (columns (car size)) (rows (cadr size))
         (layout (eliza-chat-layout columns rows stats? (%eliza-chat-emotion? chat))))
    ;; Derive the repair rectangles from THIS paint's geometry snapshot only.
    (parameterize ((%eliza-chat-review-paint
                    (and (%eliza-chat-review-paint) layout
                         (not (eliza-choice-offer (eliza-chat-session chat))) layout)))
    (set-console-inverse! #f)
    (set-console-colors! color:light-gray color:transparent)
    (if (%eliza-chat-review-paint)
        (let* ((x (vector-ref layout 0)) (width (vector-ref layout 1))
               (top (vector-ref layout 2)) (status? (> top 1)))
          (console-clear-region! x (if status? (- top 1) top)
                                 width (+ (vector-ref layout 3) (if status? 1 0)))
          (console-clear-region! x (vector-ref layout 6) width 2))
        (console-clear!))
    (if (not layout)
        (begin
          (set-console-cursor-visible! #f)
          (%eliza-chat-row! 0 0 "ELIZA: enlarge window" columns color:yellow))
        (let* ((x (vector-ref layout 0)) (width (vector-ref layout 1))
               (top (vector-ref layout 2)) (height (vector-ref layout 3))
                (lines (%eliza-chat-projection chat width))
               (offset (%eliza-chat-clamp-offset! chat (length lines) height 0))
               (start (max 0 (- (length lines) height offset)))
                (visible (%eliza-chat-slice lines start height)))
          (when (%eliza-chat-view-cache)
            (vector-set! (%eliza-chat-view-cache) 3
              (cons (%eliza-chat-hit-key chat layout)
                (let loop ((ids (%eliza-chat-slice (vector-ref (%eliza-chat-view-cache) 2) start height))
                           (row top))
                  (if (null? ids) '()
                      (cons (cons row (car ids)) (loop (cdr ids) (+ row 1))))))))
          (when (> top 1)
            (%eliza-chat-row! x 1 (%eliza-chat-title chat)
              (if (vector-ref layout 8) (min width (- columns 31 x)) width) color:white))
          (when (> top 1)
            (%eliza-chat-row! x (- top 1)
               (string-append (cond
                                ((%eliza-chat-sentiment-open? chat)
                                 (string-append "VADER message #" (number->string (%eliza-chat-selected chat))))
                                ((%eliza-chat-explaining? chat) "Why this reply")
                                ((= offset 0) "Latest")
                                (else "Reviewing history"))
                             " | messages " (number->string (eliza-chat-history-count chat))
                             "/64 | dropped " (number->string (eliza-chat-dropped-count chat))
                             (if (%eliza-chat-tracing? chat) " | trace on" ""))
              width color:dark-gray))
          (when (and stats? (not (%eliza-chat-review-paint)))
            (if (vector-ref layout 8)
                (let loop ((lines (eliza-panel-lines (eliza-chat-session chat) (%eliza-chat-emotion? chat))) (row 1))
                  (unless (null? lines)
                    (console-write-at! (- columns 29) row (car lines) color:white color:blue)
                    (loop (cdr lines) (+ row 1))))
                (when (> top 1)
                  (%eliza-chat-row! x 1 (eliza-sentiment-summary (eliza-chat-session chat)) width color:light-gray))))
          (if (null? lines)
              (%eliza-chat-row! x top
                (cond
                  ((eliza-choice-offer (eliza-chat-session chat))
                   "Choose an activity below, or Cancel to type freely.")
                  ((eq? (eliza-profile-id (eliza-session-profile (eliza-chat-session chat))) 'original)
                   "What is on your mind?")
                  (else (%eliza-profile-blank (eliza-session-profile (eliza-chat-session chat)))))
                width color:light-gray)
              (let loop ((lines visible) (row top))
                (unless (null? lines)
                  (let ((line (car lines)))
                     (if (pair? (cddr line))
                         (%eliza-chat-code-row! x row (cadr line) width (caddr line)
                           (case (car line) ((markdown-heading) color:white)
                                 ((markdown-code) color:light-green) ((you-body) color:light-cyan)
                                 (else color:light-gray)))
                        (%eliza-chat-row! x row (cadr line) width
                          (case (car line) ((you you-body trace-summary) color:light-cyan)
                                  ((eliza trace-title vader-title) color:white)
                                  ((lisp-input) color:light-cyan) ((lisp-result) color:white)
                                  ((trace-heading vader-heading vader-warning) color:yellow)
                                  ((topic-info) color:yellow) ((topic-info-body) color:light-gray)
                                 ((error error-body vader-negative) color:light-red)
                                 ((vader-positive) color:light-green)
                                 ((vader-analysis-neutral vader-analysis) color:light-cyan)
                                  ((vader-muted) color:dark-gray)
                                  ((markdown-heading) color:white)
                                  ((markdown-code) color:light-green)
                                 (else color:light-gray)))))
                  (loop (cdr lines) (+ row 1)))))
          (if (%eliza-chat-review-paint)
              (%eliza-chat-notice! chat layout)
              (begin
                (console-write-at! x (vector-ref layout 4)
                  (make-string width (integer->char 196)) color:dark-gray color:transparent)
                (%eliza-chat-composer! chat layout)))
          (if #f #f)))
    (if eliza-chat-standard-radio?
        (%eliza-choice-draw! chat (if (pair? choices) (car choices) (%eliza-choice-ui)))
         (%eliza-legacy-choice-draw! chat (if (pair? choices) (car choices) (%eliza-legacy-choice-ui))))
    (%eliza-chat-chrome-paint! chat)
    (console-flush))))

(define (%eliza-chat-event! chat event stats? . choices)
  "(%eliza-chat-event! chat event stats?) -- return continue (full), review (bounded), edit, idle or quit.
Exact shortcuts; repeats never submit/reset. Resize/recovery preserve the draft.
General KEY input only: no native TEXT/IME/paste integration is promised."
  (let ((choice (and (pair? choices)
                    (if eliza-chat-standard-radio? (%eliza-choice-event! chat (car choices) event)
                        (%eliza-legacy-choice-event! chat (car choices) event)))))
    (if choice choice
  (case (input-event-kind event)
    ((resize) 'continue)
    ((recovery)
     (when (%eliza-chat-view-cache) (vector-set! (%eliza-chat-view-cache) 4 #f))
     (%eliza-chat-set-notice! chat "Input recovered; draft kept. Check it before sending.")
      'continue)
    ((pointer wheel) (%eliza-chat-review-event! chat event stats?))
    ((key)
     (when (%eliza-chat-view-cache) (vector-set! (%eliza-chat-view-cache) 4 #f))
     (let ((key (input-event-key event)) (action (input-event-key-action event))
           (mods (input-event-modifiers event)) (c (input-event-key-char event)))
       (cond
         ((eq? action 'up) 'idle)
         ((input-event-matches? event 'escape '() 'down) 'quit)
         ((input-event-matches? event 'n '(ctrl) 'down) (eliza-chat-new! chat) 'continue)
         ((input-event-matches? event 'l '(ctrl) 'down) (eliza-chat-clear-history! chat) 'continue)
           ((input-event-matches? event 'e '(ctrl) 'down) (eliza-chat-toggle-explanation! chat) 'review)
           ((input-event-matches? event 'd '(ctrl) 'down) (eliza-chat-toggle-sentiment! chat) 'review)
           ((input-event-matches? event 'd '(ctrl shift) 'down) (eliza-chat-step-sentiment! chat -1) 'review)
           ((input-event-matches? event 'd '(ctrl alt) 'down) (eliza-chat-step-sentiment! chat 1) 'review)
         ((input-event-matches? event 'u '(ctrl) 'down) (eliza-chat-edit! chat 'clear-draft) 'edit)
         ((or (input-event-matches? event 'enter '() 'down)
              (input-event-matches? event 'enter '(ctrl) 'down))
          (if (eq? (eliza-chat-submit! chat) 'quit) 'quit 'continue))
          ((or (and (null? mods) (memq key '(page-up page-down)))
               (input-event-matches? event 'end '(ctrl) 'down)
               (input-event-matches? event 'home '(ctrl) 'down))
            (let* ((size (console-size)) (layout (eliza-chat-layout (car size) (cadr size) stats? (%eliza-chat-emotion? chat)))
                  (before (%eliza-chat-offset chat)))
             (if (not layout) 'idle
                 (begin
                   (%eliza-chat-clamp-offset! chat
                     (length (%eliza-chat-projection chat (vector-ref layout 1))) (vector-ref layout 3)
                     (cond ((and (eq? key 'end) (memq 'ctrl mods)) -2147483648)
                           ((and (eq? key 'home) (memq 'ctrl mods)) 2147483647)
                           ((eq? key 'page-up) (vector-ref layout 3))
                           (else (- (vector-ref layout 3)))))
                   (if (= before (%eliza-chat-offset chat)) 'idle 'review)))))
         ((and (null? mods) (memq key '(left right home end backspace delete)))
          (eliza-chat-edit! chat key) 'edit)
         ((and c (not (memq 'ctrl mods)) (not (memq 'alt mods)) (not (memq 'meta mods))
               (>= (char->integer c) 32) (not (= (char->integer c) 127)))
          (eliza-chat-edit! chat 'insert c) 'edit)
         (else 'idle))))
    (else 'idle)))))

(define (%eliza-chat-wheel-rows delta unit height)
  ;; No acceleration or retained pixel residue:40 CSS px/row, line=rows,
  ;; page=body height. Round nonzero magnitude up; clamp to four pages/event.
  ;; Bound BEFORE page multiplication/exact conversion: a finite native delta
  ;; can otherwise overflow to infinity when scaled, or allocate a huge integer.
  (let* ((magnitude (abs delta)) (limit (* 4 height))
         (bounded (case unit
                    ((pixel) (min limit (/ magnitude 40)))
                    ((line) (min limit magnitude))
                    ((page) (* (min 4 magnitude) height))
                    (else 0)))
         (steps (inexact->exact (ceiling bounded))))
    (if (> delta 0) (- steps) steps)))
(define (%eliza-chat-review-event! chat native stats?)
  (let* ((cache (%eliza-chat-view-cache)) (size (console-size))
         (layout (eliza-chat-layout (car size) (cadr size) stats? (%eliza-chat-emotion? chat)))
         (event (ui-native-event native)) (point (vector-ref event 5))
         (kind (vector-ref event 0)) (edge (vector-ref event 1))
         (body (and layout (ui-rectangle (vector-ref layout 0) (vector-ref layout 2)
                                       (vector-ref layout 1) (vector-ref layout 3))))
         (inside (and body (ui-contains? body point))))
    (cond
      ((eq? kind 'wheel)
        (if (and inside (null? (vector-ref event 4))
                 (not (= (cadr (vector-ref event 8)) 0)))
           (let* ((delta (%eliza-chat-wheel-rows (cadr (vector-ref event 8))
                                               (vector-ref event 9) (vector-ref layout 3)))
                  (before (%eliza-chat-offset chat)))
             (when cache (vector-set! cache 4 #f))
             (%eliza-chat-clamp-offset! chat
               (length (%eliza-chat-projection chat (vector-ref layout 1))) (vector-ref layout 3) delta)
             (if (= before (%eliza-chat-offset chat)) 'idle 'review))
           'idle))
      ((not cache) 'idle)
      (else
        (let* ((mapping (vector-ref cache 3))
               (valid? (and layout (pair? mapping)
                            (%eliza-chat-hit-key=? (car mapping) (%eliza-chat-hit-key chat layout))))
               (hit (and inside valid? (assv (cadr point) (cdr mapping))))
              (id (and hit (cdr hit))) (press (vector-ref cache 4)))
         (cond
           ((eq? edge 'cancel) (vector-set! cache 4 #f) 'idle)
           ((and (eq? edge 'down) (eq? (vector-ref event 6) 'primary)
                 (null? (vector-ref event 4)))
             (vector-set! cache 4 (and id (list id (car mapping)))) 'idle)
           ((and (eq? edge 'up) (eq? (vector-ref event 6) 'primary))
            (vector-set! cache 4 #f)
            (if (and press id (= id (car press))
                      (%eliza-chat-hit-key=? (cadr press) (%eliza-chat-hit-key chat layout)))
                (begin (eliza-chat-select-sentiment! chat id) 'review) 'idle))
           ((and press (eq? edge 'move) (not (eqv? id (car press))))
            (vector-set! cache 4 #f) 'idle)
           (else 'idle)))))))

(define (eliza-chat-run . options)
  "(eliza-chat-run [session [show-stats? [trace?]]]) -- explicit compiled-console chat view.
Uses one general key/resize/recovery owner and a restoring screen scope. Does not
enable VADER implicitly; require panel.lisp and enable the session to show stats.
Enter/Ctrl-Enter sends, Escape or /quit returns, PgUp/PgDn reviews, Ctrl-End follows.
Ctrl-N /new reset session+view; Ctrl-L /clear clear view only; Ctrl-U clears draft.
Require trace.lisp before passing trace? #t; Ctrl+E or /why shows the latest reply.
Enabled VADER opts into per-message detail; Ctrl+D opens/closes, Ctrl+Shift+D
selects older and Ctrl+Alt+D newer analyzed messages. /vader ID selects explicitly.
Tracing is off by default and does not replay matching, rotation or VADER scoring.
Complete ordinary farewell input also returns. No stream-read EOF in this UI;
use eliza-run on CLI/file ports. Live reference replay is unsupported. To retain
history/draft across a completed view or image, use eliza-chat-resume! on a model;
close all presentation/input scopes before saving. Images do not save live input."
  (when (> (length options) 3) (error "ELIZA chat: expected session, stats and trace flags"))
  (let* ((session (if (null? options) (make-eliza) (car options)))
         (stats? (and (pair? options) (pair? (cdr options)) (cadr options)))
         (trace? (and (pair? options) (pair? (cdr options)) (pair? (cddr options)) (caddr options)))
          (chat (make-eliza-chat session)))
    (unless (boolean? stats?) (error "ELIZA chat: expected a Boolean stats flag"))
    (eliza-chat-set-tracing! chat trace?)
    (when (%eliza-scorer session) (eliza-chat-set-sentiment-detail! chat #t))
    (eliza-chat-resume! chat stats?))
  (if #f #f))

(define (%eliza-chat-drive! chat stats?)
  "(eliza-chat-resume! chat [show-stats?]) -- explicitly reattach an existing model to a fresh compiled-console scope.
Retains session, history, draft, review, tracing and sentiment choices. Does not
reset or rescore. Rendering clips/reflows to current geometry. Requires current
profile identity; stale sessions need explicit eliza-chat-new! before resuming.
Acquires one new screen/input scope and restores the caller's screen on exit.
Use only after the previous view has returned; save/restore images at the REPL,
never while a view, header or input scope is active. Native acceptance is separate."
  (%eliza-chat-check chat)
  (let ((session (eliza-chat-session chat)))
    (unless (boolean? stats?) (error "ELIZA chat: expected a Boolean stats flag"))
    (unless (and (%eliza-profile-current? (eliza-session-profile session))
                 (eq? (%eliza-script session) (%eliza-profile-script (eliza-session-profile session))))
      (error "ELIZA chat: script changed; call eliza-chat-new! before resuming"))
    ;; Resolve optional dependencies BEFORE taking over the screen.
    (when stats? (eliza-panel-lines session))
    (with-console-screen
      (lambda ()
        (with-input-events '(key resize pointer wheel)
          (lambda ()
            (parameterize ((%eliza-chat-view-cache (vector #f #f '() '() #f))
                           (%eliza-chat-chrome (%eliza-chat-chrome-create chat)))
             (let ((choices (if eliza-chat-standard-radio? (%eliza-choice-ui) (%eliza-legacy-choice-ui))))
            (eliza-chat-render! chat stats? choices)
            (let loop ()
              (let ((event (input-read-event)))
                (let* ((bar-action (and event (%eliza-chat-chrome-event! (%eliza-chat-chrome) chat choices event)))
                       (action (if (eq? bar-action 'close-and-dispatch)
                                   (let ((result (%eliza-chat-event! chat event stats? choices)))
                                     (if (memq result '(quit author)) result 'continue))
                                   (or bar-action (and event (%eliza-chat-event! chat event stats? choices)) 'idle))))
                  (if (memq action '(quit author)) action
                    (begin
                    (case action
                      ((continue) (eliza-chat-render! chat stats? choices))
                      ((review) (%eliza-chat-review-render! chat stats? choices))
                      ((choice) (%eliza-choice-draw! chat choices #t) (console-flush))
                      ((chrome) (%eliza-chat-chrome-paint! chat #t) (console-flush))
                      ((edit) (%eliza-chat-edit-render! chat stats?)))
                    (loop))))))))))))))

(define (eliza-chat-resume! chat . flags)
  "(eliza-chat-resume! chat [show-stats?]) -- fresh scopes around the same model.
EDIT menus can navigate to Profile Author only after chat's scopes close, then
reattach this model. Copied stages persist for this invocation; use an explicit
eliza-workbench record to retain stages across calls/images. Return unspecified."
  (%eliza-chat-check chat)
  (when (> (length flags) 1) (error "ELIZA chat: expected at most one stats flag"))
  (let ((stats? (and (pair? flags) (car flags))))
    (unless (boolean? stats?) (error "ELIZA chat: expected a Boolean stats flag"))
    ;; Saved images already carry the workbench procedures and canonical record
    ;; types. A fresh worker's transient require cache must not reload their
    ;; dependency graph and replace the types of the retained chat model.
    (unless %eliza-chat-workbench-loaded?
      (require %eliza-workbench-path))
    (eliza-workbench-run! (make-eliza-workbench chat) stats?))
  (if #f #f))
