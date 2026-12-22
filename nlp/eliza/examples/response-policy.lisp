;;; Finite original-style contrasts. No UI, network, automatic logs or evaluation.
(require "../integrations/response-policy.lisp")
(require "../diagnostics/trace.lisp")
(define (eliza-response-policy-example)
  (for-each
    (lambda (text)
      (let ((session (make-eliza)))
        (eliza-enable-sentiment! session)
        (eliza-enable-response-policy! session)
        (let* ((result (eliza-reply/trace session text))
               (selection (eliza-response-selection session)))
          (display text) (newline)
          (display (cdr (assq 'reply result))) (newline)
          (display "Actual selection: ") (write (cdr (assq 'reason selection)))
          (display " / ") (write (cdr (assq 'template-id selection))) (newline))))
    '("I feel awful" "I feel happy" "I feel table chair" "She said I feel awful"
      "I feel good but bad" "favorite bible verse"))
  (if #f #f))
(when (main-module?) (eliza-response-policy-example))
