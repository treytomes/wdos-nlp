(require 'test)
(require "../../pet/cognition.lisp")

(define-test bounded-scratch-admission-releases-its-lease
  (do ((n 1 (+ n 1))) ((> n 16))
    (make-directory (string-append "/tmp/pet-cognition-" (number->string n))))
  (check-error (pet-cognition-open) "pet snapshot directory limit")
  (check (expert-base-claims) '())
  (check *expert-rules* '())
  (check *expert-domain-document* #f)
  (check (length (directory-list "/tmp")) 16)
  ;; The fixture, not the adapter, removes the directories it explicitly made.
  (do ((n 1 (+ n 1))) ((> n 16))
    (delete-file (string-append "/tmp/pet-cognition-" (number->string n))))
  (check (call-with-pet-cognition (lambda (c) 'ok)) 'ok)
  (check (directory-list "/tmp") '()))

(when (main-module?) (run-tests/report))
