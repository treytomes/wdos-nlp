;;; Pinned source expectations; only imports/binding names/entry adapted.
;;; Unit tests for expert/knowledge-base.lisp
;;;
;;; Run with:  ./cog-lisp.sh expert/test/test-knowledge-base.lisp

(require 'test)

(require "../../../nlp/expert/knowledge-base.lisp")
(require "../../../nlp/expert/backward-chaining.lisp")

;;; --- OAV store ---------------------------------------------------------

(define-test oav-set-and-get
  (expert-reset-kb)
  (expert-set-oav 'a 'age 42)
  (check (expert-get-oav 'a 'age) 42)
  (check (expert-get-oav 'a 'missing) '())
  (check (expert-get-oav 'missing 'age) '()))

(define-test oav-set-updates-in-place
  (expert-reset-kb)
  (expert-set-oav 'a 'age 1)
  (expert-set-oav 'a 'age 2)
  (check (expert-get-oav 'a 'age) 2)
  (check (length *expert-oav-kb*) 1))

(define-test oav-add-empty-slot
  (expert-reset-kb)
  (expert-add-oav 'a 'child 'x)
  (check (expert-get-oav 'a 'child) 'x))

(define-test oav-add-promotes-atomic-to-list
  (expert-reset-kb)
  (expert-set-oav 'a 'child 'x)
  (expert-add-oav 'a 'child 'y)
  (check (expert-get-oav 'a 'child) '(y x)))

(define-test oav-add-prepends-to-list
  (expert-reset-kb)
  (expert-set-oav 'a 'child 'x)
  (expert-add-oav 'a 'child 'y)
  (expert-add-oav 'a 'child 'z)
  (check (expert-get-oav 'a 'child) '(z y x)))

(define-test oav-add-allows-duplicates
  ;; Known behaviour: add-oav does not dedup. Documented here so a change
  ;; to dedup would surface as a failing test.
  (expert-reset-kb)
  (expert-set-oav 'a 'child 'x)
  (expert-add-oav 'a 'child 'x)
  (check (expert-get-oav 'a 'child) '(x x)))

;;; --- SPO store ---------------------------------------------------------

(define-test spo-assert-inserts
  (expert-reset-kb)
  (expert-assert-spo 'a 'has-child 'b)
  (check (length *expert-spo-kb*) 1)
  (check (car *expert-spo-kb*) '(a has-child b)))

(define-test spo-assert-dedups
  (expert-reset-kb)
  (expert-assert-spo 'a 'has-child 'b)
  (expert-assert-spo 'a 'has-child 'b)
  (check (length *expert-spo-kb*) 1))

(define-test spo-query-wildcards
  (expert-reset-kb)
  (expert-assert-spo 'a 'has-child 'b)
  (expert-assert-spo 'a 'has-child 'c)
  (expert-assert-spo 'd 'has-child 'b)
  (check (length (expert-query-spo 'a 'has-child #f)) 2)
  (check (length (expert-query-spo #f 'has-child 'b)) 2)
  (check (length (expert-query-spo 'a #f 'b)) 1)
  (check (length (expert-query-spo #f #f #f)) 3)
  (check (expert-query-spo 'x 'has-child 'b) '()))

(define-test spo-match
  (expert-reset-kb)
  (expert-assert-spo 'a 'has-child 'b)
  (check-true (expert-spo-match? 'a 'has-child 'b))
  (check-false (expert-spo-match? 'a 'has-child 'x)))

;;; --- Translation bridge -------------------------------------------------

(define-test attr->predicate
  (check (expert-attribute->predicate 'age) 'has-age)
  (check (expert-attribute->predicate 'child) 'has-child))

(define-test oav->spo-atomic
  (expert-reset-kb)
  (expert-set-oav 'a 'age 42)
  (let ((triples (expert-oav->spo expert-attribute->predicate)))
    (check (length triples) 1)
    (check (car triples) '(a has-age 42))))

(define-test oav->spo-list
  (expert-reset-kb)
  (expert-set-oav 'a 'child 'x)
  (expert-add-oav 'a 'child 'y)
  (let ((triples (expert-oav->spo expert-attribute->predicate)))
    (check (length triples) 2)))

(define-test oav->spo-skip-empty
  (expert-reset-kb)
  ;; An explicitly empty slot is treated as "missing" and skipped.
  (expert-set-oav 'a 'child '())
  (let ((triples (expert-oav->spo expert-attribute->predicate)))
    (check (length triples) 0)))

(define-test oav->spo-multi-subject
  (expert-reset-kb)
  (expert-set-oav 'a 'child 'x)
  (expert-set-oav 'b 'child 'x)
  (let ((triples (expert-oav->spo expert-attribute->predicate)))
    (check (length triples) 2)))

(define-test predicate->attribute
  (check (expert-predicate->attribute 'has-age) 'age)
  (check (expert-predicate->attribute 'has-child) 'child)
  (check (expert-predicate->attribute 'age) 'age))

(define-test predicate-attribute-inverse
  (check (expert-predicate->attribute (expert-attribute->predicate 'age)) 'age)
  (check (expert-predicate->attribute (expert-attribute->predicate 'child)) 'child)
  (check (expert-predicate->attribute (expert-attribute->predicate 'temperature)) 'temperature))

(define-test round-trip-oav-spo
  (expert-reset-kb)
  (expert-set-oav 'a 'age 42)
  (expert-set-oav 'a 'child 'x)
  (expert-add-oav 'a 'child 'y)
  (let ((triples (expert-oav->spo expert-attribute->predicate)))
    (expert-reset-kb)
    (for-each (lambda (t) (expert-assert-spo (car t) (cadr t) (caddr t))) triples)
    (expert-spo->oav)
    (check (expert-get-oav 'a 'age) 42)
    (check (length (expert-get-oav 'a 'child)) 2)
    (check-true (member 'x (expert-get-oav 'a 'child)))
    (check-true (member 'y (expert-get-oav 'a 'child)))))

(define-test spo->oav-passthrough-raw-predicate
  ;; A predicate without the 'has-' prefix is used as-is as the attribute.
  (expert-reset-kb)
  (expert-assert-spo 'a 'knows 'b)
  (expert-spo->oav)
  (check (expert-get-oav 'a 'knows) 'b))

;;; --- Working memory ---------------------------------------------------

(define-test wm-assert-derived
  (expert-reset-kb)
  (expert-assert-derived 'a 'has-child 'b "derived")
  (check-true (expert-spo-match? 'a 'has-child 'b))
  (check (length *expert-working-memory*) 1))

(define-test wm-dedup
  (expert-reset-kb)
  (expert-assert-derived 'a 'has-child 'b "r1")
  (expert-assert-derived 'a 'has-child 'b "r2")
  (check (length *expert-working-memory*) 1))

(define-test wm-reset-only-working-memory
  (expert-reset-kb)
  (expert-assert-spo 'a 'has-child 'b)
  (expert-assert-derived 'a 'has-child 'c "d")
  (expert-reset-working-memory)
  (check (length *expert-working-memory*) 0)
  (check-true (expert-spo-match? 'a 'has-child 'b)))

(define-test wm-eval-query-finds-derived
  (expert-reset-kb)
  (expert-assert-derived 'a 'has-child 'b "d")
  (check (length (expert-eval-query '(a has-child ?c) '())) 1))

(define-test all-spo-facts-combined
  (expert-reset-kb)
  (expert-assert-spo 'a 'has-child 'b)
  (expert-assert-derived 'a 'has-child 'c "d")
  (check (length (expert-all-spo-facts)) 2))

;;; --- CF consensus / threshold / retraction ----------------------------

(define-test combine-cf-positive
  (check (expert-combine-cf 0.5 0.5) 0.75))

(define-test combine-cf-negative
  (check (expert-combine-cf -0.5 -0.5) -0.75))

(define-test combine-cf-mixed
  (check (expert-combine-cf 0.5 -0.5) 0.0))

(define-test cf-threshold-prunes
  (expert-reset-kb)
  (expert-assert-derived 'a 'has-child 'b "low" 0.1)
  (check (length *expert-working-memory*) 0))

(define-test cf-threshold-keeps
  (expert-reset-kb)
  (expert-assert-derived 'a 'has-child 'b "high" 0.9)
  (check (length *expert-working-memory*) 1))

(define-test retract-fact
  (expert-reset-kb)
  (expert-assert-spo 'a 'has-child 'b)
  (check-true (expert-spo-match? 'a 'has-child 'b))
  (expert-retract-fact 'a 'has-child 'b)
  (check-false (expert-spo-match? 'a 'has-child 'b)))

(define-test retract-derived
  (expert-reset-kb)
  (expert-assert-derived 'a 'has-child 'b "d" 0.9)
  (check (length *expert-working-memory*) 1)
  (expert-retract-derived 'a 'has-child 'b)
  (check (length *expert-working-memory*) 0))

;;; --- Class / inheritance ---------------------------------------------

(define-test add-subclass-superclasses
  (expert-reset-kb)
  (expert-add-subclass 'dog 'animal)
  (expert-add-subclass 'animal 'living-thing)
  (check (expert-superclasses 'dog) '(animal living-thing)))

(define-test inherits-predicate
  (expert-reset-kb)
  (expert-add-subclass 'dog 'animal)
  (check-true (expert-inherits? 'dog 'animal))
  (check-true (expert-inherits? 'dog 'dog))
  (check-false (expert-inherits? 'animal 'dog)))

(define-test instance-class
  (expert-reset-kb)
  (expert-assert-spo 'fido 'has-class 'animal)
  (check (expert-instance-class 'fido) 'animal)
  (check (expert-instance-class 'animal) 'animal))

(define-test eval-query-inherits-goal
  (expert-reset-kb)
  (expert-add-subclass 'dog 'animal)
  (check (length (expert-eval-query '(inherits? dog animal) '())) 1)
  (check (expert-eval-query '(inherits? animal dog) '()) '()))

(define-test eval-query-automatic-inheritance
  (expert-reset-kb)
  (expert-assert-spo 'animal 'has-gender 'unknown)
  (expert-assert-spo 'fido 'has-class 'animal)
  (check (length (expert-eval-query '(fido has-gender ?g) '())) 1))

;;; --- specs/00-libraries-and-tests.md R-9 -------------------------------------

(define-test combine-opposite-certainties
  (check (expert-combine-cf 1.0 -1.0) 0.0)                  ; full certainty both ways cancels
  (check (expert-combine-cf 0.5 -0.5) 0.0))

(define-test derived-facts-reassert-and-prune
  (expert-reset-kb)
  (expert-assert-derived 'bob 'skill 'lisp "first" 0.6)
  (expert-assert-derived 'bob 'skill 'lisp "again" 0.5)     ; combines, and stays one entry
  (check (length *expert-working-memory*) 1)
  (check (expert-fact-cf 'bob 'skill 'lisp) (expert-combine-cf 0.6 0.5))
  ;; evidence against it brings it under the threshold (0.8 and -0.79 make 0.05):
  ;; it leaves working memory
  (expert-assert-derived 'bob 'skill 'lisp "doubt" -0.79)
  (check *expert-working-memory* '())
  ;; a threshold of its own
  (expert-assert-derived 'ann 'skill 'go "weak" 0.5 0.9)
  (check *expert-working-memory* '()))

(define-test intervals-and-their-defaults
  (expert-reset-kb)
  (expert-assert-spo 'a 'p 'b)
  (check (expert-fact-interval 'a 'p 'b) '(0 . #f))
  (check (expert-fact-intervals 'a 'p 'b) '((0 . #f)))
  (expert-assert-temporal 'c 'q 'd 100)                     ; no end: forever
  (check (expert-fact-interval 'c 'q 'd) '(100 . #f))
  (check-true (expert-valid-at? 'c 'q 'd 5000))
  (check-false (expert-valid-at? 'c 'q 'd 50)))

(define-test asserting-a-fact-again
  (expert-reset-kb)
  (expert-assert-spo 'a 'p 'b 0.5)
  (let ((when (expert-fact-recency '(a p b))))
    (expert-assert-spo 'a 'p 'b 0.5)                        ; the same: not newer
    (check (expert-fact-recency '(a p b)) when)
    (expert-assert-spo 'a 'p 'b 0.6)                        ; a new CF: newer
    (check-true (> (expert-fact-recency '(a p b)) when)))
  (check *expert-spo-kb* '((a p b))))

(define-test query-spo-reads-the-fact-source
  (expert-reset-kb)
  (expert-assert-spo 'a 'p 'b)
  (expert-set-fact-source! (lambda () '((x y z))))
  (check (expert-query-spo #f #f #f) '((x y z)))
  (expert-set-fact-source! #f)
  (check (expert-query-spo #f #f #f) '((a p b)))
  (expert-set-fact-source! expert-query-facts))

(define-test the-events
  (let ((heard '()))
    (expert-on-kb-event 'fact-retracted (lambda (triple) (set! heard (cons triple heard))))
    (expert-reset-kb)
    (expert-assert-spo 'a 'p 'b)
    (expert-retract-fact 'a 'p 'b)
    (check heard '((a p b)))
    (expert-kb-replaced!)))

(define-test oav-to-spo-with-each-kind-of-value
  (expert-reset-kb)
  (expert-set-oav 'o 'single 5)
  (expert-add-oav 'o 'many 1)
  (expert-add-oav 'o 'many 2)
  (expert-set-oav 'o 'none '())
  ;; an empty slot makes no triple
  (check (expert-oav->spo expert-attribute->predicate) '((o has-many 2) (o has-many 1) (o has-single 5)))
  (check (expert-oav->spo expert-attribute->predicate) (expert-oav->spo expert-attribute->predicate)))

;;; --- Every change to the facts is announced (review of 2026-11-10) ---
;;; The inference caches hear of a change only through these events, so a
;;; change that sends none leaves them answering from facts that are gone.

;; the events the knowledge base sends while thunk runs, oldest first
(define %expert-test-%recording #f)
(define %expert-test-%events '())
(for-each (lambda (event)
            (expert-on-kb-event event (lambda args (if %expert-test-%recording (set! %expert-test-%events (cons (cons event args) %expert-test-%events))))))
          '(facts-changed justifications-cleared fact-retracted fact-dirty))
(define (%expert-test-events-during thunk)
  "(events-during thunk)
The knowledge-base events thunk sets off, oldest first, as the listeners above record them."
  (set! %expert-test-%events '())
  (set! %expert-test-%recording #t)
  (thunk)
  (set! %expert-test-%recording #f)
  (reverse %expert-test-%events))

;; finding 1
(define-test reset-working-memory-announces-the-facts-changed
  (expert-reset-kb)
  (expert-assert-derived 'a 'p 'b "test")
  (check-true (member '(facts-changed) (%expert-test-events-during expert-reset-working-memory))))

;; finding 2
(define-test retract-derived-announces-the-facts-changed
  (expert-reset-kb)
  (expert-assert-derived 'a 'p 'b "test")
  (check-true (member '(facts-changed) (%expert-test-events-during (lambda () (expert-retract-derived 'a 'p 'b))))))

;; finding 3: an opposing CF that takes a derived fact below the threshold
;; removes it, so it is announced as a removal is, and its CF goes with it
(define-test pruning-a-derived-fact-announces-it-and-drops-its-cf
  (expert-reset-kb)
  (expert-assert-derived 'a 'p 'b "test" 0.5)
  (let ((events (%expert-test-events-during (lambda () (expert-assert-derived 'a 'p 'b "against" -0.5)))))
    (check (expert-working-memory-contains? 'a 'p 'b) #f)
    (check-true (member '(fact-dirty (a p b)) events))
    (check-true (member '(facts-changed) events))
    (check (hash-table-contains? *expert-cf-kb* '(a p b)) #f)))

;; finding 4: a second interval for a fact that is already there, with the
;; same CF, changes when the fact is valid
(define-test a-new-interval-marks-the-fact-dirty
  (expert-reset-kb)
  (expert-assert-temporal 'x 'p 'y 0 10)
  (check-true (member '(fact-dirty (x p y)) (%expert-test-events-during (lambda () (expert-assert-temporal 'x 'p 'y 15 30))))))

;; retracting the derived copy of a base fact gives it its base CF back
(define-test retract-derived-gives-a-base-fact-its-cf-back
  (expert-reset-kb)
  (expert-assert-spo 'a 'p 'b 0.4)
  (expert-assert-derived 'a 'p 'b "test" 0.5)
  (expert-retract-derived 'a 'p 'b)
  (check (expert-fact-cf 'a 'p 'b) 0.4)
  (check-true (member '(a p b) *expert-spo-kb*)))

(when (main-module?) (run-tests/report))
