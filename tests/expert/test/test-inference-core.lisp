;;; Pinned source expectations; only imports/binding names/entry adapted.
;;; Unit tests for expert/inference-core.lisp (specs/00-libraries-and-tests.md R-7):
;;; rule validation, the rule base and its hook, unification, environments and
;;; conflict resolution. backward-chaining's suite tests the rules in use.
;;;
;;; Run with:  cog-lisp.sh expert/test/test-inference-core.lisp

(require 'test)
(require "../../../nlp/expert/knowledge-base.lisp")
(require "../../../nlp/expert/inference-core.lisp")

(define (%expert-test-valid? head . body)
  "(valid? head goal ...)
Validates a rule with this head and body, CF 1.0 and salience 0; an error if it is not valid."
  (expert-validate-rule! head body 1.0 0))

;;; --- rule validation, goal by goal -------------------------------------------

(define-test a-goal-must-be-a-nonempty-list
  (check-error (%expert-test-valid? '(?x p y) 'not-a-list) "rule goal must be a nonempty list")
  (check-error (%expert-test-valid? '(?x p y) '()) "rule goal must be a nonempty list")
  (check-error (%expert-test-valid? '(?x p y) '(a . b)) "rule goal must be a nonempty list"))

(define-test not-and-missing-goals
  (check-true (%expert-test-valid? '(?x p y) '(?x q ?z) '(not (?x r ?z))))
  (check-error (%expert-test-valid? '(?x p y) '(?x q y) '(not (?x r y) (z r y))) "not goal requires exactly one subgoal")
  (check-error (%expert-test-valid? '(?x p y) '(?x q y) '(not (?w r y))) "negated goal uses an unbound variable")
  (check-true (%expert-test-valid? '(?x p y) '(?x q y) '(missing ?x r y)))
  (check-error (%expert-test-valid? '(?x p y) '(?x q y) '(missing ?x r)) "missing goal requires three terms")
  (check-error (%expert-test-valid? '(?x p y) '(?x q y) '(missing ?w r y)) "negated goal uses an unbound variable"))

(define-test or-goals-bind-what-every-branch-binds
  (check-true (%expert-test-valid? '(?x p ?y) '(or (?x q ?y) (?x r ?y))))
  (check-error (%expert-test-valid? '(?x p ?y) '(or (?x q ?y) (?x r z))) "rule head contains an unbound variable")
  (check-error (%expert-test-valid? '(?x p y) '(or)) "or goal cannot be empty")
  (check-error (%expert-test-valid? '(?x p y) '(and)) "and goal cannot be empty"))

(define-test inherits-and-at-goals
  (check-true (%expert-test-valid? '(?x p y) '(?x q y) '(inherits? ?x animal)))
  (check-error (%expert-test-valid? '(?x p y) '(?x q y) '(inherits? ?x)) "inherits? goal requires two terms")
  (check-error (%expert-test-valid? '(?x p y) '(?x q y) '(inherits? ?w animal)) "inherits? uses an unbound variable")
  (check-true (%expert-test-valid? '(?x p y) '(?t now y) '(at ?t (?x q y))))
  (check-error (%expert-test-valid? '(?x p y) '(at 5)) "at goal requires a time and a subgoal")
  (check-error (%expert-test-valid? '(?x p y) '(at ?t (?x q y))) "at goal uses an unbound time variable"))

(define-test count-goals
  (check-true (%expert-test-valid? '(?x p ?n) '(?x q y) '(count ?n (?x r ?z))))
  (check-error (%expert-test-valid? '(?x p ?n) '(count ?n)) "count goal requires a result variable and a subgoal")
  (check-error (%expert-test-valid? '(?x p y) '(?x q y) '(count 5 (?x r ?z))) "count result must be a variable")
  ;; a result already bound is checked, not bound again
  (check-true (%expert-test-valid? '(?x p ?n) '(?x q ?n) '(count ?n (?x r ?z)))))

(define-test sum-goals
  (check-true (%expert-test-valid? '(?x p ?s) '(?x q y) '(sum ?s ?v (?x r ?v))))
  (check-error (%expert-test-valid? '(?x p ?s) '(sum ?s ?v)) "sum goal requires a result variable, value variable, and subgoal")
  (check-error (%expert-test-valid? '(?x p y) '(?x q y) '(sum 5 ?v (?x r ?v))) "sum result and value must be variables")
  (check-error (%expert-test-valid? '(?x p y) '(?x q y) '(sum ?s 5 (?x r ?v))) "sum result and value must be variables")
  (check-error (%expert-test-valid? '(?x p ?s) '(?x q y) '(sum ?s ?v (?x r ?w))) "sum value variable must be bound by its subquery")
  (check-true (%expert-test-valid? '(?x p ?s) '(?x q ?s) '(sum ?s ?v (?x r ?v)))))

(define-test other-goals
  (check-true (%expert-test-valid? '(?x p y) '(?x q y) '(equal ?x ?x) '(not-equal ?x y)))
  (check-error (%expert-test-valid? '(?x p y) '(?x q y) '(equal ?x)) "rule goal has wrong arity")
  (check-error (%expert-test-valid? '(?x p y) '(?x q y) '(equal ?x ?w)) "rule test uses an unbound variable")
  (check-true (%expert-test-valid? '(?x p ?v) '(valid? ?x q ?v 100)))
  (check-error (%expert-test-valid? '(?x p y) '(valid? ?x q)) "valid? goal requires four terms")
  (check-error (%expert-test-valid? '(?x p y) '(a b c d e f)) "unknown rule goal or wrong SPO arity"))

(define-test the-rule-itself
  (check-error (expert-validate-rule! 'a-head '() 1.0 0) "rule head must be an SPO triple")
  (check-error (expert-validate-rule! '(a b) '() 1.0 0) "rule head must be an SPO triple")
  (check-error (expert-validate-rule! '(a b c) 'body 1.0 0) "rule :cf must be a finite real number in [-1, 1]")
  (check-error (expert-validate-rule! '(a b c) '() "high" 0) "rule :cf must be a finite real number in [-1, 1]")
  (check-error (expert-validate-rule! '(a b c) '() -2 0) "rule :cf must be a finite real number in [-1, 1]")
  (check-error (expert-validate-rule! '(a b c) '() 2 0) "rule :cf must be a finite real number in [-1, 1]")
  (check-error (expert-validate-rule! '(a b c) '() 1.0 0.5) "rule :salience must be an integer")
  (check-true (expert-validate-rule! '(a b c) '() -1 -3)))

;;; --- the rule base -------------------------------------------------------------

(define-test defrule-with-each-option
  (expert-reset-rules)
  (expert-defrule (?x p y) (?x q y))
  (expert-defrule (?x p y) (?x r y) :cf 0.5)
  (expert-defrule (?x p y) (?x s y) :salience 3)
  (expert-defrule (?x p y) (?x t y) :cf 0.4 :salience 2)
  (expert-defrule (?x p y) (?x u y) :salience 1 :cf 0.3)
  (check (map (lambda (r) (cddr r)) *expert-rules*) '((1.0 0) (0.5 0) (1.0 3) (0.4 2) (0.3 1))))

(define-test the-rules-changed-hook
  (let ((calls 0))
    (expert-on-rules-changed (lambda () (set! calls (+ calls 1))))
    (expert-reset-rules)
    (expert-defrule (?x p y) (?x q y))
    (expert-set-rules! (list (car *expert-rules*)))
    (check calls 3)
    (check (length *expert-rules*) 1)
    (expert-reset-rules)
    (check *expert-rules* '())))

;;; --- unification and environments ---------------------------------------------

(define-test unify-and-the-occur-check
  (check (expert-unify '?x 'a '()) '((?x . a)))
  (check (expert-unify 'a '?x '()) '((?x . a)))
  (check (expert-unify '(a ?y) '(a b) '()) '((?y . b)))
  (check (expert-unify 'a 'b '()) #f)
  (check (expert-unify '(a b) '(a b c) '()) #f)
  ;; ?x cannot be bound to a term holding ?x, from either side
  (check (expert-unify '?x '(f ?x) '()) #f)
  (check (expert-unify '(f ?x) '?x '()) #f)
  (check (expert-walk '?x '((?x . ?y) (?y . 5))) 5)
  (check (expert-walk 'a '()) 'a))

(define-test environments
  (check (expert-env-cf '()) 1.0)
  (check (expert-env-cf '((*cf* . 0.4))) 0.4)
  (check (expert-env-supports '()) '())
  (let ((env (expert-with-supports '((?x . 1)) '((a p b) (c q d) (a p b)))))
    (check (expert-env-supports env) '((c q d) (a p b)))
    (check (expert-public-env env) '((?x . 1))))
  (check-true (expert-variable? '?x))
  (check-false (expert-variable? 'x))
  (check-false (expert-variable? "?x"))
  (check (expert-extract-query-variable '(a ?b ?c)) '?b)
  (check (expert-query-variables '(?a (?b ?a) . ?c)) '(?a ?b ?c)))

(define-test fresh-variables-and-rules
  (check-true (expert-variable? (expert-fresh-var)))
  (check-true (string-prefix? "?x" (symbol->string (expert-fresh-var "?x"))))
  (let ((fr (expert-freshen-rule '((?x p ?y) ((?x q ?y)) 0.5 2))))
    (check (cddr fr) '(0.5 2))
    (check-false (eq? (car (car fr)) '?x))
    (check (car (car fr)) (car (car (cadr fr)))))          ; renamed consistently
  ;; a rule given without its cf and salience
  (check (cddr (expert-freshen-rule '((?x p ?y) ((?x q ?y))))) '(1.0 0))
  (check (expert-rule-salience '((a b c) () 1.0)) 0)
  (check (expert-rule-salience '((a b c) () 1.0 7)) 7))

(define-test solutions-and-their-dedup
  (check (expert-unique-solutions '(((?x . 1)) ((?x . 1)) ((?x . 2)))) '(((?x . 1)) ((?x . 2))))
  ;; different lengths, and a variable one of them lacks, are different solutions
  (check (length (expert-unique-solutions '(((?x . 1)) ((?x . 1) (?y . 2))))) 2)
  (check (length (expert-unique-solutions '(((?x . 1)) ((?y . 1))))) 2)
  (check (expert-unique-by-vars '(?x) '(((?x . 1) (?y . 2)) ((?x . 1) (?y . 3)))) '(((?x . 1) (?y . 2))))
  (check (expert-unique-by-vars '() '(((?x . 1)) ((?x . 1)))) '(((?x . 1)))))

;;; --- conflict resolution ---------------------------------------------------------

;; an activation: (what salience specificity recency rule-index match-index)
(define-test activations-are-ordered-by-each-key-in-turn
  (define (order . acts) (map car (expert-sort-activations acts)))
  (check (order '(a 1 0 0 0 0) '(b 2 0 0 0 0)) '(b a))           ; salience, higher first
  (check (order '(a 1 2 0 0 0) '(b 1 3 0 0 0)) '(b a))           ; specificity
  (check (order '(a 1 2 5 0 0) '(b 1 2 6 0 0)) '(b a))           ; recency
  (check (order '(a 1 2 5 1 0) '(b 1 2 5 0 0)) '(b a))           ; rule index, lower first
  (check (order '(a 1 2 5 0 1) '(b 1 2 5 0 0)) '(b a))           ; match index
  (check (order '(a 2 0 0 0 0) '(b 1 0 0 0 0)) '(a b))
  (check (order '(a 1 3 0 0 0) '(b 1 2 0 0 0)) '(a b))
  (check (order '(a 1 2 6 0 0) '(b 1 2 5 0 0)) '(a b))
  (check (order '(a 1 2 5 0 0) '(b 1 2 5 1 0)) '(a b)))

(define-test support-recency-is-the-newest-support
  (expert-reset-kb)
  (expert-assert-spo 'a 'p 'b)
  (expert-assert-spo 'c 'q 'd)
  (check (expert-support-recency (expert-with-supports '() '((a p b) (c q d)))) 2)
  (check (expert-support-recency '()) 0))

;;; --- Listeners see the rules as changed (review of 2026-11-10, finding 9) ---
;;; Last in the suite: the listener stays registered.

(define-test rules-listeners-see-the-new-rules
  (expert-reset-rules)
  (let ((seen '()))
    (expert-on-rules-changed (lambda () (set! seen (cons (length *expert-rules*) seen))))
    (expert-defrule (?x p y) (?x q y))
    (expert-set-rules! '())
    (check (reverse seen) '(1 0))))

;;; --- comparisons in rules (specs/02-comparisons.md AC-2) -------------------

(define-test a-comparison-in-a-rule-is-checked-as-equal-is
  (check-true (%expert-test-valid? '(?x cold yes) '(?x temp ?t) '(< ?t 0)))
  (check-true (%expert-test-valid? '(?x warm yes) '(?x temp ?t) '(>= ?t 20) '(<= ?t 40) '(> ?t 19)))
  (check-error (%expert-test-valid? '(?x cold yes) '(?x temp ?t) '(< ?t)) "rule goal has wrong arity")
  ;; ?t is bound only after the comparison
  (check-error (%expert-test-valid? '(?x cold yes) '(< ?t 0) '(?x temp ?t)) "rule test uses an unbound variable"))

(define-test comparison-goals-and-what-holds
  (check-true (expert-comparison-goal? '(< 1 2)))
  (check-true (expert-comparison-goal? '(>= ?a 2)))
  (check-false (expert-comparison-goal? '(a < b)))
  (check-false (expert-comparison-goal? 'x))
  (check-true (expert-comparison-holds? '(<= ?a 2) '((?a . 2))))
  (check-false (expert-comparison-holds? '(> ?a 2) '((?a . 2))))
  (check-false (expert-comparison-holds? '(< ?a 2) '()))
  (check-false (expert-comparison-holds? '(< 1 warm) '())))

;;; --- review of 73b92ab..ec2b820 (2026-11-10, second round) ---

(define-test builtin-goals
  (for-each (lambda (g) (check (list g (expert-builtin-goal? g)) (list g #t)))
            '((and) (or) (not x) (missing a b c) (equal 1 1) (not-equal 1 2) (< 1 2) (<= 1 2) (> 2 1) (>= 2 1)
              (inherits? a b) (valid? a b c 1) (at 1 (a b c)) (count ?n (a b ?c)) (sum ?t ?v (a b ?v))))
  (check (expert-builtin-goal? '(a b c)) #f)
  (check (expert-builtin-goal? 'and) #f))

;; finding 5: a renamed variable keeps its name, whatever it ends in
(define-test renamed-variables-and-their-origins
  (let ((a (expert-rename-var '?x1)) (b (expert-rename-var '?x2)))
    (check-true (expert-variable? a))
    (check-false (eq? a (expert-rename-var '?x1)))
    (check (expert-variable-origin a) '?x1)
    (check (expert-variable-origin b) '?x2))
  (check (expert-variable-origin '?plain) '?plain)
  (check (expert-variable-origin (expert-rename-var (expert-rename-var '?y))) '?y)          ; renamed again
  (let ((fr (expert-freshen-rule '((?p1 knows ?p2) ((?p1 met ?p2))))))
    (check (map expert-variable-origin (car fr)) '(?p1 knows ?p2))))

;; finding 8: a rule is defined once, however its CF was written
(define-test a-rule-is-defined-once
  (expert-reset-rules)
  (check (expert-define-rule-once! '(?x p ?y) '((?x q ?y))) #t)
  (check (expert-define-rule-once! '(?x p ?y) '((?x q ?y))) #f)
  (check (expert-define-rule-once! '(?x p ?y) '((?x q ?y)) 1 0) #f)          ; CF 1 is CF 1.0
  (check (expert-define-rule-once! '(?x p ?y) '((?x q ?y)) 0.5) #t)          ; another CF
  (check (expert-define-rule-once! '(?x p ?y) '((?x q ?y)) 0.5 3) #t)        ; another salience
  (check (expert-define-rule-once! '(?x p ?y) '((?x r ?y))) #t)              ; another body
  (check (length *expert-rules*) 4)
  (check (list-ref (list-ref *expert-rules* 2) 3) 3)
  ;; a rule the rule base holds without its CF and salience has defrule's
  (expert-set-rules! (list (list '(a b c) '((d e f)))))
  (check (expert-rule-defined? '(a b c) '((d e f)) 1.0 0) #t)
  (check (expert-rule-defined? '(a b c) '((d e f)) 0.5 0) #f)
  (expert-reset-rules))

(when (main-module?) (run-tests/report))
