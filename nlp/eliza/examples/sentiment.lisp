;;; Finite offline/CLI example. Quiet on load/require; no console drawing.
(require "../integrations/sentiment.lisp")
(define (eliza-sentiment-example)
  "(eliza-sentiment-example) -- print a finite three-turn offline example and per-turn summaries."
  (let ((session (make-eliza)))
    (eliza-enable-sentiment! session)
    (display (eliza-sentiment-summary session)) (newline)
    (for-each
      (lambda (text)
        (display "YOU> ") (display text) (newline)
        (display "ELIZA> ") (display (eliza-reply session text)) (newline)
        (display (eliza-sentiment-summary session)) (newline))
      '("The book was good." "Today SUX!" "table chair"))
    (if #f #f)))
(when (main-module?) (eliza-sentiment-example))
