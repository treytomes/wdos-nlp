;;; Finite, original-script walkthrough. No input, VADER, graphics or network.
(require "../diagnostics/trace.lisp")
(define (eliza-trace-example)
  "(eliza-trace-example) -- print actual decision traces for three original-script turns."
  (let ((session (make-eliza)))
    (for-each
      (lambda (text)
        (let ((result (eliza-reply/trace session text)))
          (display "YOU> ") (display text) (newline)
          (display "ELIZA> ") (display (cdr (assq 'reply result))) (newline)
          (for-each (lambda (line) (display line) (newline))
                    (eliza-trace-lines (cdr (assq 'trace result))))
          (newline)))
      '("Well, I feel worried about my future." "unrelated" "unrelated")))
  (if #f #f))
(when (main-module?) (eliza-trace-example))
