(require 'test)
(require "../../../nlp/expert/domain/forward.lisp")

(define (%expert-test-domain-forward-stage facts rules)
  "(%expert-test-domain-forward-stage facts rules) Explicit fresh untimed domain."
  (expert-domain-install!
    (expert-domain-stage (expert-domain-read-schema "schema.kb" "")
                         (expert-domain-read-facts "facts.kb" facts)
                         (expert-domain-read-rules "rules.kb" rules))))
(define (%expert-test-domain-forward-values subject predicate)
  "(%expert-test-domain-forward-values subject predicate) Derived objects, not backward proof results."
  (sort (map caddr (filter (lambda (t) (and (equal? (car t) subject) (eq? (cadr t) predicate)))
                          (expert-all-spo-facts))) string<?))
(define (%expert-test-domain-forward-answers text)
  "(%expert-test-domain-forward-answers text) Independent backward ?x answers after closure."
  (sort (map (lambda (e) (expert-walk '?x e)) (expert-domain-query text "2026-12-16")) string<?))

(define-test quiet-explicit-domain-forward
  (check *expert-spo-kb* '())
  (check *expert-rules* '())
  (check *expert-working-memory* '())
  (check (with-output-to-string (lambda () (require "../../../nlp/expert/domain/forward.lisp"))) "")
  (%expert-test-domain-forward-stage "source(a,1)"
    "answer(?x,?n) => source(?x,?v), equal(?n,add(?v,2))")
  (check *expert-working-memory* '())
  (expert-domain-query "answer(a,?x)" #f)
  (check *expert-working-memory* '())
  (expert-domain-run-inference! #f)
  (check (expert-working-memory-contains? "a" 'answer 3) #t)
  (check (length (expert-justifications-for-fact '("a" answer 3))) 1)
  (check (expert-env-supports (car (expert-eval-query* '(domain-equal ?x 7) '() 0 '() #f))) '()))

(define-test aliases-expressions-and-numeric-matching
  (%expert-test-domain-forward-stage "source(a,7)\nreading(a,10.4)\nborn(a,2000-12-16)"
    "alias(?x,yes) => equal(?x,?y), source(?y,7.0)\nconverted(?x,?f) => reading(?x,?c), equal(?f,round(add(multiply(?c,divide(9,5)),32),2))\nage(?x,?n) => born(?x,?d), years-since(?d,?n)")
  (expert-domain-run-inference! "2026-12-16")
  (check (expert-working-memory-contains? "a" 'alias "yes") #t)
  (check (expert-working-memory-contains? "a" 'converted 50.72) #t)
  (check (expert-working-memory-contains? "a" 'age 26) #t)
  (check (map (lambda (e) (expert-walk '?x e)) (expert-domain-query "converted(a,?x)" "2026-12-16")) '(50.72))
  (check (map (lambda (e) (expert-walk '?x e)) (expert-domain-query "alias(?x,yes)" "2026-12-16")) '("a"))
  (let ((memory *expert-working-memory*) (joins %expert-forward-state-rete-beta-join-count))
    (expert-domain-run-inference! "2026-12-16")
    (check (eq? memory *expert-working-memory*) #t)
    (check %expert-forward-state-rete-beta-join-count joins))
  (expert-domain-run-inference! "2025-12-16")
  (check (expert-working-memory-contains? "a" 'age 25) #t)
  (check (expert-working-memory-contains? "a" 'age 26) #f)
  (check (*expert-domain-as-of*) #f)
  (check (*expert-query-unifier*) expert-unify)
  (check (*expert-forward-term-equal?*) equal?)
  (check-error (expert-domain-run-inference! "2026-02-30") "invalid as-of calendar date")
  (check (expert-working-memory-contains? "a" 'age 25) #t)
  (check-error (expert-domain-run-inference! #f) "requires explicit as-of")
  (check (*expert-query-unifier*) expert-unify)
  (check *expert-negative-snapshot* #f)
  (check *expert-inference-fact-view* #f))

(define-test existential-not-and-recursive-positive-closure
  (%expert-test-domain-forward-stage "parent(a,b)\nparent(b,c)"
    "ancestor(?x,?y) => parent(?x,?y)\nancestor(?x,?z) => parent(?x,?y), ancestor(?y,?z)\nleaf(?x,yes) => parent(?p,?x), not(parent(?x,?local))")
  (expert-domain-run-inference! #f)
  (check (expert-working-memory-contains? "a" 'ancestor "c") #t)
  (check (expert-working-memory-contains? "c" 'leaf "yes") #t)
  (check (expert-working-memory-contains? "b" 'leaf "yes") #f)
  (check (assoc '?local (car (expert-domain-query "leaf(?x,yes)" #f))) #f)
  (check (map (lambda (e) (expert-walk '?x e)) (expert-domain-query "leaf(?x,yes)" #f)) '("c"))
  (expert-domain-assert! "parent(c,d)")
  (check (expert-working-memory-contains? "c" 'leaf "yes") #t)
  (expert-domain-run-inference! #f)
  (check (expert-working-memory-contains? "c" 'leaf "yes") #f)
  (check (expert-working-memory-contains? "d" 'leaf "yes") #t)
  (check (expert-working-memory-contains? "a" 'ancestor "d") #t)
  (expert-retract-fact "c" 'parent "d")
  (expert-domain-run-inference! #f)
  (check (expert-working-memory-contains? "c" 'leaf "yes") #t)
  (check (expert-working-memory-contains? "d" 'leaf "yes") #f)
  (check (expert-working-memory-contains? "a" 'ancestor "d") #f))

(define-test domain-negation-cycle-and-replacement
  (%expert-test-domain-forward-stage "source(a,yes)"
    "q(a,yes) => not(p(a,yes))\np(a,yes) => q(a,yes)")
  (check-error (expert-domain-run-inference! #f) "non-convergent negation cycle")
  (check *expert-working-memory* '())
  (check %expert-forward-state-activation-records '())
  (check *expert-negative-snapshot* #f)
  (%expert-test-domain-forward-stage "source(b,yes)" "answer(?x,yes) => source(?x,yes)")
  (check *expert-working-memory* '())
  (check %expert-forward-state-rete-beta-memories '())
  (expert-domain-run-inference! #f)
  (check (expert-working-memory-contains? "b" 'answer "yes") #t)
  (check (expert-working-memory-contains? "a" 'answer "yes") #f))

(define-test adapter-error-restores-nested-snapshot-and-rules
  (%expert-test-domain-forward-stage "source(a,yes)" "answer(?x,yes) => source(?x,yes)")
  (expert-domain-run-inference! #f)
  ;; A unique test-only registered built-in, not a forward evaluator stub.
  (expert-register-goal-validator! 'domain-forward-fault
    (lambda (goal bound) '()))
  (expert-register-backward-goal! 'domain-forward-fault
    (lambda (goal env depth visited time) (error "injected adapter refusal")))
  (expert-defrule (fault answer yes) (domain-not (domain-forward-fault 1 2)))
  (let ((rules *expert-rules*) (facts *expert-spo-kb*)
        (view '(((sentinel view yes) . 1))) (snapshot '(((sentinel snapshot yes) . 1))))
    (set! *expert-inference-fact-view* view)
    (set! *expert-negative-snapshot* snapshot)
    (check-error (expert-domain-run-inference! #f) "injected adapter refusal")
    (check (eq? rules *expert-rules*) #t)
    (check (eq? facts *expert-spo-kb*) #t)
    (check (eq? view *expert-inference-fact-view*) #t)
    (check (eq? snapshot *expert-negative-snapshot*) #t)
    (check (expert-working-memory-contains? "a" 'answer "yes") #t)
    (check (hash-table-count %expert-backward-state-memo-table) 0)
    (check (*expert-forward-adapter-query*) expert-eval-query*)
    (check (*expert-query-unifier*) expert-unify))
  (set! *expert-inference-fact-view* #f)
  (set! *expert-negative-snapshot* #f)
  (expert-reset-rules)
  (expert-domain-run-inference! #f)
  (check *expert-working-memory* '()))

(define-test scoped-unifier-change-invalidates-remembered-pairs
  (expert-reset-kb)
  (expert-reset-rules)
  (expert-assert-spo 7 'same 7.0)
  (expert-defrule (answer match yes) (?x same ?x))
  (expert-domain-run-inference! #f)
  (check (expert-working-memory-contains? 'answer 'match 'yes) #t)
  ;; Legacy exactness-sensitive equality must not reuse the domain's success.
  (expert-run-inference)
  (check (expert-working-memory-contains? 'answer 'match 'yes) #f)
  (expert-domain-run-inference! #f)
  (check (expert-working-memory-contains? 'answer 'match 'yes) #t))

(define-test exact-frozen-temperature-rules-forward-and-backward
  (let* ((root "/home/nlp/expert/domains/family/")
         (schema (expert-domain-read-schema "schema.kb"
                   (expert-domain-read-file (string-append root "schema.kb"))))
         (rules (expert-domain-read-rules "rules.kb"
                  (expert-domain-read-file (string-append root "rules.kb"))))
         (temperature-rules
           (list 'rules (cadr rules)
             (filter (lambda (entry)
                       (memq (cadar (cadr entry)) '(has-fahrenheit-value has-celsius-value)))
                     (caddr rules)))))
    ;; Select the two exact parsed source rules for a bounded fresh corpus;
    ;; the separate forward-family suite runs all 18 unchanged rules.
    (expert-domain-install!
      (expert-domain-stage schema
        (expert-domain-read-facts "facts.kb"
          "has-temperature-2m(zero,0)\nhas-temperature-2m(warm,10.4)\nhas-temperature-2m(cold,-40)")
        temperature-rules)))
  (check (length *expert-rules*) 2)
  (expert-domain-run-inference! "2026-12-16")
  (for-each
    (lambda (sample)
      (let* ((subject (car sample))
             (f (filter (lambda (t) (and (equal? (car t) subject) (eq? (cadr t) 'has-fahrenheit-value)))
                        (expert-all-spo-facts)))
             (c (filter (lambda (t) (and (equal? (car t) subject) (eq? (cadr t) 'has-celsius-value)))
                        (expert-all-spo-facts))))
        (check (length f) 1)
        (check (< (abs (- (caddar f) (cadr sample))) 0.000001) #t)
        (check (length c) 1)
        (check (< (abs (- (caddar c) (caddr sample))) 0.000001) #t)
        (check (map (lambda (e) (expert-walk '?n e))
                    (expert-domain-query (string-append "has-celsius-value(" subject ",?n)") "2026-12-16"))
               (list (caddr sample)))))
    '(("zero" 32 0) ("warm" 50.72 10.4) ("cold" -40 -40)))
  (check (pair? (expert-justifications-for-fact '("warm" has-celsius-value 10.4))) #t)
  (expert-retract-fact "warm" 'has-temperature-2m 10.4)
  (expert-domain-run-inference! "2026-12-16")
  (check (expert-spo-match? "warm" 'has-fahrenheit-value #f) #f)
  (check (expert-spo-match? "warm" 'has-celsius-value #f) #f)
  (check (expert-working-memory-contains? "zero" 'has-celsius-value 0) #t))

(when (main-module?) (run-tests/report))
