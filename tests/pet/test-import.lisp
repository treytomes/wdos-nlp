(require 'test)
(define pet-test-import-output
  (with-output-to-string (lambda () (require "../../pet/cognition.lisp"))))

(define-test cold-import-is-definition-only
  (check pet-test-import-output "")
  (check (expert-base-claims) '())
  (check *expert-rules* '())
  (check *expert-working-memory* '())
  (check *expert-domain-document* #f)
  (check (directory-list "/tmp") '())
  (check (call-with-pet-cognition (lambda (c) 'ok)) 'ok)
  (check (directory-list "/tmp") '()))

(when (main-module?) (run-tests/report))
