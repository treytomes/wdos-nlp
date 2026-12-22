;;; Finite independent lesson route. No live conversation, scoring or file writes.
(require "../core/eliza.lisp")
(require "../profiles/patterns.lisp")
(require "../diagnostics/trace.lisp")
(define (eliza-learning-example)
  "(eliza-learning-example) -- explicitly show two learner-chosen routes and real echo traces.
Content is independently authored; no Hayward script, evaluation or grading."
  (for-each
    (lambda (route)
      (let ((session (make-eliza 'patterns)))
        (display "Pattern Lab route") (newline)
        (for-each (lambda (text)
                    (display "YOU> ") (display text) (newline)
                    (display "LAB> ") (display (eliza-reply session text)) (newline))
                  route)))
    '(("captures" "practice captures" "hint captures" "answer captures" "selection" "done")
      ("reflection" "mirror my book" "pause" "return rotation" "practice rotation" "done")))
  (let ((session (make-eliza 'patterns)))
    (for-each
      (lambda (text)
        (let ((result (eliza-reply/trace session text)))
          (display (cdr (assq 'reply result))) (newline)
          (for-each (lambda (line) (display line) (newline))
                    (eliza-trace-lines (cdr (assq 'trace result))))))
      '("echo" "echo my book" "echo my book")))
  (if #f #f))
(when (main-module?) (eliza-learning-example))
