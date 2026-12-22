;;; Pinned source expectations; only imports/binding names/entry adapted.
;;; Unit tests for expert/backward-chaining.lisp
;;;
;;; Run with:  ./cog-lisp.sh expert/test/test-backward-chaining.lisp

(require 'test)

(require "../../../nlp/expert/knowledge-base.lisp")
(require "../../../nlp/expert/inference-core.lisp")
(require "../../../nlp/expert/backward-chaining.lisp")
;; Explanation report dependency deferred to Phase 4.
(require "../../../nlp/expert/data.lisp")
(expert-load-family-data)

(define (%expert-test-reset-all)
  "(reset-all)
Empties the knowledge base and the rules: a fresh start for a test."
  (expert-reset-kb)
  (expert-reset-rules))

;;; --- variable? ---------------------------------------------------------

(define-test variable?-true
  (check-true (expert-variable? '?x))
  (check-true (expert-variable? (gensym "?v"))))

(define-test variable?-false
  (check-false (expert-variable? 'x))
  (check-false (expert-variable? 42))
  (check-false (expert-variable? "x")))

;;; --- walk --------------------------------------------------------------

(define-test walk-unbound
  (check (expert-walk '?x '()) '?x))

(define-test walk-bound
  (check (expert-walk '?x '((?x . 5))) 5))

(define-test walk-chain
  (check (expert-walk '?x '((?x . ?y) (?y . 7))) 7))

;;; --- extend-env --------------------------------------------------------

(define-test extend-env
  (check (expert-extend-env '?x 5 '()) '((?x . 5)))
  (check (expert-walk '?x (expert-extend-env '?x 5 '())) 5))

;;; --- unify -------------------------------------------------------------

(define-test unify-equal
  (check (expert-unify 'a 'a '()) '()))

(define-test unify-bind-var
  (check (expert-walk '?x (expert-unify '?x 5 '())) 5))

(define-test unify-bind-other
  (check (expert-walk '?x (expert-unify 5 '?x '())) 5))

(define-test unify-structural
  (let ((env (expert-unify '(?x ?y) '(1 2) '())))
    (check (expert-walk '?x env) 1)
    (check (expert-walk '?y env) 2)))

(define-test unify-failure
  (check (expert-unify 'a 'b '()) #f)
  (check (expert-unify '(?x) '(1 2) '()) #f))

(define-test unify-occurs-check-rejects
  ;; Occur check: binding ?x to a term containing ?x must fail.
  (check (expert-unify '?x (list '?x) '()) #f)
  (check (expert-unify '?x (cons 1 (list '?x)) '()) #f))

(define-test unify-occurs-check-allows
  (check (expert-walk '?x (expert-unify '?x (cons 1 '()) '())) (cons 1 '())))

;;; --- fresh-var / freshen-rule -----------------------------------------

(define-test fresh-var-is-variable
  (check-true (expert-variable? (expert-fresh-var))))

(define-test fresh-var-distinct
  (check (eq? (expert-fresh-var) (expert-fresh-var)) #f))

(define-test freshen-rule-consistent
  (let* ((rule '((?x has-child ?y) ((?x has-age ?a))))
         (fr (expert-freshen-rule rule)))
    (check (expert-variable? (car (car fr))) #t)
    ;; same original var -> same fresh var in head and body
    (check (eq? (car (car fr)) (car (car (car (cdr fr))))) #t)))

(define-test freshen-rule-distinct-calls
  (let* ((rule '((?x has-child ?y) ()))
         (a (expert-freshen-rule rule))
         (b (expert-freshen-rule rule)))
    (check (eq? (car (car a)) (car (car b))) #f)))

;;; --- eval-query --------------------------------------------------------

(define-test eval-query-base-fact
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'has-child 'b)
  (check (length (expert-eval-query '(?c has-child ?x) '())) 1))

(define-test eval-query-wildcard
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'has-child 'b)
  (expert-assert-spo 'd 'has-child 'b)
  (check (length (expert-eval-query '(?c has-child b) '())) 2))

(define-test eval-query-not-equal
  (%expert-test-reset-all)
  (check (length (expert-eval-query '(not-equal 'a 'b) '())) 1)
  (check (expert-eval-query '(not-equal 'a 'a) '()) '()))

(define-test eval-query-rule
  (%expert-test-reset-all)
  (expert-assert-spo 'p 'has-child 'c)
  (expert-defrule (?c has-parent ?p) (?p has-child ?c))
  (check (length (expert-eval-query '(?c has-parent ?p) '())) 1))

;;; --- eval-goals --------------------------------------------------------

(define-test eval-goals-empty
  (check (expert-eval-goals '() '()) (list '())))

(define-test eval-goals-conjunction
  (%expert-test-reset-all)
  (expert-assert-spo 'p 'has-child 'c)
  (expert-assert-spo 'c 'has-gender 'female)
  (expert-defrule (?c has-parent ?p) (?p has-child ?c))
  (let ((sols (expert-eval-goals '((?c has-parent ?p) (?c has-gender female)) '())))
    (check (length sols) 1)))

(define-test eval-goals-backtracking-failure
  (%expert-test-reset-all)
  (expert-assert-spo 'p 'has-child 'c)
  (expert-assert-spo 'c 'has-gender 'female)
  (expert-defrule (?c has-parent ?p) (?p has-child ?c))
  (let ((sols (expert-eval-goals '((?c has-parent ?p) (?c has-gender male)) '())))
    (check sols '())))

;;; --- extract-query-variable -------------------------------------------

(define-test extract-query-variable-found
  (check (expert-extract-query-variable '(?p has-child 'b)) '?p))

(define-test extract-query-variable-none
  (check (expert-extract-query-variable '(a has-child 'b)) #f))

;;; --- unique-results ----------------------------------------------------

(define-test unique-solutions-exact-dedup
  (let* ((envs (list '((?x . a) (?y . 1))
                     '((?x . a) (?y . 1))
                     '((?x . a) (?y . 2)))))
    (check (length (expert-unique-solutions envs)) 2)))

(define-test unique-solutions-order-independent
  (let* ((envs (list '((?y . 1) (?x . a))
                     '((?x . a) (?y . 1)))))
    (check (length (expert-unique-solutions envs)) 1)))

(define-test unique-by-vars-single
  (let* ((envs (list '((?x . a)) '((?x . a)) '((?x . b)))))
    (check (length (expert-unique-by-vars '(?x) envs)) 2)))

(define-test unique-by-vars-multi
  (let* ((envs (list '((?x . a) (?y . 1))
                     '((?x . a) (?y . 2))
                     '((?x . a) (?y . 1)))))
    (check (length (expert-unique-by-vars '(?x ?y) envs)) 2)))

(define-test unique-by-vars-empty-exact
  (let* ((envs (list '((?x . a) (?y . 1))
                     '((?y . 1) (?x . a))
                     '((?x . a) (?y . 2)))))
    (check (length (expert-unique-by-vars '() envs)) 2)))

(define-test query-variables
  (check (expert-query-variables '(?p has-child ?c)) '(?p ?c))
  (check (expert-query-variables '(?p has-child ?p)) '(?p))
  (check (expert-query-variables '(a has-child b)) '()))

;;; --- defrule -----------------------------------------------------------

(define-test defrule-appends
  (%expert-test-reset-all)
  (expert-defrule (?a p ?b) (?a q ?b))
  (check (length *expert-rules*) 1)
  (check (car (car *expert-rules*)) '(?a p ?b)))

(define-test defrule-options-and-freshen-metadata
  (%expert-test-reset-all)
  (expert-defrule (?x result a) (?x source a) :cf 0.7 :salience 12)
  (let ((rule (car *expert-rules*)))
    (check (list-ref rule 2) 0.7)
    (check (list-ref rule 3) 12)
    (check (list-ref (expert-freshen-rule rule) 2) 0.7)
    (check (list-ref (expert-freshen-rule rule) 3) 12)))

(define-test defrule-options-reverse-order
  (%expert-test-reset-all)
  (expert-defrule (?x result a) (?x source a) :salience 8 :cf 0.6)
  (check (list-ref (car *expert-rules*) 2) 0.6)
  (check (list-ref (car *expert-rules*) 3) 8))

(define-test defrule-rejects-invalid-head-without-registering
  (%expert-test-reset-all)
  (check-error (expert-defrule (?x result) (?x source yes)) "SPO triple")
  (check (length *expert-rules*) 0))

(define-test defrule-rejects-unknown-goal-and-wrong-arity
  (%expert-test-reset-all)
  (check-error (expert-defrule (a result yes) (mystery a)) "unknown rule goal")
  (check-error (expert-defrule (a result yes) (equal a)) "wrong arity")
  (check (length *expert-rules*) 0))

(define-test defrule-rejects-empty-connectives
  (%expert-test-reset-all)
  (check-error (expert-defrule (a result yes) (and)) "cannot be empty")
  (check-error (expert-defrule (a result yes) (or)) "cannot be empty")
  (check (length *expert-rules*) 0))

(define-test defrule-requires-left-to-right-head-bindings
  (%expert-test-reset-all)
  (check-error (expert-defrule (?x result yes) (equal a a)) "unbound variable")
  (check-error (expert-defrule (?x result yes) (not (?x source yes))) "unbound variable")
  (check-error (expert-defrule (?x result yes) (equal ?x yes)) "unbound variable")
  (check (length *expert-rules*) 0))

(define-test defrule-or-binds-only-vars-from-every-branch
  (%expert-test-reset-all)
  (check-error (expert-defrule (?x result yes) (or (?x source yes) (a source yes)))
               "unbound variable")
  (expert-defrule (?x result yes) (or (?x source yes) (?x other yes)))
  (check (length *expert-rules*) 1))

(define-test defrule-validates-cf-and-salience
  (%expert-test-reset-all)
  (check-error (expert-defrule (a result yes) (a source yes) :cf 1.1) "[-1, 1]")
  (check-error (expert-defrule (a result yes) (a source yes) :salience 1.5) "integer")
  (check (length *expert-rules*) 0))

(define-test defrule-validates-nested-builtin-arities
  (%expert-test-reset-all)
  (check-error (expert-defrule (a result yes) (and (a source yes) (at 1 (valid? a source yes))))
               "four terms")
  (check (length *expert-rules*) 0))

(define-test backward-rule-order-uses-salience
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'source 'low)
  (expert-assert-spo 'b 'source 'high)
  (expert-defrule (?x result low) (?x source low) :salience 1)
  (expert-defrule (?x result high) (?x source high) :salience 10)
  (let ((results (expert-eval-query '(?x result ?v) '())))
    (check (expert-walk '?x (car results)) 'b)
    (check (length results) 2)))

(define-test backward-rule-order-preserves-declaration-order-on-tie
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'source 'yes)
  (expert-defrule (?x result first) (?x source yes))
  (expert-defrule (?x result second) (?x source yes))
  (let ((results (expert-eval-query '(a result ?v) '())))
    (check (expert-walk '?v (car results)) 'first)
    (check (length results) 2)))

;; Three original report checks retained in deferred-explanation.lisp. out "?c"))))

;;; --- boolean / negation goals -----------------------------------------

(define-test goal-equal
  (%expert-test-reset-all)
  (check (length (expert-eval-query '(equal 'a 'a) '())) 1)
  (check (expert-eval-query '(equal 'a 'b) '()) '()))

(define-test goal-not
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'has-child 'b)
  (check (length (expert-eval-query '(not (missing a has-child b)) '())) 1)
  (check (length (expert-eval-query '(not (missing z has-child b)) '())) 0))

(define-test goal-not-no-leak
  (%expert-test-reset-all)
  (let ((envs (expert-eval-query '(not (z has-child ?z2)) '())))
    ;; ?z2 must remain unbound on success
    (check (length envs) 1)
    (check (expert-walk '?z2 (car envs)) '?z2)))

(define-test goal-missing
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'has-child 'b)
  (check (length (expert-eval-query '(missing z has-child b) '())) 1)
  (check (expert-eval-query '(missing a has-child b) '()) '()))

(define-test goal-and
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'has-child 'b)
  (expert-assert-spo 'b 'has-gender 'female)
  (check (length (expert-eval-query '(and (a has-child ?c) (?c has-gender female)) '())) 1)
  (check (expert-eval-query '(and (a has-child ?c) (?c has-gender male)) '()) '()))

(define-test goal-or
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'has-child 'b)
  (expert-assert-spo 'a 'has-child 'c)
  (check (length (expert-eval-query '(or (a has-child b) (a has-child z)) '())) 1)
  (check (length (expert-eval-query '(or (a has-child z) (a has-child b)) '())) 1))

(define-test goal-not-equal-reimplemented
  (%expert-test-reset-all)
  (check (length (expert-eval-query '(not-equal 'a 'b) '())) 1)
  (check (expert-eval-query '(not-equal 'a 'a) '()) '()))

(define-test goal-count-is-local-and-correlated
  (%expert-test-reset-all)
  (expert-assert-spo 'p1 'parent 'yes)
  (expert-assert-spo 'p2 'parent 'yes)
  (expert-assert-spo 'p1 'child 'c1)
  (expert-assert-spo 'p1 'child 'c2)
  (expert-assert-spo 'p2 'child 'c3)
  (let* ((solutions (expert-eval-goals '((?parent parent yes)
                                  (count ?count (?parent child ?child))) '()))
         (counts (map (lambda (env) (list (expert-walk '?parent env) (expert-walk '?count env))) solutions)))
    (check-true (member '(p1 2) counts))
    (check-true (member '(p2 1) counts))
    (check (expert-walk '?child (car solutions)) '?child)))

(define-test goal-count-distinct-derivations-and-empty
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'source 'yes)
  (expert-defrule (a tag yes) (a source yes))
  (expert-defrule (a tag yes) (a source yes))
  (let ((result (car (expert-eval-query '(count ?n (a tag ?tag)) '()))))
    (check (expert-walk '?n result) 1)
    (check (expert-walk '?tag result) '?tag))
  (let ((empty (car (expert-eval-query '(count ?n (a absent ?value)) '()))))
    (check (expert-walk '?n empty) 0)
    (check (expert-env-cf empty) 1.0)))

(define-test goal-sum-distinct-values-and-errors
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'source 'yes)
  (expert-defrule (a score 2) (a source yes))
  (expert-defrule (a score 2) (a source yes))
  (expert-assert-spo 'a 'score 3)
  (let ((result (car (expert-eval-query '(sum ?total ?value (a score ?value)) '()))))
    (check (expert-walk '?total result) 5)
    (check (expert-walk '?value result) '?value))
  (let ((empty (car (expert-eval-query '(sum ?total ?value (a missing ?value)) '()))))
    (check (expert-walk '?total empty) 0))
  (expert-assert-spo 'a 'score 'not-a-number)
  (check-error (expert-eval-query '(sum ?total ?value (a score ?value)) '())
               "not numeric"))

(define-test aggregate-confidence-is-minimum-match-confidence
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'score 1 0.8)
  (expert-assert-spo 'a 'score 2 0.6)
  (let ((count-result (car (expert-eval-query '(count ?n (a score ?value)) '())))
        (sum-result (car (expert-eval-query '(sum ?total ?value (a score ?value)) '()))))
    (check (expert-walk '?n count-result) 2)
    (check (expert-env-cf count-result) 0.6)
    (check (expert-walk '?total sum-result) 3)
    (check (expert-env-cf sum-result) 0.6)))

(define-test nested-aggregates-compose-and-localize
  (%expert-test-reset-all)
  (expert-assert-spo 't1 'team 'yes)
  (expert-assert-spo 't2 'team 'yes)
  (expert-assert-spo 'a 'in-team 't1)
  (expert-assert-spo 'b 'in-team 't1)
  (expert-assert-spo 'c 'in-team 't2)
  (let ((result (car (expert-eval-query
                      '(sum ?total ?members
                         (and (?team team yes)
                              (count ?members (?person in-team ?team))))
                      '()))))
    (check (expert-walk '?total result) 3)
    (check (expert-walk '?members result) '?members))
  (expert-assert-spo 'a 'score 2)
  (expert-assert-spo 'a 'score 3)
  (let ((result (car (expert-eval-query
                      '(count ?n (sum ?total ?score (a score ?score)))
                      '()))))
    (check (expert-walk '?n result) 1)))

;;; --- memoization -------------------------------------------------------

(define-test memo-reset
  (expert-reset-memo)
  (check (hash-table-count %expert-backward-state-memo-table) 0))

(define-test memo-caches-result
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'has-child 'b)
  (expert-reset-memo)
  (let ((r1 (expert-eval-query '(a has-child ?c) '()))
        (r2 (expert-eval-query '(a has-child ?c) '())))
    (check r1 r2)
    (check-true (> (hash-table-count %expert-backward-state-memo-table) 0))))

(define-test reset-kb-clears-memo
  (expert-reset-memo)
  (expert-reset-kb)
  (check (hash-table-count %expert-backward-state-memo-table) 0))

;;; --- specs/00-libraries-and-tests.md R-9 -------------------------------------

(define-test tracing-switches-and-depth-entry-points
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'p 'b)
  (expert-trace-on)
  (check-true (string-search (with-output-to-string (lambda () (expert-eval-query '(a p b) '()))) "[trace] (a p b)"))
  (expert-trace-off)
  (check (with-output-to-string (lambda () (expert-eval-query '(a p b) '()))) "")
  ;; with-tracing gives the switch back as it was
  (expert-with-tracing (expert-eval-query '(a p b) '()))
  (check (with-output-to-string (lambda () (expert-eval-query '(a p b) '()))) "")
  (check (length (expert-eval-goals-depth '((a p ?x) (equal ?x b)) '() 0)) 1))

(define-test inheritance-through-a-class-cycle
  (%expert-test-reset-all)
  (expert-add-subclass 'cat 'pet)
  (expert-add-subclass 'pet 'cat)
  (expert-add-subclass 'pet 'animal)
  (expert-assert-spo 'tom 'has-class 'cat)
  (let ((r (expert-eval-query '(inherits? tom animal) '())))
    (check (length r) 1)))

(define-test inherited-attributes-need-confidence-and-time
  (%expert-test-reset-all)
  (expert-add-subclass 'dog 'animal)
  (expert-assert-spo 'fido 'has-class 'dog)
  (expert-assert-spo 'animal 'legs 4 0.1)                       ; below the threshold
  (check (expert-eval-query '(fido legs ?n) '()) '())
  (expert-assert-temporal 'animal 'sleeps 'long 100 200)
  (check (length (expert-query-as-of 150 '(fido sleeps ?how))) 1)
  (check (expert-query-as-of 300 '(fido sleeps ?how)) '()))

(define-test the-fact-view-and-the-negation-snapshot
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'p 'b)
  (set! *expert-inference-fact-view* (list (cons '(c q d) 0.9)))
  (check-true (expert-query-fact-present? '(c q d)))
  (check-false (expert-query-fact-present? '(a p b)))
  (check (expert-query-fact-cf '(c q d)) 0.9)
  (set! *expert-inference-fact-view* #f)
  ;; a snapshot that holds (a p b) as false: (not (a p b)) holds, as sure as that
  (set! *expert-negative-snapshot* (list (cons '(a p b) -0.8)))
  (let ((r (expert-eval-query '(not (a p b)) '())))
    (check (length r) 1)
    (check (expert-env-cf (car r)) 0.8))
  (set! *expert-negative-snapshot* #f)
  (expert-reset-memo))

(define-test negation-of-an-uncertain-fact-fails
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'p 'b 0.1)                               ; inside (-0.2, 0.2)
  (check (expert-eval-query '(not (a p b)) '()) '())
  (check (expert-eval-query '(missing a p b) '()) '()))

(define-test aggregates-at-their-edges
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'p 'b)
  (expert-assert-spo 'a 'p 'c)
  ;; a ground subgoal counts its first solution only
  (check (expert-walk '?n (car (expert-eval-query '(count ?n (a p b)) '()))) 1)
  ;; a result already bound to something else: no solution
  (check (expert-eval-query '(and (a p ?n) (count ?n (a p ?x))) '()) '())
  (check-error (expert-eval-query '(count 5 (a p ?x)) '()) "aggregate result must be a variable")
  (check-error (expert-eval-query '(sum ?s ?v (a p ?x)) '()) "sum value variable must occur in its subquery")
  (check-error (expert-eval-query '(count ?n) '()) "count goal requires a result variable and a subgoal")
  (check-error (expert-eval-query '(sum ?s (a p ?x)) '()) "sum goal requires a result variable, value variable, and subgoal"))

(define-test odd-goals
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'p 'b)
  (check-error (expert-eval-query '(not) '()) "not: missing goal")
  (check (expert-eval-query '(or) '()) '())
  (check (expert-eval-query 'not-a-goal '()) '())
  (check (expert-eval-goals 'not-goals '()) '())
  ;; a variable time is "any time"
  (check (length (expert-eval-query '(valid? a p b ?t) '())) 1)
  (check (length (expert-eval-query '(at ?t (a p b)) '())) 1))

(define-test the-depth-limit
  (%expert-test-reset-all)
  (expert-defrule (?x r1 ?y) (?x r2 ?y))
  (expert-defrule (?x r2 ?y) (?x r3 ?y))
  (expert-assert-spo 'a 'r3 'b)
  (set! %expert-backward-state-max-depth 1)
  (check (expert-eval-query '(a r1 b) '()) '())                  ; and a warning on stderr
  (check (expert-eval-goals-depth '((a r3 b)) '() 5) '())
  (set! %expert-backward-state-max-depth 50)
  (expert-reset-memo)                                            ; the memo holds the limited answer
  (check (length (expert-eval-query '(a r1 b) '())) 1))

;;; --- No answer from a fact that is gone (review of 2026-11-10) ---
;;; The memo keeps a query's answers until the facts change; these change them
;;; without telling it.

;; finding 1
(define-test reset-working-memory-forgets-memoized-answers
  (%expert-test-reset-all)
  (expert-assert-derived 'a 'p 'b "test")
  (check (length (expert-eval-query '(?x p ?y) '())) 1)
  (expert-reset-working-memory)
  (check (expert-eval-query '(?x p ?y) '()) '()))

;; finding 2
(define-test retract-derived-forgets-memoized-answers
  (%expert-test-reset-all)
  (expert-assert-derived 'a 'p 'b "test")
  (check (length (expert-eval-query '(?x p ?y) '())) 1)
  (expert-retract-derived 'a 'p 'b)
  (check (expert-eval-query '(?x p ?y) '()) '()))

;; finding 3
(define-test pruning-a-derived-fact-forgets-memoized-answers
  (%expert-test-reset-all)
  (expert-assert-derived 'a 'p 'b "test" 0.5)
  (check (length (expert-eval-query '(?x p ?y) '())) 1)
  (expert-assert-derived 'a 'p 'b "against" -0.5)              ; combined CF 0: pruned
  (check (expert-working-memory-contains? 'a 'p 'b) #f)
  (check (expert-eval-query '(?x p ?y) '()) '()))

;;; --- comparisons of numbers (specs/02-comparisons.md AC-1) ---------------

(define-test comparisons-of-numbers
  (%expert-test-reset-all)
  (check (length (expert-eval-query '(< 1 2) '())) 1)
  (check (expert-eval-query '(< 2 1) '()) '())
  (check (expert-eval-query '(< 2 2) '()) '())
  (check (length (expert-eval-query '(<= 2 2) '())) 1)
  (check (expert-eval-query '(<= 3 2) '()) '())
  (check (length (expert-eval-query '(> 2.5 2) '())) 1)
  (check (expert-eval-query '(> 2 2) '()) '())
  (check (length (expert-eval-query '(>= 2 2.0) '())) 1)
  (check (expert-eval-query '(>= -1 0) '()) '()))

(define-test comparisons-of-bound-variables-and-of-non-numbers
  (%expert-test-reset-all)
  (check (length (expert-eval-query '(< ?a ?b) '((?a . 1) (?b . 5)))) 1)
  ;; no number, or a variable still unbound: the goal fails, no error (R-2)
  (check (expert-eval-query '(< cold 0) '()) '())
  (check (expert-eval-query '(< "1" 2) '()) '())
  (check (expert-eval-query '(< ?t 0) '()) '())
  (check-error (expert-eval-query '(< 1) '()) "comparison goal requires two terms"))

(define-test a-rule-compares-the-values-it-found
  (%expert-test-reset-all)
  (expert-assert-temporal 'oslo 'temperature_2m -3.5 1000 2000 1.0)
  (expert-assert-temporal 'oslo 'temperature_2m 4 2000 3000 1.0)
  (expert-assert-temporal 'rome 'temperature_2m 12 1000 2000 1.0)
  (expert-defrule (?loc has-freezing-hours yes) (?loc temperature_2m ?t) (< ?t 0))
  (check (map (lambda (e) (expert-walk '?l e)) (expert-unique-by-vars '(?l) (expert-eval-query '(?l has-freezing-hours yes) '()))) '(oslo))
  ;; at a time, only the hour holding then
  (check (length (expert-eval-query-at '(oslo has-freezing-hours yes) '() 1500)) 1)
  (check (expert-eval-query-at '(oslo has-freezing-hours yes) '() 2500) '()))

(when (main-module?) (run-tests/report))
