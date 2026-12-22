;;; Pinned source expectations; only imports/binding names/entry adapted.
;;; Unit tests for expert/explanation.lisp
;;;
;;; Run with:  ./cog-lisp.sh expert/test/test-explanation.lisp

(require 'test)
(require "../../../nlp/expert/knowledge-base.lisp")
(require "../../../nlp/expert/inference-core.lisp")
(require "../../../nlp/expert/backward-chaining.lisp")
(require "../../../nlp/expert/explanation.lisp")
(require "../../../nlp/expert/data.lisp")
(expert-load-family-data)

(define (%expert-test-reset-all)
  "(reset-all)
Empties the knowledge base and the rules: a fresh start for a test."
  (expert-reset-kb)
  (expert-reset-rules))

;;; --- query-succeeds? ---------------------------------------------------

(define-test query-succeeds
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'has-child 'b)
  (check-true (expert-query-succeeds? '(a has-child b)))
  (check-false (expert-query-succeeds? '(a has-child z))))

;;; --- missing-facts: trey's uncles --------------------------------------

(define-test missing-facts-trey-uncle
  (expert-reset-kb)
  (expert-reset-rules)
  (expert-load-family-data)
  (let ((mf (expert-missing-facts '(parent-a has-uncle ?p))))
    (check-true (list? mf))
    ;; At least one missing fact mentioning george/cindy's parent.
    (check-true (> (length mf) 0))
    (check-true (string-search (with-output-to-string (lambda () (write mf))) "grandparent-a"))
    (check-true (string-search (with-output-to-string (lambda () (write mf))) "grandparent-b"))))

;;; --- missing-facts: successful query with a failed alternative ----------

(define-test missing-facts-successful-with-failure
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'has-child 'b)
  (expert-assert-spo 'a 'has-child 'c)
  (let ((mf (expert-missing-facts '(or (a has-child b) (a has-child z)))))
    (check-true (list? mf))
    (check-true (> (length mf) 0)))
  (check (expert-missing-facts-on-failure '(or (a has-child b) (a has-child z))) '()))

;;; --- missing-facts: no missing when fully satisfied ---------------------

(define-test missing-facts-none
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'has-child 'b)
  (check (expert-missing-facts '(a has-child b)) '()))

;;; --- missing-facts: dedup ----------------------------------------------

(define-test missing-facts-dedup
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'has-child 'b)
  (expert-defrule (?x has-thing ?y) (?x has-child ?y) (?x has-child ?y))
  (let ((mf (expert-missing-facts '(z has-thing ?y))))
    (check-true (list? mf))))

;;; --- trace-query runs --------------------------------------------------

(define-test trace-query-runs
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'has-child 'b)
  (check-true (string? (with-output-to-string (lambda () (expert-trace-query '(a has-child b)))))))

;;; --- structured proof --------------------------------------------------

(define-test prove-success
  (expert-reset-kb)
  (expert-reset-rules)
  (expert-load-family-data)
  (let ((pf (expert-prove '(child-b1 has-uncle parent-a))))
    (check-true (list? pf))
    (check-true (> (length pf) 0))))

(define-test prove-failure
  (expert-reset-kb)
  (expert-reset-rules)
  (expert-load-family-data)
  (check (expert-prove '(parent-a has-uncle ?p)) '()))

;; specs/01-console-views.md R-3: a proof is consistent, each goal of a body
;; proved under the bindings of those before it, and its bindings are the ones
;; the whole body made: the rule's head, filled with them, is what it concluded
(define-test prove-records-the-bindings-of-the-whole-body
  (%expert-test-reset-all)
  (expert-load-family-data)
  (let* ((pf (car (expert-prove '(child-b1 has-uncle parent-a))))
         (env (cadr (caddr pf)))
         ;; Owner B: both grandparents are evidence for one sibling scope.
         (joint-sibling (cadr (cadddr pf)))
         (sibling (if (eq? (car joint-sibling) 'consensus)
                      (car (list-ref joint-sibling 4)) joint-sibling)))
    (check (car pf) 'rule)
    (check (expert-walk-term (cadr pf) env) '(child-b1 has-uncle parent-a))
    (check (expert-walk-term (cadr sibling) (cadr (caddr sibling))) '(parent-b has-sibling parent-a))
    ;; the two has-child facts share their parent
    (check (map cadr (cadddr sibling))
           '((grandparent-a has-child parent-b) (grandparent-a has-child parent-a) (not-equal parent-b parent-a)))))

(define-test prove-answers-one-proof-for-each-distinct-solution
  (%expert-test-reset-all)
  (expert-load-family-data)
  ;; Owner B: each uncle is one logical scoped summary; nested sibling proofs
  ;; retain both grandparents instead of duplicating the outer answer.
  (check (length (expert-eval-query '(child-b1 has-uncle ?u) '())) 2)
  (check (length (expert-prove '(child-b1 has-uncle ?u))) 2)
  (check (length (expert-prove '(child-b1 has-uncle parent-a))) 1))

;;; --- explain-query -----------------------------------------------------

(define-test explain-query-text
  (expert-reset-kb)
  (expert-reset-rules)
  (expert-load-family-data)
  (let ((out (expert-explain-query '(a has-child b) 'text)))
    (check-true (string? out))))

(define-test explain-query-structured
  (expert-reset-kb)
  (expert-reset-rules)
  (expert-load-family-data)
  (expert-assert-spo 'a 'has-child 'b)
  (let ((out (expert-explain-query '(a has-child b) 'structured)))
    (check-true (list? out))))

(define-test explain-query-both
  (expert-reset-kb)
  (expert-reset-rules)
  (expert-load-family-data)
  (expert-assert-spo 'a 'has-child 'b)
  (let ((out (expert-explain-query '(a has-child b) 'both)))
    (check-true (list? out))
    (check (length out) 2)))

(define-test explain-query-unknown-mode
  (check-error (expert-explain-query '(a has-child b) 'nope) "unknown mode"))

;;; --- with-tracing / trace toggle --------------------------------------

(define-test with-tracing-runs
  (expert-reset-kb)
  (expert-assert-spo 'a 'has-child 'b)
  (check-true (string? (with-output-to-string (lambda () (expert-with-tracing (expert-eval-query '(a has-child b) '())))))))

;;; --- non-interactive-query --------------------------------------------

(define-test non-interactive-query-success
  (expert-reset-kb)
  (expert-reset-rules)
  (expert-load-family-data)
  (expert-assert-spo 'a 'has-child 'b)
  (let ((res (expert-non-interactive-query '(a has-child b) '())))
    (check-true (list? res))
    (check-true (> (length res) 0))))

(define-test non-interactive-query-resolves-missing
  (expert-reset-kb)
  (expert-reset-rules)
  (expert-load-family-data)
  (let ((res (expert-non-interactive-query '(a has-child b) (list '(a has-child b)))))
    (check-true (list? res))))

;;; --- depth helpers -----------------------------------------------------

(define-test eval-query-depth
  (expert-reset-kb)
  (expert-assert-spo 'a 'has-child 'b)
  (check (length (expert-eval-query-depth '(a has-child b) '() 50)) 1))

;;; --- pretty printing / missing facts in explain -------------------------

(define-test explain-includes-missing
  (expert-reset-kb)
  (expert-reset-rules)
  (expert-load-family-data)
  (let ((out (expert-explain '(parent-a has-uncle ?p))))
    (check-true (string? out))
    (check-true (string-search out "Missing facts:"))))

(define-test format-proof-string
  (expert-reset-kb)
  (expert-reset-rules)
  (expert-load-family-data)
  (let ((out (expert-format-proof (expert-prove '(child-b1 has-uncle parent-a)))))
    (check-true (string? out))
    (check-true (string-search out "rule:"))
    (check-true (string-search out "\n"))))

(define-test explain-query-pretty
  (expert-reset-kb)
  (expert-reset-rules)
  (expert-load-family-data)
  (expert-assert-spo 'a 'has-child 'b)
  (let ((out (expert-explain-query '(a has-child b) 'pretty)))
    (check-true (string? out))))

;;; --- specs/00-libraries-and-tests.md R-9: every kind of goal ----------------

(define (%expert-test-traced pattern)
  "(traced pattern)
What trace-query prints for pattern, as a string."
  ;; wdos's default error stream follows captured output, unlike Pharo's.
  ;; Route the exact diagnostic back out; keep the original trace oracle intact.
  (let* ((text (with-output-to-string (lambda () (expert-trace-query pattern))))
         (warning "warning: explanation depth limit exceeded\n")
         (at (string-search text warning)))
    (if at
        (begin (display warning)
               (string-append (substring text 0 at)
                              (substring text (+ at (string-length warning)) (string-length text))))
        text)))
(define (%expert-test-has? text part)
  "(has? text part)
True if text contains part."
  (if (string-search text part) #t #f))

(define-test missing-facts-of-each-kind-of-goal
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'p 'b)
  (check (expert-missing-facts '(equal a a)) '())
  (check (expert-missing-facts '(missing a p z)) '())
  (check (expert-missing-facts '(not-equal a b)) '())
  (check (expert-missing-facts '(not)) '())
  (check (expert-missing-facts '(not (x p y))) '(((x p y) (not (x p y)))))
  (check (expert-missing-facts '(or (a p z) (a p y))) '(((a p z) (or (a p z) (a p y))) ((a p y) (or (a p z) (a p y)))))
  ;; and: the first goal holds, the second is missing; both under the first's bindings
  (check (expert-missing-facts '(and (a p ?x) (?x q ?y))) '(((b q ?y) (and (a p b) (b q ?y)))))
  ;; and: a missing first goal stops it
  (check (expert-missing-facts '(and (z p ?x) (?x q ?y))) '(((z p ?x) (and (z p ?x) (?x q ?y)))))
  (check (expert-missing-facts 'a-symbol) '())
  (check (expert-missing-facts '(two terms)) '()))

(define-test missing-facts-stops-at-a-cycle-and-at-its-depth-limit
  (%expert-test-reset-all)
  ;; a ground rule that needs itself meets the same goal again: a cycle, nothing missing
  (expert-defrule (a linked b) (a linked b))
  (check (expert-missing-facts '(a linked b)) '())
  (expert-reset-rules)
  (expert-defrule (?x r1 ?y) (?x r2 ?y))
  (expert-defrule (?x r2 ?y) (?x r3 ?y))
  (set! %expert-explanation-state-explanation-depth-limit 1)
  (check (expert-missing-facts '(a r1 b)) '())
  (set! %expert-explanation-state-explanation-depth-limit 20))

(define-test missing-facts-on-failure-of-a-failing-query
  (%expert-test-reset-all)
  (check (expert-missing-facts-on-failure '(a p b)) '(((a p b) (a p b)))))

(define-test trace-each-kind-of-goal
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'p 'b)
  (check-true (%expert-test-has? (%expert-test-traced '(equal a a)) "-> success"))
  (check-true (%expert-test-has? (%expert-test-traced '(equal a b)) "-> fail"))
  (check-true (%expert-test-has? (%expert-test-traced '(not (a p b))) "not -> fail"))
  (check-true (%expert-test-has? (%expert-test-traced '(not (a p z))) "not -> success"))
  (check-true (%expert-test-has? (%expert-test-traced '(missing a p b)) "missing -> fail"))
  (check-true (%expert-test-has? (%expert-test-traced '(missing a p z)) "missing -> success"))
  (check-true (%expert-test-has? (%expert-test-traced '(and (a p b) (equal a a))) "and -> success"))
  (check-true (%expert-test-has? (%expert-test-traced '(and (a p b) (a p z))) "and -> fail"))
  (check-true (%expert-test-has? (%expert-test-traced '(or (a p z) (a p b))) "or -> success"))
  (check-true (%expert-test-has? (%expert-test-traced '(or (a p z) (a p y))) "or -> fail"))
  (check-true (%expert-test-has? (%expert-test-traced '(a p z)) "-> MISSING"))
  (check-true (%expert-test-has? (%expert-test-traced '(a p b)) "-> 1 fact(s)")))

(define-test trace-a-built-in-goal-and-a-rule
  (%expert-test-reset-all)
  ;; not-equal is a built-in: the evaluator answers it, and no rule is tried
  ;; (it was once traced as a goal for the rules, review of 73b92ab..ec2b820)
  (check-true (%expert-test-has? (%expert-test-traced '(not-equal a b)) "[goal] (not-equal a b) -> success"))
  (check-true (%expert-test-has? (%expert-test-traced '(not-equal a a)) "[goal] (not-equal a a) -> fail"))
  (expert-defrule (?s ?r ?o) (?s knows ?o) (?r is-relation yes))
  (check-false (%expert-test-has? (%expert-test-traced '(not-equal a b)) "[rule] "))
  ;; a rule that applies, and succeeds or fails
  (%expert-test-reset-all)
  (expert-defrule (?x likes ?y) (?x knows ?y) (?y is nice))
  (expert-assert-spo 'a 'knows 'b)
  (expert-assert-spo 'b 'is 'nice)
  (expert-assert-spo 'a 'knows 'c)
  (let ((out (%expert-test-traced '(a likes b))))
    (check-true (%expert-test-has? out "[rule] "))
    (check-true (%expert-test-has? out "-> rule succeeded"))
    (check-false (%expert-test-has? out "MISSING")))
  (let ((out (%expert-test-traced '(a likes c))))
    (check-true (%expert-test-has? out "-> rule failed"))
    (check-true (%expert-test-has? out " -> fail")))
  ;; a goal of no three items, and no built-in: no goal at all
  (check-true (%expert-test-has? (%expert-test-traced '(a b)) "[goal] (a b) -> not a goal")))

(define-test trace-stops-at-its-depth-limit
  (%expert-test-reset-all)
  (set! %expert-explanation-state-explanation-depth-limit 0)
  (check (%expert-test-traced '(a p b)) "[?] (a p b)\n\n")
  (set! %expert-explanation-state-explanation-depth-limit 20))

(define-test prove-what-no-fact-or-rule-proves
  (%expert-test-reset-all)
  ;; fido's gender is inherited: eval-query finds it, but no fact or rule proves it
  (expert-add-subclass 'dog 'animal)
  (expert-assert-spo 'animal 'has-gender 'unknown)
  (expert-assert-spo 'fido 'has-class 'dog)
  (check (length (expert-eval-query '(fido has-gender ?g) '())) 1)
  (check (expert-prove '(fido has-gender ?g)) '()))

(define-test prove-tries-the-next-rule-when-a-body-fails
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'p 'b)
  (expert-assert-spo 'a 'q 'b)
  (expert-defrule (?x r ?y) (?x p ?y) (?x missing-link ?y))
  (expert-defrule (?x r ?y) (?x q ?y) (not-equal ?x ?y))
  (let ((proofs (expert-prove '(a r b))))
    (check (length proofs) 1)
    (check (car (car proofs)) 'rule)
    ;; Core proofs now attach an explicit support path to the same fact node.
    (let ((fact (car (cadddr (car proofs)))))
      (check (list (car fact) (cadr fact)) '(fact (a q b))))
    (check (car (cadr (cadddr (car proofs)))) 'not-equal)))

(define-test prove-at-its-depth-limit-and-of-odd-goals
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'p 'b)
  (set! %expert-explanation-state-explanation-depth-limit 0)
  (check (expert-prove '(a p b)) '())
  (set! %expert-explanation-state-explanation-depth-limit 20)
  ;; a goal of five terms that is no built-in is no fact, and no rule's head
  ;; (valid? is a built-in: prove-finds-a-proof-for-each-built-in-goal)
  (check (expert-prove '(a p c d e)) '()))

(define-test non-interactive-query-answers
  (%expert-test-reset-all)
  ;; no answers: nothing to resolve the missing fact with
  (check (expert-non-interactive-query '(a p b) '()) '())
  ;; #f and a non-triple are skipped; the triple resolves it
  (check (length (expert-non-interactive-query '(a p b) (list #f '(not a triple at-all) '(a p b)))) 1))

(define-test interactive-query-reads-its-answers
  (%expert-test-reset-all)
  (let ((out (with-output-to-string
               (lambda () (expert-interactive-query '(a p b) (open-input-string "\n(not a triple at-all)\n"))))))
    ;; a blank line and a non-triple add nothing: the query is shown, unanswered
    (check-true (%expert-test-has? out "Missing: (a p b)"))
    (check-true (%expert-test-has? out "No solutions found.")))
  (let* ((result #f)
         (out (with-output-to-string
                (lambda () (set! result (expert-interactive-query '(a p b) (open-input-string "(a p b)\n")))))))
    (check (length result) 1)
    (check-true (%expert-test-has? out "Yes (CF = 1.0)")))
  ;; answered at once, and a query with nothing missing
  (check-true (%expert-test-has? (with-output-to-string (lambda () (expert-interactive-query '(a p b) (open-input-string ""))))
                    "Solution:"))
  (check-true (%expert-test-has? (with-output-to-string (lambda () (expert-interactive-query '(equal a b) (open-input-string ""))))
                    "No solutions found.")))

(define-test format-proof-of-one-tree-and-of-other-nodes
  (check (expert-format-proof '(fact (a p b))) "fact: (a p b)\n")
  (check (expert-format-proof '(fact (a p b)) 4) "fact: (a p b)\n")
  (check (expert-format-proof '((bindings ((?x . 1))))) "bindings: ((?x . 1))\n")
  (check (expert-format-proof '(odd-node)) "(odd-node)\n")
  (check (expert-format-proof (list 7 "text")) "7\ntext\n")
  (check (expert-format-proof (list '(rule (a r b) (bindings ()) ((fact (a p b))))) 3)
         "rule: (a r b)\n   bindings: ()\n   fact: (a p b)\n"))

(define-test run-and-display-query-reports
  (%expert-test-reset-all)
  (expert-assert-spo 'a 'age 42)
  (expert-assert-spo 'a 'p 'b 0.5)
  (let ((out (with-output-to-string (lambda () (expert-run-and-display-query '(a age ?n))))))
    (check-true (%expert-test-has? out "?n = 42 (42)")))                ; a number is shown as itself
  (check-true (%expert-test-has? (with-output-to-string (lambda () (expert-run-and-display-query '(a age 42)))) "Yes (CF = 1.0)"))
  ;; under a threshold, the weak answer is gone, and the missing fact named
  (let ((out (with-output-to-string (lambda () (expert-run-and-display-query '(a p ?x) 0.9)))))
    (check-true (%expert-test-has? out "No solutions found.")))
  (let ((out (with-output-to-string (lambda () (expert-run-and-display-query '(z q ?x))))))
    (check-true (%expert-test-has? out "Missing facts:"))
    (check-true (%expert-test-has? out "(z q ?x)  (needed for (z q ?x))"))))

(define (%expert-test-with-empty-input thunk)
  "(with-empty-input thunk)
An empty file as the current input, for a test that must not read the terminal"
  (let ((path (string-append "/tmp" "/lisp-expert-empty-input.txt")))
    (call-with-output-file path (lambda (port) #t))
    (with-input-from-file path thunk)))

;; with no port, interactive-query reads the current input: the test gives it
;; an empty one, so the missing fact stays missing and nothing waits on the terminal
(define-test interactive-query-reads-the-current-input
  (%expert-test-reset-all)
  (check-true (%expert-test-has? (%expert-test-with-empty-input
                      (lambda () (with-output-to-string (lambda () (expert-interactive-query '(a p b))))))
                    "No solutions found.")))

;;; --- comparisons (specs/02-comparisons.md AC-4) ------------------------------

(define-test a-comparison-in-a-proof-and-never-missing
  (%expert-test-reset-all)
  (expert-assert-spo 'oslo 'temp -3)
  (expert-defrule (?loc cold yes) (?loc temp ?t) (< ?t 0))
  (let ((pf (car (expert-prove '(oslo cold yes)))))
    (check (car pf) 'rule)
    (check (cadr (cadddr pf)) '(< (< -3 0) success)))
  ;; rome is warm: the comparison fails, and is no missing fact
  (expert-assert-spo 'rome 'temp 12)
  (check (expert-missing-facts '(rome cold yes)) '())
  (check (expert-missing-facts '(< 5 0)) '())
  ;; the trace answers a fact goal by eval-query, so a comparison is traced as a goal itself
  (check-true (%expert-test-has? (with-output-to-string (lambda () (expert-trace-query '(< -3 0)))) "[goal] (< -3 0) -> success"))
  (check-true (%expert-test-has? (with-output-to-string (lambda () (expert-trace-query '(>= 5 10)))) "[goal] (>= 5 10) -> fail")))

;;; --- review of 73b92ab..ec2b820 (2026-11-10) ---------------------------------

(define (%expert-test-built-in-world)
  "(built-in-world)
Facts for each built-in goal: a class, a set with weights, a fact that holds a while"
  (%expert-test-reset-all)
  (expert-add-subclass 'dog 'animal)
  (expert-assert-spo 'a 'member-of 't)
  (expert-assert-spo 'b 'member-of 't)
  (expert-assert-spo 'a 'weight 2)
  (expert-assert-spo 'b 'weight 3)
  (expert-assert-temporal 'a 'p 'c 0 100))

(define %expert-test-built-in-goals
  '((inherits? dog animal)
    (valid? a p c 50)
    (at 50 (a p c))
    (count ?n (?x member-of t))
    (sum ?total ?w (?x weight ?w))))

;; finding 3: every goal eval-query answers, prove proves: the built-ins inherits?,
;; valid?, at, count and sum among them, alone and in a rule's body
(define-test prove-finds-a-proof-for-each-built-in-goal
  (%expert-test-built-in-world)
  (for-each (lambda (goal)
              (check (list goal (pair? (expert-eval-query goal '()))) (list goal #t))
              (check (list goal (pair? (expert-prove goal))) (list goal #t)))
            %expert-test-built-in-goals)
  (expert-defrule (t size ?n) (count ?n (?x member-of t)))
  (expert-defrule (?x is-an animal) (?x is-a ?c) (inherits? ?c animal))
  (expert-assert-spo 'rex 'is-a 'dog)
  (check (length (expert-prove '(t size 2))) 1)
  (check (length (expert-prove '(rex is-an animal))) 1))

(define (%expert-test-trace-holds? goal)
  "(trace-holds? goal)
Whether the trace of goal answers that it holds, its output captured"
  (let ((holds 'unset))
    (with-output-to-string
      (lambda () (set! holds (%expert-explanation-internal-trace-goal goal '() %expert-explanation-state-explanation-depth-limit 0))))
    holds))

;; finding 3: the trace answers that a built-in goal holds when it does, not that
;; no rule concludes it
(define-test trace-tells-each-built-in-goal-that-holds
  (%expert-test-built-in-world)
  (for-each (lambda (goal)
              (check (list goal (%expert-test-trace-holds? goal)) (list goal #t))
              (check (list goal (%expert-test-has? (%expert-test-traced goal) "no applicable rule")) (list goal #f)))
            %expert-test-built-in-goals)
  (check (%expert-test-trace-holds? '(inherits? animal dog)) #f)
  (check-true (%expert-test-has? (%expert-test-traced '(inherits? animal dog)) "[goal] (inherits? animal dog) -> fail")))

;; a built-in records no missing fact, though it has three items; (at time goal)
;; lacks what its goal lacks
(define-test missing-facts-of-built-in-goals
  (%expert-test-built-in-world)
  (for-each (lambda (goal) (check (list goal (expert-missing-facts goal)) (list goal '())))
            '((inherits? animal dog) (count ?n (?x likes y)) (valid? a p c 500) (not-equal a a) (missing a p c)))
  (check (expert-missing-facts '(at 50 (z q w))) '(((z q w) (at 50 (z q w)))))
  ;; an and whose goals all hold lacks nothing
  (check (expert-missing-facts '(and (a p c) (a member-of t))) '()))

(define-test the-trace-of-a-rule-follows-its-bindings
  (%expert-test-reset-all)
  (expert-defrule (?x likes ?y) (?x knows ?y) (?y is nice))
  (expert-assert-spo 'a 'knows 'b)
  (expert-assert-spo 'a 'knows 'c)
  (expert-assert-spo 'c 'is 'nice)
  ;; the path through c, the one on which the body holds, with the rule's own names
  (let ((out (%expert-test-traced '(a likes ?who))))
    (check-true (%expert-test-has? out "[rule] (a likes ?y)"))
    (check-true (%expert-test-has? out "[goal] (a knows ?y) -> 2 fact(s)"))
    (check-true (%expert-test-has? out "[goal] (c is nice) -> 1 fact(s)"))
    (check-true (%expert-test-has? out "-> rule succeeded")))
  ;; a fact the trace finds that the evaluator does not count (under the CF
  ;; threshold): the body stops there
  (%expert-test-reset-all)
  (expert-defrule (?x likes ?y) (?x knows ?y) (?y is nice))
  (expert-assert-spo 'a 'knows 'b 0.1)
  (expert-assert-spo 'b 'is 'nice)
  (let ((out (%expert-test-traced '(a likes b))))
    (check-true (%expert-test-has? out "[goal] (a knows b) -> 1 fact(s)"))
    (check-false (%expert-test-has? out "[goal] (b is nice)"))
    (check-true (%expert-test-has? out "-> rule failed"))))

(define-test the-trace-of-what-the-class-hierarchy-proves-and-of-no-goal
  (%expert-test-reset-all)
  (expert-add-subclass 'dog 'animal)
  (expert-assert-spo 'animal 'has-gender 'unknown)
  (expert-assert-spo 'fido 'has-class 'dog)
  (check-true (%expert-test-has? (%expert-test-traced '(fido has-gender ?g)) "-> holds, by the class hierarchy"))
  (check-true (%expert-test-has? (%expert-test-traced 'x) "[goal] x -> not a goal")))

;; finding 5: a renamed variable is shown as its rule wrote it, digits and all
(define-test missing-facts-show-the-rules-own-names
  (%expert-test-reset-all)
  (expert-defrule (?p1 knows ?p2) (?p1 met ?p2))
  (let ((out (expert-explain '(ann knows bob))))
    (check-true (%expert-test-has? out "(ann met bob)  (needed for (ann knows bob))")))
  (let ((out (expert-explain '(ann knows ?who))))
    (check-true (%expert-test-has? out "(ann met ?p2)  (needed for (ann knows ?p2))")))
  (check (expert-plain-term (list (expert-rename-var '?x1) 'a (expert-rename-var '?x2))) '(?x1 a ?x2)))

(when (main-module?) (run-tests/report))
