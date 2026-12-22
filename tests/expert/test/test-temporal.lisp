;;; Pinned source expectations; only imports/binding names/entry adapted.
;;; Unit tests for temporal facts
;;;
;;; Run with:  ./cog-lisp.sh expert/test/test-temporal.lisp

(require 'test)
(require "../../../nlp/expert/knowledge-base.lisp")
(require "../../../nlp/expert/inference-core.lisp")
(require "../../../nlp/expert/backward-chaining.lisp")

(define (%expert-test-reset-all)
  "(reset-all)
Empties the knowledge base and the rules: a fresh start for a test."
  (expert-reset-kb)
  (expert-reset-rules))

(define-test valid-at-basic
  (%expert-test-reset-all)
  (expert-assert-temporal 'a 'p 'b 10 20)
  (check-true (expert-valid-at? 'a 'p 'b 15))
  (check-false (expert-valid-at? 'a 'p 'b 5))
  (check-false (expert-valid-at? 'a 'p 'b 25))
  (check-true (expert-valid-at? 'a 'p 'b 10))
  ;; [start, end): the end is the next interval's, not this one's
  (check-true (expert-valid-at? 'a 'p 'b 19.9))
  (check-false (expert-valid-at? 'a 'p 'b 20)))

;; back-to-back hours: at the hour between them, only the later one holds
(define-test back-to-back-intervals-meet-without-overlapping
  (%expert-test-reset-all)
  (expert-assert-temporal 'x 'temp 1 3600 7200)
  (expert-assert-temporal 'x 'temp 2 7200 10800)
  (check (map (lambda (env) (expert-walk '?t env)) (expert-eval-query-at '(x temp ?t) '() 7200)) '(2))
  (check (map (lambda (env) (expert-walk '?t env)) (expert-eval-query-at '(x temp ?t) '() 7199)) '(1)))

(define-test valid-at-forever
  (%expert-test-reset-all)
  (expert-assert-temporal 'a 'p 'b 10 #f)
  (check-true (expert-valid-at? 'a 'p 'b 1000)))

(define-test query-as-of-filters
  (%expert-test-reset-all)
  (expert-assert-temporal 'a 'p 'b 10 20)
  (check (length (expert-query-as-of 15 '(a p ?x))) 1)
  (check (expert-query-as-of 5 '(a p ?x)) '())
  (check (expert-query-as-of 25 '(a p ?x)) '()))

(define-test with-time-restores
  (%expert-test-reset-all)
  (expert-assert-temporal 'a 'p 'b 10 20)
  (let ((before (*expert-current-time*)))
    (expert-with-time 15 (lambda () (check (length (expert-eval-query '(a p ?x) '())) 1)))
    (check (*expert-current-time*) before)))

;; with-time gives the old time back when its thunk raises an error
;; (cog-lisp specs/23-lisp-expert-review.md R-10 item 2, R-11).
(define-test with-time-restores-after-an-error
  (%expert-test-reset-all)
  (check (guard (e (#t (*expert-current-time*)))
           (expert-with-time 15 (lambda () (error "boom"))))
         #f)
  (check (*expert-current-time*) #f)
  (check (expert-with-time 15 (lambda () (*expert-current-time*))) 15))

(define-test valid-goal
  (%expert-test-reset-all)
  (expert-assert-temporal 'a 'p 'b 10 20)
  (check (length (expert-eval-query '(valid? a p b 15) '())) 1)
  (check (expert-eval-query '(valid? a p b 5) '()) '()))

(define-test at-goal
  (%expert-test-reset-all)
  (expert-assert-temporal 'a 'p 'b 10 20)
  (check (length (expert-eval-query '(at 15 (a p ?x)) '())) 1)
  (check (expert-eval-query '(at 5 (a p ?x)) '()) '()))

(when (main-module?) (run-tests/report))
