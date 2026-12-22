;;; Pinned source expectations; only imports/binding names/entry adapted.
;;; Unit tests for expert/data.lisp, the family the demos and the tests use.
;;;
;;; Run with:  cog-lisp.sh expert/test/test-data.lisp

(require 'test)
(require "../../../nlp/expert/knowledge-base.lisp")
(require "../../../nlp/expert/inference-core.lisp")
(require "../../../nlp/expert/backward-chaining.lisp")
(require "../../../nlp/expert/data.lisp")

(define (%expert-test-fresh)
  "(fresh)
Empties the knowledge base and the rules: a fresh start for a test."
  (expert-reset-kb)
  (expert-reset-rules))

(define-test the-family-has-its-rules-and-facts
  (%expert-test-fresh)
  (expert-load-family-data)
  (check (length *expert-rules*) 4)
  (check-true (pair? (expert-eval-query '(?c has-parent parent-b) '()))))

;;; --- Loading the family twice (review of 2026-11-10, finding 6) ---
;;; load-family-data is called "as often as it needs a fresh family": a second
;;; call gives the same family as the first, not a second copy of its rules.

(define-test loading-the-family-twice-defines-each-rule-once
  (%expert-test-fresh)
  (expert-load-family-data)
  (let ((rules (length *expert-rules*))
        (children (length (expert-eval-query '(?c has-parent parent-b) '()))))
    (expert-load-family-data)
    (check (length *expert-rules*) rules)
    (check (length (expert-eval-query '(?c has-parent parent-b) '())) children)))

(define-test loading-the-family-twice-keeps-each-child-once
  (%expert-test-fresh)
  (expert-load-family-data)
  (let ((children (expert-get-oav 'grandparent-a 'child)))
    (expert-load-family-data)
    (check (expert-get-oav 'grandparent-a 'child) children)))

;; review of 73b92ab..ec2b820, finding 8: a family rule already defined with :cf 1
;; is the rule with CF 1.0, and is not defined again
(define-test a-family-rule-defined-with-a-cf-of-1-is-not-defined-again
  (%expert-test-fresh)
  (expert-defrule (?child has-parent ?parent) (?parent has-child ?child) :cf 1)
  (expert-load-family-data)
  (check (length *expert-rules*) 4))

(when (main-module?) (run-tests/report))
