(require 'pretty)
(require 'proc)

;;; Four-column tabs and a solid backdrop beneath the console.
(hash-table-set! *env* 'tab-width 4)
(require 'display)
(set-display-mode! 7 'solid-color)
(set-display-color! (display-layer 7) (color 24 36 56))
(set-display-alpha! (display-layer 7) 1)
(set-console-colors! color:white color:transparent)

;;; Short home label : home-relative directory, followed by "$ ".
(set-prompt!
  (list (prompt-segment "wdos-nlp" color:light-green)
        (prompt-segment ":" color:white)
        (prompt-segment 'home-relative-directory color:light-blue))
  "$ ")
(console-flush)

;;; Dump anything to the console.
(define (dump obj)
  "
    (dump obj) -- print pretty Lisp with syntax colors, then return obj.
    Restore colors/inverse, not the caret. Non-console and large output stays plain.
  "
  (let* ((text (pretty-string obj))
         (spans (and (<= (string-length text) 8192) (pretty-syntax text)))
         (style (and spans
                  (guard (e ((error-object? e) #f))
                    (list (console-colors) (console-inverse?))))))
    (if (not style)
        (begin (write-string text) (newline))
        (let ((colors (car style)) (inverse (cadr style)) (at 0))
          (dynamic-wind
            (lambda () (set-console-inverse! #f))
            (lambda ()
              (for-each
                (lambda (span)
                  (when (< at (car span))
                    (set-console-colors! (car colors) (cadr colors))
                    (write-string (substring text at (car span))))
                  (set-console-colors!
                    (case (caddr span)
                      ((paren) color:light-gray) ((symbol) color:light-cyan)
                      ((number) color:light-magenta) ((string) color:light-green)
                      ((literal) color:yellow) ((comment) color:dark-gray)
                      (else (car colors)))
                    (cadr colors))
                  (write-string (substring text (car span) (cadr span)))
                  (set! at (cadr span)))
                spans)
              (set-console-colors! (car colors) (cadr colors))
              (write-string (substring text at))
              (newline)
              (console-flush))
            (lambda ()
              (set-console-colors! (car colors) (cadr colors))
              (set-console-inverse! inverse))))))
  obj)

;;; Project-specific shortcuts.
(define (eliza) (run-file "~/nlp/eliza"))

;;; Show working tree status.
(define (git-status) (display (run-program "git" "status" "--short" "--branch")))

;;; Pull from origin.
(define (git-pull) (display (run-program "git" "pull" "--ff-only" "origin")))

;;; Stage everything, commit, and push.
(define (git-push message)
	(display (run-program "git" "add" "-A"))
	(display (run-program "git" "commit" "-m" message))
	(display (run-program "git" "push" "origin" "HEAD"))
)

;;; Show recent commits.
(define (git-log) (display (run-program "git" "log" "--oneline" "-10")))

;;; Show unstaged changes.
(define (git-diff) (display (run-program "git" "diff")))
