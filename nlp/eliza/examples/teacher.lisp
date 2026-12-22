;;; Finite, device-free lesson examples. No code from chat is evaluated.
(require "../profiles/wdos-lisp.lisp")
(require "../core/eliza.lisp")
(define (eliza-teacher-example)
  (let ((session (make-eliza 'wdos-lisp)))
    (for-each
      (lambda (text)
        (display "YOU> ") (display text) (newline)
        (display "TEACHER> ") (display (eliza-reply session text)) (newline))
      '("topics" "route hints" "activity quote" "demo expressions" "practice values" "answer values"
        "pause" "return quote" "14" "hint repl" "answer interrupts"))))
(when (main-module?) (eliza-teacher-example))
