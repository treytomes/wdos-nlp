;;; Optional finite positioned report. No input, clearing or opaque global roots.
(require "reports.lisp")
(require 'display)
(define (expert-console-report! report)
  "Draw at most 80 columns/25 rows of ASCII-safe text; restore console state.
Explicit capability refusal propagates (CLI is not a console). No second reader."
  (if (or (not (string? report)) (> (string-length report) 160000)) (error "report size"))
  (with-console-state
    (lambda ()
      (let* ((size (console-size)) (width (min 80 (car size))) (height (min 25 (cadr size))))
        (set-console-inverse! #f)
        (let loop ((i 0) (row 0) (column 0) (chars '()))
          (cond ((or (>= row height) (<= width 0)) #f)
                ((or (= i (string-length report)) (= column width)
                     (char=? (string-ref report i) #\newline))
                 (console-write-at! 0 row (list->string (reverse chars)))
                 (if (< i (string-length report))
                     (loop (if (char=? (string-ref report i) #\newline) (+ i 1) i) (+ row 1) 0 '())))
                (else
                 (let* ((c (string-ref report i)) (n (char->integer c)))
                   (loop (+ i 1) row (+ column 1)
                         (cons (if (<= 32 n 126) c #\?) chars))))))
        (console-flush)))))
