;;; Pinned source expectations; only imports/binding names/entry adapted.
;;; Unit tests for the forward chainer and shared conflict strategy.
;;;
;;; Run with the cog-lisp runner on this file.

(require 'test)

(require "../../../nlp/expert/knowledge-base.lisp")
(require "../../../nlp/expert/inference-core.lisp")
(require "../../../nlp/expert/backward-chaining.lisp")
(require "../../../nlp/expert/forward-chaining.lisp")

(define (%expert-test-reset-forward-test)
  "(reset-forward-test)
Empties the knowledge base and the rules: a fresh start for a test, and the evaluator's fact view and negation snapshot."
  (expert-reset-kb)
  (expert-reset-rules)
  (set! *expert-negative-snapshot* #f)
  (set! *expert-inference-fact-view* #f))

(define (%expert-test-has-triple? triple facts)
  "(has-triple? triple facts)
True if triple is among facts."
  (member triple facts))

(define-test rete-shares-alpha-memories-and-reuses-beta-nodes
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'a 'source 'yes)
  (expert-assert-spo 'b 'source 'yes)
  (expert-defrule (a found ?x) (?x source yes))
  (expert-defrule (b found ?y) (?y source yes))
  (expert-run-inference)
  (check (= (length %expert-forward-state-rete-alpha-memories) 1) #t)
  (check (= (length %expert-forward-state-rete-beta-memories) 1) #t)
  (let ((stable-beta-memory %expert-forward-state-rete-beta-memories))
    (expert-run-inference)
    (check (eq? %expert-forward-state-rete-beta-memories stable-beta-memory) #t))
  (expert-assert-spo 'c 'source 'yes)
  (expert-run-inference)
  (check-true (%expert-test-has-triple? '(a found c) (expert-all-spo-facts)))
  (check-true (%expert-test-has-triple? '(b found c) (expert-all-spo-facts)))
  (expert-retract-fact 'c 'source 'yes)
  (expert-run-inference)
  (check-false (%expert-test-has-triple? '(a found c) (expert-all-spo-facts)))
  (check-false (%expert-test-has-triple? '(b found c) (expert-all-spo-facts))))

(define-test rete-beta-nodes-propagate-only-changed-token-pairs
  (%expert-test-reset-forward-test)
  (set! %expert-forward-state-rete-beta-join-count 0)
  (expert-assert-spo 'a 'source 'yes)
  (expert-assert-spo 'b 'source 'yes)
  (expert-assert-spo 'c 'source 'yes)
  (expert-assert-spo 'a 'target 'yes)
  (expert-assert-spo 'b 'target 'yes)
  (expert-defrule (?x matched yes) (?x source yes) (?x target yes))
  (expert-run-inference)
  (check-true (%expert-test-has-triple? '(a matched yes) (expert-all-spo-facts)))
  (check-true (%expert-test-has-triple? '(b matched yes) (expert-all-spo-facts)))
  (let ((before %expert-forward-state-rete-beta-join-count))
    (expert-assert-spo 'd 'source 'yes)
    (expert-run-inference)
    ;; One new alpha token at stage 1 and two new left/right pairs at stage 2.
    (check (= (- %expert-forward-state-rete-beta-join-count before) 3) #t)
    (expert-retract-fact 'd 'source 'yes)
    (expert-run-inference)
    ;; Retractions remove remembered pairs without invoking the join test.
    (check (= %expert-forward-state-rete-beta-join-count (+ before 3)) #t)))

(define-test forward-chain-to-fixed-point
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'a 'parent 'b)
  (expert-assert-spo 'b 'parent 'c)
  (expert-defrule (?x ancestor ?y) (?x parent ?y))
  (expert-defrule (?x ancestor ?z) (?x parent ?y) (?y ancestor ?z))
  (expert-run-inference)
  (check-true (%expert-test-has-triple? '(a ancestor c) (expert-all-spo-facts)))
  (check-true (%expert-test-has-triple? '(a ancestor b) (expert-all-spo-facts)))
  (check (= (length *expert-working-memory*) 3) #t))

(define-test forward-addition-propagates-incrementally
  (%expert-test-reset-forward-test)
  (expert-defrule (a first yes) (a source yes))
  (expert-defrule (a second yes) (a first yes))
  (expert-run-inference)
  (expert-assert-spo 'a 'source 'yes)
  (expert-run-inference)
  (check-true (%expert-test-has-triple? '(a first yes) (expert-all-spo-facts)))
  (check-true (%expert-test-has-triple? '(a second yes) (expert-all-spo-facts)))
  (check-true (hash-table-contains? %expert-forward-state-fact-activation-index '(a source yes))))

(define-test forward-run-rebuilds-after-retraction
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'a 'parent 'b)
  (expert-defrule (?x child-of ?y) (?y parent ?x))
  (expert-run-inference)
  (check-true (%expert-test-has-triple? '(b child-of a) (expert-all-spo-facts)))
  (expert-retract-fact 'a 'parent 'b)
  (expert-run-inference)
  (check-false (%expert-test-has-triple? '(b child-of a) (expert-all-spo-facts))))

(define-test forward-retraction-removes-dependent-chain
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'a 'source 'yes)
  (expert-defrule (a intermediate yes) (a source yes))
  (expert-defrule (a final yes) (a intermediate yes))
  (expert-run-inference)
  (check-true (%expert-test-has-triple? '(a final yes) (expert-all-spo-facts)))
  (expert-retract-fact 'a 'source 'yes)
  (expert-run-inference)
  (check-false (%expert-test-has-triple? '(a intermediate yes) (expert-all-spo-facts)))
  (check-false (%expert-test-has-triple? '(a final yes) (expert-all-spo-facts)))
  )

(define-test forward-agenda-salience-precedes-specificity
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'a 'source 'x)
  (expert-assert-spo 'b 'source 'y)
  (expert-defrule (answer result low) (a source x) :salience 1)
  (expert-defrule (answer result high) (b source y) (equal 1 1) :salience 10)
  (expert-run-inference)
  ;; WM is consed as rules fire, so the last (lower-salience) firing is first.
  (check (caddr (car *expert-working-memory*)) 'low)
  (check-true (%expert-test-has-triple? '(answer result high) (expert-all-spo-facts)))
  (check-true (%expert-test-has-triple? '(answer result low) (expert-all-spo-facts))))

(define-test forward-agenda-specificity-breaks-salience-tie
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'a 'source 'x)
  (expert-assert-spo 'a 'other 'y)
  (expert-defrule (answer result general) (a source x))
  (expert-defrule (answer result specific) (a source x) (a other y))
  (expert-run-inference)
  (check (caddr (car *expert-working-memory*)) 'general))

(define-test forward-agenda-recency-breaks-priority-tie
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'old 'source 'yes)
  (expert-assert-spo 'new 'source 'yes)
  (expert-defrule (answer result ?x) (?x source yes))
  (expert-run-inference)
  ;; The newer support fires first, so the older conclusion is at WM's head.
  (check (caddr (car *expert-working-memory*)) 'old))

(define-test backward-recency-orders-matches
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'old 'source 'yes)
  (expert-assert-spo 'new 'source 'yes)
  (expert-defrule (?x result yes) (?x source yes))
  (let ((results (expert-eval-query '(?x result yes) '())))
    (check (expert-walk '?x (car results)) 'new)
    (check (= (length results) 2) #t)))

(define-test repeated-assertion-recency
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'a 'p 'b 0.8)
  (let ((first-time (expert-fact-recency '(a p b))))
    (expert-assert-spo 'a 'p 'b 0.8)
    (check (expert-fact-recency '(a p b)) first-time)
    (expert-assert-spo 'a 'p 'b 0.7)
    (check (> (expert-fact-recency '(a p b)) first-time) #t)))

(define-test independent-rule-supports-combine-and-rebuild
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'a 'source-one 'yes)
  (expert-assert-spo 'a 'source-two 'yes)
  (expert-defrule (a conclusion yes) (a source-one yes) :cf 0.6)
  (expert-defrule (a conclusion yes) (a source-two yes) :cf 0.5)
  (expert-run-inference)
  (check (= (expert-fact-cf 'a 'conclusion 'yes) 0.8) #t)
  (expert-retract-fact 'a 'source-one 'yes)
  (expert-run-inference)
  (check (= (expert-fact-cf 'a 'conclusion 'yes) 0.5) #t))

(define-test incremental-inference-preserves-independent-justifications
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'a 'source-one 'yes)
  (expert-assert-spo 'a 'source-two 'yes)
  (expert-defrule (a conclusion yes) (a source-one yes) :cf 0.6)
  (expert-defrule (a conclusion yes) (a source-two yes) :cf 0.5)
  (expert-run-inference)
  (let ((before (expert-fact-cf 'a 'conclusion 'yes)))
    (expert-run-inference)
    (check (= (expert-fact-cf 'a 'conclusion 'yes) before) #t)
    (check (= (length (expert-justifications-for-fact '(a conclusion yes))) 2) #t))
  (expert-retract-fact 'a 'source-one 'yes)
  (expert-run-inference)
  (check (= (expert-fact-cf 'a 'conclusion 'yes) 0.5) #t))

(define-test forward-built-in-equal-and-not-equal
  (%expert-test-reset-forward-test)
  (expert-defrule (result status equal) (equal a a))
  (expert-defrule (result status not-equal) (not-equal a b))
  (expert-run-inference)
  (check-true (%expert-test-has-triple? '(result status equal) (expert-all-spo-facts)))
  (check-true (%expert-test-has-triple? '(result status not-equal) (expert-all-spo-facts))))

(define-test forward-built-in-and-or
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'a 'tag 'one)
  (expert-assert-spo 'a 'tag 'two)
  (expert-defrule (?x combined yes) (and (?x tag one) (?x tag two)))
  (expert-defrule (?x either yes) (or (?x tag missing) (?x tag two)))
  (expert-run-inference)
  (check-true (%expert-test-has-triple? '(a combined yes) (expert-all-spo-facts)))
  (check-true (%expert-test-has-triple? '(a either yes) (expert-all-spo-facts))))

(define-test forward-aggregate-goals-update-on-addition-and-retraction
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'p1 'parent 'yes)
  (expert-assert-spo 'p2 'parent 'yes)
  (expert-assert-spo 'p1 'child 'c1)
  (expert-assert-spo 'p1 'child 'c2)
  (expert-assert-spo 'p2 'child 'c3)
  (expert-assert-spo 'p1 'source 'yes)
  (expert-assert-spo 'p1 'score 2)
  (expert-assert-spo 'p1 'score 3)
  (expert-defrule (?parent child-count ?count)
    (?parent parent yes)
    (count ?count (?parent child ?child)))
  (expert-defrule (?parent score-total ?total)
    (?parent parent yes)
    (sum ?total ?value (?parent score ?value)))
  (expert-run-inference)
  (check-true (%expert-test-has-triple? '(p1 child-count 2) (expert-all-spo-facts)))
  (check-true (%expert-test-has-triple? '(p2 child-count 1) (expert-all-spo-facts)))
  (check-true (%expert-test-has-triple? '(p1 score-total 5) (expert-all-spo-facts)))
  (check-true (hash-table-contains? %expert-forward-state-fact-activation-index '(p1 child c1)))
  (expert-assert-spo 'p1 'child 'c4)
  (expert-assert-spo 'p1 'score 4)
  (expert-run-inference)
  (check-true (%expert-test-has-triple? '(p1 child-count 3) (expert-all-spo-facts)))
  (check-false (%expert-test-has-triple? '(p1 child-count 2) (expert-all-spo-facts)))
  (check-true (%expert-test-has-triple? '(p1 score-total 9) (expert-all-spo-facts)))
  (expert-retract-fact 'p1 'child 'c1)
  (expert-retract-fact 'p1 'score 3)
  (expert-run-inference)
  (check-true (%expert-test-has-triple? '(p1 child-count 2) (expert-all-spo-facts)))
  (check-false (%expert-test-has-triple? '(p1 child-count 3) (expert-all-spo-facts)))
  (check-true (%expert-test-has-triple? '(p1 score-total 6) (expert-all-spo-facts)))
  (check-false (%expert-test-has-triple? '(p1 score-total 9) (expert-all-spo-facts))))

(define-test forward-aggregate-confidence-uses-lowest-match
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'a 'score 2 0.8)
  (expert-assert-spo 'a 'score 3 0.6)
  (expert-defrule (a total ?sum) (sum ?sum ?value (a score ?value)))
  (expert-run-inference)
  (check (expert-fact-cf 'a 'total 5) 0.6))

(define-test forward-nested-aggregates
  (%expert-test-reset-forward-test)
  (expert-assert-spo 't1 'team 'yes)
  (expert-assert-spo 't2 'team 'yes)
  (expert-assert-spo 'a 'in-team 't1)
  (expert-assert-spo 'b 'in-team 't1)
  (expert-assert-spo 'c 'in-team 't2)
  (expert-defrule (result total-members ?total)
    (sum ?total ?members
         (and (?team team yes)
              (count ?members (?person in-team ?team)))))
  (expert-run-inference)
  (check-true (%expert-test-has-triple? '(result total-members 3) (expert-all-spo-facts)))
  (expert-assert-spo 'd 'in-team 't2)
  (expert-run-inference)
  (check-true (%expert-test-has-triple? '(result total-members 4) (expert-all-spo-facts)))
  (check-false (%expert-test-has-triple? '(result total-members 3) (expert-all-spo-facts))))

(define-test forward-built-in-negation-and-explicit-negative-cf
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'bird-1 'can-fly 'unknown -1.0)
  (expert-defrule (result status explicit-negative) (not (bird-1 can-fly yes)))
  (expert-run-inference)
  (check-true (%expert-test-has-triple? '(result status explicit-negative) (expert-all-spo-facts)))
  (check (expert-eval-query '(bird-1 can-fly yes) '()) '())
  (check (= (length (expert-eval-query '(not (bird-1 can-fly yes)) '())) 1) #t))

(define-test forward-negation-fires-on-absence
  (%expert-test-reset-forward-test)
  (expert-defrule (status value clear) (not (alarm active yes)))
  (expert-run-inference)
  (check-true (%expert-test-has-triple? '(status value clear) (expert-all-spo-facts)))
  (expert-assert-spo 'alarm 'active 'yes)
  (expert-run-inference)
  (check-false (%expert-test-has-triple? '(status value clear) (expert-all-spo-facts)))
  (expert-retract-fact 'alarm 'active 'yes)
  (expert-run-inference)
  (check-true (%expert-test-has-triple? '(status value clear) (expert-all-spo-facts))))

(define-test certainty-threshold-makes-intermediate-values-inconclusive
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'bird 'can-fly 'yes 0.1)
  (check (expert-eval-query '(bird can-fly yes) '()) '())
  (check (expert-eval-query '(not (bird can-fly yes)) '()) '()))

(define-test negative-rule-cf-is-explicit-negation-in-both-directions
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'a 'source 'yes)
  (expert-defrule (a conclusion yes) (a source yes) :cf -0.8)
  (check (expert-eval-query '(a conclusion yes) '()) '())
  (check (= (expert-env-cf (car (expert-eval-query '(not (a conclusion yes)) '()))) 0.8) #t)
  (expert-run-inference)
  (check (= (expert-fact-cf 'a 'conclusion 'yes) -0.8) #t)
  (check (= (expert-env-cf (car (expert-eval-query '(not (a conclusion yes)) '()))) 0.8) #t))

(define-test forward-negation-cycle-errors
  (%expert-test-reset-forward-test)
  (expert-defrule (q flag yes) (not (p flag yes)))
  (expert-defrule (p flag yes) (q flag yes))
  (check-error (expert-run-inference) "non-convergent negation cycle")
  (check (= (length *expert-working-memory*) 0) #t))

(define-test forward-built-in-inheritance
  (%expert-test-reset-forward-test)
  (expert-add-subclass 'dog 'animal)
  (expert-assert-spo 'fido 'has-class 'dog)
  (expert-defrule (result status inherited) (inherits? dog animal))
  (expert-run-inference)
  (check-true (%expert-test-has-triple? '(result status inherited) (expert-all-spo-facts))))

(define-test inheritance-ignores-negative-class-links
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'dog 'subclass-of 'animal -1.0)
  (expert-defrule (result status inherited) (inherits? dog animal))
  (expert-run-inference)
  (check-false (%expert-test-has-triple? '(result status inherited) (expert-all-spo-facts)))
  (check (expert-eval-query '(inherits? dog animal) '()) '()))

(define-test forward-built-in-temporal
  (%expert-test-reset-forward-test)
  (expert-assert-temporal 'event 'occurs 'now 100 200)
  (expert-defrule (result status valid) (valid? event occurs now 150))
  (expert-defrule (result status at-time) (at 150 (event occurs now)))
  (expert-defrule (result status outside) (at 250 (event occurs now)))
  (expert-defrule (result status absent-valid) (valid? ghost occurs yes 150))
  (expert-run-inference)
  (check-true (%expert-test-has-triple? '(result status valid) (expert-all-spo-facts)))
  (check-true (%expert-test-has-triple? '(result status at-time) (expert-all-spo-facts)))
  (check-false (%expert-test-has-triple? '(result status outside) (expert-all-spo-facts)))
  (check-false (%expert-test-has-triple? '(result status absent-valid) (expert-all-spo-facts))))

(define-test forward-and-backward-share-derived-facts
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'a 'parent 'b)
  (expert-defrule (?x child-of ?y) (?y parent ?x))
  (expert-run-inference)
  (check-true (not (null? (expert-eval-query '(b child-of a) '())))))

;;; --- specs/00-libraries-and-tests.md R-9 -------------------------------------

(define-test a-fact-changed-twice-is-marked-once
  (%expert-test-reset-forward-test)
  (expert-defrule (?x q ?y) (?x p ?y))
  (expert-run-inference)
  (expert-assert-spo 'a 'p 'b 0.6)
  (expert-assert-spo 'a 'p 'b 0.7)                 ; touched again before the next run
  (check (length (filter (lambda (t) (equal? t '(a p b))) %expert-forward-state-rete-dirty-facts)) 1)
  (expert-run-inference)
  (check (expert-fact-cf 'a 'q 'b) 0.7))

(define-test the-network-is-compiled-once-for-the-same-rules
  (%expert-test-reset-forward-test)
  (expert-defrule (?x q ?y) (?x p ?y))
  (expert-assert-spo 'a 'p 'b)
  (expert-run-inference)
  (let ((nodes %expert-forward-state-rete-nodes))
    (expert-run-inference)
    (check-true (eq? nodes %expert-forward-state-rete-nodes))
    (expert-defrule (?x r ?y) (?x p ?y))
    (expert-run-inference)
    (check-false (eq? nodes %expert-forward-state-rete-nodes))))

(define-test inference-as-of-a-time
  (%expert-test-reset-forward-test)
  (expert-defrule (?x lit ?y) (?x sun ?y))
  (expert-assert-temporal 'day 'sun 'yes 100 200)
  (expert-with-time 150 (lambda () (expert-run-inference)))
  (check-true (member '(day lit yes) (expert-all-spo-facts)))
  ;; at another time the alpha memories are rebuilt, and the fact is not valid
  (expert-with-time 300 (lambda () (expert-run-inference)))
  (check-false (member '(day lit yes) (expert-all-spo-facts))))

(define-test a-derived-fact-that-is-also-a-base-fact
  (%expert-test-reset-forward-test)
  (expert-defrule (?x q ?y) (?x p ?y) :cf 0.5)
  (expert-assert-spo 'a 'q 'b 0.4)                 ; a base fact, which the rule also derives
  (expert-assert-spo 'a 'p 'b)
  (expert-run-inference)
  (check (expert-fact-cf 'a 'q 'b) (expert-combine-cf 0.4 0.5))
  ;; its justification goes: back to its base CF
  (expert-retract-fact 'a 'p 'b)
  (expert-run-inference)
  (check (expert-fact-cf 'a 'q 'b) 0.4)
  (check-true (member '(a q b) *expert-spo-kb*)))

(define-test a-derived-fact-that-falls-below-the-threshold
  (%expert-test-reset-forward-test)
  (expert-defrule (?x q ?y) (?x p ?y) :cf 0.9)
  (expert-assert-spo 'a 'p 'b 0.5)
  (expert-run-inference)
  (check-true (member '(a q b) (expert-all-spo-facts)))
  (expert-assert-spo 'a 'p 'b 0.21)                ; 0.9 x 0.21 is under 0.2
  (expert-run-inference)
  (check-false (member '(a q b) (expert-all-spo-facts))))

;;; --- The Rete memories hear of every change (review of 2026-11-10) ---

;; finding 3: a pruned premise takes its conclusions with it
(define-test pruning-a-derived-fact-retracts-its-conclusions
  (%expert-test-reset-forward-test)
  (expert-defrule (?x r ?y) (?x p ?y))
  (expert-assert-derived 'a 'p 'b "test" 0.5)
  (expert-run-inference)
  (check-true (expert-working-memory-contains? 'a 'r 'b))
  (expert-assert-derived 'a 'p 'b "against" -0.5)              ; combined CF 0: pruned
  (check (expert-working-memory-contains? 'a 'p 'b) #f)
  (expert-run-inference)
  (check-false (expert-working-memory-contains? 'a 'r 'b)))

;; finding 4: a fact that a new interval makes valid now matches
(define-test a-new-validity-interval-reaches-the-rete-network
  (%expert-test-reset-forward-test)
  (expert-defrule (?x q ?y) (?x p ?y))
  (expert-assert-temporal 'x 'p 'y 0 10)
  (expert-with-time 20 expert-run-inference)
  (check-false (expert-working-memory-contains? 'x 'q 'y))     ; not valid at 20
  (expert-assert-temporal 'x 'p 'y 15 30)                      ; same CF, valid at 20
  (expert-with-time 20 expert-run-inference)
  (check-true (expert-working-memory-contains? 'x 'q 'y)))

;;; --- comparisons (specs/02-comparisons.md AC-3) -----------------------------

(define-test run-inference-derives-with-a-comparison
  (%expert-test-reset-forward-test)
  (expert-assert-temporal 'oslo 'temperature_2m -3.5 1000 2000 1.0)
  (expert-assert-temporal 'oslo 'temperature_2m 4 2000 3000 1.0)
  (expert-assert-temporal 'rome 'temperature_2m 12 1000 2000 1.0)
  (expert-defrule (?loc has-freezing-hours yes) (?loc temperature_2m ?t) (< ?t 0))
  (expert-defrule (?loc has-mild-hours yes) (?loc temperature_2m ?t) (>= ?t 4) (<= ?t 12))
  (expert-run-inference)
  (check-true (expert-working-memory-contains? 'oslo 'has-freezing-hours 'yes))
  (check-false (expert-working-memory-contains? 'rome 'has-freezing-hours 'yes))
  (check-true (expert-working-memory-contains? 'oslo 'has-mild-hours 'yes))
  (check-true (expert-working-memory-contains? 'rome 'has-mild-hours 'yes)))

;;; --- when a derived fact holds (expert/TODO.md, 2026-11-13) ---------------------

(define (%expert-test-sorted-intervals triple)
  "(sorted-intervals triple)
Intervals sorted by start, for a check that does not depend on the firings' order"
  (let ((ivs (expert-holds-intervals triple))) (and ivs (sort ivs (lambda (a b) (< (car a) (car b)))))))

(define-test a-derived-fact-holds-while-its-supports-do
  (%expert-test-reset-forward-test)
  (expert-assert-temporal 'x 'temp -3 0 3600)
  (expert-assert-temporal 'x 'temp 2 3600 7200)
  (expert-assert-spo 'x 'outside 'yes)
  (expert-defrule (?l freezing yes) (?l temp ?t) (< ?t 0))
  (expert-defrule (?l cold-outside yes) (?l freezing yes) (?l outside yes))
  (expert-run-inference)
  ;; the hour below 0, and through it the fact derived from it (outside holds always)
  (check (expert-holds-intervals '(x freezing yes)) '((0 . 3600)))
  (check (expert-holds-intervals '(x cold-outside yes)) '((0 . 3600)))
  (check (expert-fact-intervals 'x 'freezing 'yes) '((0 . 3600)))
  ;; the bug it fixes: after inference, a query at another hour does not see it
  (check-true (pair? (expert-eval-query-at '(x freezing yes) '() 1800)))
  (check (expert-eval-query-at '(x freezing yes) '() 5400) '())
  (check (expert-eval-query-at '(x cold-outside yes) '() 5400) '())
  ;; and without a time it holds, as an hour of the forecast does
  (check-true (pair? (expert-eval-query '(x freezing yes) '()))))

(define-test a-derived-facts-window-is-its-firings-union-and-follows-its-supports
  (%expert-test-reset-forward-test)
  (expert-assert-temporal 'x 'temp -3 0 3600)
  (expert-assert-temporal 'x 'temp 2 3600 7200)
  (expert-assert-temporal 'x 'temp -1 7200 10800)
  (expert-defrule (?l freezing yes) (?l temp ?t) (< ?t 0))
  (expert-run-inference)
  (check (%expert-test-sorted-intervals '(x freezing yes)) '((0 . 3600) (7200 . 10800)))
  ;; a support retracted: its hour goes from the window
  (expert-retract-fact 'x 'temp -3)
  (expert-run-inference)
  (check (expert-holds-intervals '(x freezing yes)) '((7200 . 10800)))
  ;; and when no firing is left, the fact and its window go
  (expert-retract-fact 'x 'temp -1)
  (expert-run-inference)
  (check-false (expert-working-memory-contains? 'x 'freezing 'yes))
  (check (expert-holds-intervals '(x freezing yes)) #f))

(define-test a-derived-fact-from-facts-that-never-meet-holds-over-their-span
  (%expert-test-reset-forward-test)
  (expert-assert-temporal 'x 'temp -3 0 3600)
  (expert-assert-temporal 'x 'temp 5 7200 10800)
  (expert-defrule (?l swings yes) (?l temp ?a) (?l temp ?b) (< ?a 0) (> ?b 0))
  (expert-run-inference)
  (check (expert-holds-intervals '(x swings yes)) '((0 . 10800)))
  ;; facts with no interval: it holds always
  (%expert-test-reset-forward-test)
  (expert-assert-spo 'a 'is 'b)
  (expert-defrule (?x is-also ?y) (?x is ?y))
  (expert-run-inference)
  (check (expert-holds-intervals '(a is-also b)) #f)
  ;; one with no end: the conclusion has none either
  (%expert-test-reset-forward-test)
  (expert-assert-temporal 'a 'is 'b 100 #f)
  (expert-defrule (?x is-also ?y) (?x is ?y))
  (expert-run-inference)
  (check (expert-holds-intervals '(a is-also b)) '((100 . #f))))

(define-test interval-intersections-and-spans
  (check (%expert-forward-internal-interval-intersection '(#f . 5) '(3 . #f)) '(3 . 5))
  (check (%expert-forward-internal-interval-intersection '(1 . 2) '(2 . 3)) #f)      ; [1,2) and [2,3) do not meet
  (check (%expert-forward-internal-interval-intersection '(#f . #f) '(4 . 9)) '(4 . 9))
  (check (%expert-forward-internal-interval-intersection '(3 . 9) '(#f . 5)) '(3 . 5))
  (check (%expert-forward-internal-interval-hull '((5 . 6) (1 . 2))) '(1 . 6))
  (check (%expert-forward-internal-interval-hull '((#f . 6) (1 . #f))) '(#f . #f))
  ;; a union's intervals that meet or overlap are one
  (check (%expert-forward-internal-merge-intervals '((3600 . 7200) (0 . 3600) (9000 . 9900))) '((0 . 7200) (9000 . 9900)))
  (check (%expert-forward-internal-merge-intervals '((5 . 8) (1 . 6))) '((1 . 8)))
  (check (%expert-forward-internal-merge-intervals '((5 . 8) (#f . 2) (1 . #f))) '((#f . #f)))   ; they overlap: always
  (check (%expert-forward-internal-merge-intervals '((#f . 2) (3 . #f))) '((#f . 2) (3 . #f)))
  (check (%expert-forward-internal-merge-intervals '((5 . 8) (#f . 6))) '((#f . 8)))
  (check (%expert-forward-internal-merge-intervals '()) '()))

;; a fact both asserted and derived holds whenever either does
(define-test a-fact-both-base-and-derived-holds-in-either
  (%expert-test-reset-forward-test)
  (expert-assert-temporal 'x 'temp -3 0 3600)
  (expert-assert-temporal 'x 'freezing 'yes 9000 9900)
  (expert-defrule (?l freezing yes) (?l temp ?t) (< ?t 0))
  (expert-run-inference)
  (check (%expert-test-sorted-intervals '(x freezing yes)) '((0 . 3600) (9000 . 9900))))

(when (main-module?) (run-tests/report))
