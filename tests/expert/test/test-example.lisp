;;; Guarded example import and exact finite output, checked outside capture.
(require 'test)
(require "../../../nlp/expert/init.lisp")

(define-test example-load-is-quiet-and-does-not-seed
  (check (with-output-to-string (lambda () (load "../examples/backward-family.lisp"))) "")
  (check *expert-spo-kb* '()))

(define-test explicit-example-is-finite-and-backward-only
  (check (with-output-to-string expert-backward-family-example)
         "Children of Parent B: (\"child-b1\" \"child-b2\" \"child-b3\" \"child-b4\")\nBackward only: forward unloaded; derived facts 0; base unchanged\n")
  (check *expert-working-memory* '())
  (check (guard (e (#t 'unloaded)) expert-run-inference) 'unloaded))

(when (main-module?) (run-tests/report))
