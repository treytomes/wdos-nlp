;;; Explicit graphical presentation, never a dependency of core/CLI ELIZA.
;;; Scoped top-row reservation on the console's own plane. Stream output and
;;; line editing stay below it; no overlay suppression exception is needed.
;;; The Host restores the covered header cells on release, even after resizing.
(library eliza-panel
  (export make-eliza-panel eliza-panel? eliza-panel-layout eliza-panel-lines
          eliza-panel-hide! eliza-panel-update! eliza-panel-close! eliza-panel-run))
(require "../integrations/sentiment.lisp")

(define-record-type <eliza-panel>
  (%make-eliza-panel active visible token)
  eliza-panel?
  (active %eliza-panel-active %eliza-panel-set-active!)
  (visible %eliza-panel-visible %eliza-panel-set-visible!)
  (token %eliza-panel-token %eliza-panel-set-token!))
(define %eliza-panel-type <eliza-panel>)

;; Single-line CP437 tiles, matching data-table.lisp. These are glyph indices,
;; NOT Unicode box-drawing characters (which exceed the console's 0..255 atlas).
;; Keep the panel standalone: it does not need the general table printer.
(define %eliza-tile-horizontal 196)
(define %eliza-tile-vertical 179)
(define %eliza-tile-top-left 218)
(define %eliza-tile-top-right 191)
(define %eliza-tile-bottom-left 192)
(define %eliza-tile-bottom-right 217)

(define (%eliza-panel-check panel)
  "(%eliza-panel-check panel) -- reject foreign or closed panel records."
  (unless (and (eliza-panel? panel) (%eliza-panel-active panel))
    (error "ELIZA panel: expected an active panel")))

(define (%eliza-panel-emotion? session)
  (guard (e ((error-object? e) #f)) (%eliza-emotion-owned session) #t))
(define (eliza-panel-layout columns rows . emotion)
  "(eliza-panel-layout columns rows) -- return (column row width height), or #f below 30x6 cells.
Use console-size, not display-size, CSS pixels or DPR. One-cell top/right inset."
  (unless (and (exact-integer? columns) (exact-integer? rows)
               (>= columns 0) (>= rows 0)
               (<= columns 2147483647) (<= rows 2147483647))
    (error "ELIZA panel: expected nonnegative cell dimensions"))
  (let ((bot? (and (pair? emotion) (car emotion))))
    (and (>= columns 30) (>= rows (if bot? 9 6))
         (list (- columns 29) 1 28 (if bot? 7 4)))))

(define (%eliza-panel-field text)
  "(%eliza-panel-field text) -- return a padded 28-cell CP437 row; truncate huge fields with ellipsis."
  ;; Bound even arbitrarily large count strings. Every redraw occupies 28 cells.
  (let ((text (if (> (string-length text) 24)
                  (string-append (substring text 0 21) "...") text)))
    (let ((vertical (string (integer->char %eliza-tile-vertical))))
      (string-append vertical " " text (make-string (- 24 (string-length text)) #\space) " " vertical))))

(define (%eliza-panel-border left right)
  "(%eliza-panel-border left right) -- return a 28-cell single-line CP437 border."
  (string-append (string (integer->char left))
                 (make-string 26 (integer->char %eliza-tile-horizontal))
                 (string (integer->char right))))

(define (eliza-panel-lines session . emotion)
  "Copied VADER rows; optional Bot emotion rows are fictional,not wording scores."
  (let ((stats (eliza-sentiment-stats session))
        (bot (and (pair? emotion) (car emotion) (eliza-emotion-settings session))))
    (append (list (%eliza-panel-border %eliza-tile-top-left %eliza-tile-top-right)
          (%eliza-panel-field
            (string-append "Mean compound: " (%eliza-signed-four (cdr (assq 'mean-compound stats)))))
          (%eliza-panel-field
            (string-append "Turns: " (number->string (cdr (assq 'turns stats))))))
      (if bot
        (list (%eliza-panel-field "Bot emotion")
              (%eliza-panel-field (string-append "Mode: "
                  (symbol->string (cdr (assq 'mode bot)))))
              (%eliza-panel-field (string-append "C:"
                (number->string (cdr (assq 'concern bot))) " I:"
                (number->string (cdr (assq 'irritation bot))) " G:"
                (number->string (cdr (assq 'guardedness bot))) " /100")))
        '())
      (list (%eliza-panel-border %eliza-tile-bottom-left %eliza-tile-bottom-right)))))

(define (make-eliza-panel . sessions)
  "(make-eliza-panel) -- reserve five top console rows, preserving their cells for release.
Refuse an existing reservation rather than stealing another application's header.
Small consoles defer acquisition until an update fits. Requires the wdos scoped
header API; unavailable CLI hosts raise a condition. Close before image operations."
  (unless (= (console-reserved-top) 0)
    (error "ELIZA panel: console header is already reserved"))
  (when (> (length sessions) 1) (error "ELIZA panel: at most one session"))
  (let ((size (console-size))
        (bot? (and (pair? sessions) (%eliza-panel-emotion? (car sessions)))))
    (%make-eliza-panel #t #f
      (and (eliza-panel-layout (car size) (cadr size) bot?)
           (console-reserve-top! (if bot? 8 5))))))

(define (eliza-panel-hide! panel)
  "(eliza-panel-hide! panel) -- clear only the reserved visible header; keep the reservation.
Stream output and editing remain below it. Original covered cells are restored
on close, not on hide; no transcript cells, caret, style or input mode are changed."
  (%eliza-panel-check panel)
  (when (%eliza-panel-token panel)
    (let ((size (console-size)))
      (console-clear-region! 0 0 (car size) (console-reserved-top))))
  (%eliza-panel-set-visible! panel #f)
  (console-flush))

(define (eliza-panel-update! panel session)
  "(eliza-panel-update! panel session) -- finite safe-boundary redraw; return #t if drawn, #f if hidden.
Re-query console-size each time; hide on small surfaces or disabled tracking.
Draw on console 3, so stats stay visible during normal line input and scrolling.
The Host reserves/restores header cells; Lisp retains no transcript snapshots.
Call at safe boundaries; geometry is refreshed after a cancelled resize read."
  (%eliza-panel-check panel)
  (let* ((bot? (%eliza-panel-emotion? session))
         (lines (eliza-panel-lines session bot?))
         (enabled? (cdr (assq 'enabled? (eliza-sentiment-stats session))))
          (size (console-size))
          (layout (eliza-panel-layout (car size) (cadr size) bot?))
          (height (if bot? 8 5)))
    (when (and layout (%eliza-panel-token panel) (not (= (console-reserved-top) height)))
      (console-release-top! (%eliza-panel-token panel))
      (%eliza-panel-set-token! panel #f))
    (when (and layout (not (%eliza-panel-token panel)))
      (unless (= (console-reserved-top) 0)
        (error "ELIZA panel: console header is already reserved"))
      (%eliza-panel-set-token! panel (console-reserve-top! height)))
    (eliza-panel-hide! panel)
    (if (and enabled? layout)
        (begin
          (with-console-state
            (lambda ()
              (set-console-inverse! #f)
              (let ((x (car layout)) (y (cadr layout)))
                (let loop ((lines lines) (row y))
                  (unless (null? lines)
                    (console-write-at! x row (car lines) color:white color:blue)
                    (loop (cdr lines) (+ row 1)))))))
          (console-flush)
          (%eliza-panel-set-visible! panel #t)
          #t)
        #f)))

(define (eliza-panel-close! panel)
  "(eliza-panel-close! panel) -- idempotently restore covered header cells and release the reservation.
Transcript below the header is retained; the stream caret is not rewound.
The receipt is transient, not session/image authority."
  (unless (eliza-panel? panel) (error "ELIZA panel: expected a panel"))
  (when (%eliza-panel-active panel)
    (when (%eliza-panel-token panel)
      (console-release-top! (%eliza-panel-token panel))
      (%eliza-panel-set-token! panel #f))
    (%eliza-panel-set-visible! panel #f)
    (%eliza-panel-set-active! panel #f))
  (if #f #f))

(define (eliza-panel-run . sessions)
  "(eliza-panel-run [session]) -- explicitly enable tracking and run a compiled-console conversation.
Acquires no raw/general reader. Keeps a top-right panel visible during input,
with output/editing confined below a five-row header. Reuses supplied session,
restores the original covered header on unwind.
Use eliza-run and eliza-sentiment-summary on the CLI instead. The reference
evaluator's suspended-datum replay is not supported by this graphical loop."
  (when (> (length sessions) 1) (error "ELIZA: expected at most one session"))
  (let ((session (if (null? sessions) (make-eliza) (car sessions))))
    (%eliza-session-check session)
    (let ((panel (make-eliza-panel session)))
      (dynamic-wind
        (lambda () (eliza-enable-sentiment! session))
        (lambda ()
          (if (eq? (eliza-profile-id (eliza-session-profile session)) 'original)
              (begin (display "ELIZA-inspired pattern matcher (not a therapist).") (newline)
                     (display "Optional VADER text statistics; say bye to leave.") (newline))
              (begin (display (%eliza-profile-greeting (eliza-session-profile session))) (newline)
                     (display "Optional VADER text statistics.") (newline)))
          (let loop ()
             (display "YOU> ")
             (eliza-panel-update! panel session)
             (let ((line (read-line)))
              (if (eof-object? line)
                  (begin (display "ELIZA> ")
                         (display (%eliza-profile-farewell (eliza-session-profile session))) (newline))
                  (let ((quit? #f))
                    (guard (e ((error-object? e)
                               (display "ELIZA> ") (display (error-object-message e)) (newline)))
                      (set! quit? (eliza-quit? line (eliza-session-profile session)))
                      ;; Compute before printing, so scoring errors cannot repeat
                      ;; a successful reply or an already emitted prefix.
                      (let ((reply (eliza-reply session line)))
                        (display "ELIZA> ") (display reply) (newline)))
                    (unless quit? (loop))))))
          (if #f #f))
        (lambda () (eliza-panel-close! panel))))))
