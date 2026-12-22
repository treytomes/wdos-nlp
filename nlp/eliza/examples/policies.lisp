;;; Finite, VADER-free comparison. No automatic chat or historical interpreter.
(require "../core/eliza.lisp")
(require "../profiles/doctor.lisp")
(define (eliza-policy-example)
  "(eliza-policy-example) -- compare default immediate recall with DOCTOR periodic-4 on fresh sessions."
  (for-each
    (lambda (id)
      (let ((session (make-eliza id)))
        (display "Profile: ") (display id) (newline)
        (for-each
          (lambda (text)
            (display "YOU> ") (display text) (newline)
            (display "ELIZA> ") (display (eliza-reply session text)) (newline))
          '("my cat" "table" "chair" "lamp" "bye"))))
    '(original doctor)))
(when (main-module?) (eliza-policy-example))
