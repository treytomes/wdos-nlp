;;; Independent finite oracles for predicate rejection / lazy metadata.
;;; No production import; no changed source expectations or evaluator limits.
(require 'test)
(require "../../../nlp/expert/domain/explanation.lisp")
(require "../../../nlp/expert/domain/forward.lisp")

(define (%expert-test-g2-reset)
  (expert-reset-kb)
  (expert-reset-rules))
(define (%expert-test-g2-values goal vars)
  (map (lambda (e) (map (lambda (v) (expert-walk v e)) vars))
       (expert-eval-query goal '())))
(define (%expert-test-g2-install facts rules)
  (expert-domain-install!
    (expert-domain-stage (expert-domain-read-schema "s" "")
                         (expert-domain-read-facts "f" facts)
                         (expert-domain-read-rules "r" rules))))

(define-test multi-variable-alternate-supports-and-stable-order
  (%expert-test-g2-reset)
  (expert-assert-spo 'a 'left 'b)
  (expert-assert-spo 'a 'right 'b)
  (expert-assert-spo 'c 'left 'd)
  (expert-defrule (?x answer ?y) (?x left ?y) :salience 2)
  (expert-defrule (?x answer ?y) (?x right ?y) :salience 1)
  (expert-defrule (?x unrelated ?y) (?x left ?y))
  (let ((raw (expert-eval-query* '(?x answer ?y) '() 0 '() #f)))
    (check (map (lambda (e) (list (expert-walk '?x e) (expert-walk '?y e))) raw)
           '((c d) (a b)))
    ;; Owner B groups compatible derived paths; both original supports survive.
    (check (map expert-env-supports raw) '(((c left d)) ((a right b) (a left b))))
    (check (map expert-env-cf raw) '(1.0 1.0))
    (check (length (expert-prove '(?x answer ?y) (list (cadr raw)))) 1)
    (let ((proof (car (expert-prove '(?x answer ?y) (list (cadr raw))))))
      (check (list (car proof) (car (cadr proof))
                   (length (list-ref proof 4)))
             '(consensus (a answer b) 2))))
  (expert-run-inference)
  (check (length (expert-justifications-for-fact '(a answer b))) 2)
  (check (length (expert-eval-query '(a answer b) '())) 1)
  (expert-retract-fact 'a 'left 'b)
  (expert-run-inference)
  (check (length (expert-justifications-for-fact '(a answer b))) 1)
  (check (%expert-test-g2-values '(a answer ?y) '(?y)) '((b))))

(define-test diamond-recursion-and-domain-cycle
  (%expert-test-g2-install "edge(a,b)\nedge(b,c)\nedge(a,c)"
    "path(?x,?y) => edge(?x,?y)\npath(?x,?z) => edge(?x,?y), path(?y,?z)")
  (check (sort (map (lambda (e) (list (expert-walk '?x e) (expert-walk '?y e)))
                   (expert-domain-query "path(?x,?y)" #f))
               (lambda (a b) (string<? (format #f "~S" a) (format #f "~S" b))))
         '(("a" "b") ("a" "c") ("b" "c")))
  (check (length (expert-domain-prove "path(a,c)" #f)) 1)
  (%expert-test-g2-install "seed(a,b)"
    "p(?x,?y) => q(?x,?y)\nq(?x,?y) => p(?x,?y)\nq(?x,?y) => seed(?x,?y)")
  (check (length (expert-domain-query "p(a,b)" #f)) 1)
  (check (expert-domain-query "p(a,missing)" #f) '())
  (expert-domain-assert! "seed(a,missing)")
  (check (length (expert-domain-query "p(a,missing)" #f)) 1))

(define-test nested-aggregates-and-negation
  (%expert-test-g2-reset)
  (expert-assert-spo 'a 'n 2)
  (expert-assert-spo 'b 'n 3)
  (expert-defrule (?x number ?n) (?x n ?n))
  (check (%expert-test-g2-values '(count ?total (and (?x number ?n) (> ?n 1))) '(?total)) '((2)))
  (check (%expert-test-g2-values '(sum ?total ?n (?x number ?n)) '(?total)) '((5)))
  (check (%expert-test-g2-values '(count ?outer (count ?inner (?x number ?n))) '(?outer)) '((1)))
  (check (%expert-test-g2-values '(not (a absent b)) '()) '(()))
  (expert-assert-spo 'a 'absent 'b)
  (check (expert-eval-query '(not (a absent b)) '()) '())
  (expert-retract-fact 'a 'absent 'b)
  (check (%expert-test-g2-values '(not (a absent b)) '()) '(())))

(define-test cf-windows-facts-and-rules-freshness
  (%expert-test-g2-reset)
  (expert-assert-temporal 'a 'p 'b 10 20 4/5)
  (expert-defrule (?x q ?y) (?x p ?y) :cf 1/2)
  (check (= (expert-env-cf (car (expert-query-as-of 10 '(a q b)))) 2/5) #t)
  (check (expert-query-as-of 20 '(a q b)) '())
  (check (length (expert-query-as-of 19 '(a q b))) 1)
  (expert-set-rules! '(((?x q ?y) ((?x p ?y)) 1/4 0)))
  (check (= (expert-env-cf (car (expert-query-as-of 10 '(a q b)))) 1/5) #t)
  (expert-reset-rules)
  (check (expert-query-as-of 10 '(a q b)) '())
  ;; Option2: correct the selected numeric claim; plain assertions do not
  ;; overwrite an independent timed claim.
  (expert-correct-claim 'a 'p 'b '(interval 10 20) 4/5 -4/5)
  (check (length (expert-eval-query '(not (a p b)) '())) 1)
  (expert-correct-claim 'a 'p 'b '(interval 10 20) -4/5 1/10)
  (check (expert-eval-query '(not (a p b)) '()) '()))

(define-test matching-variable-predicates-and-explicit-legacy-context-reset
  (%expert-test-g2-reset)
  (expert-assert-spo 'a 'p 1)
  (expert-defrule (?x ?predicate ?y) (?x ?predicate ?y))
  ;; Domain variant guard makes the variable-predicate identity rule finite.
  (parameterize ((*expert-query-visit-key* %expert-domain-visit-key))
    (check (length (expert-eval-query '(a p 1) '())) 1))
  (expert-reset-rules)
  (expert-defrule (?x q ?y) (?x p ?y))
  (check (length (expert-eval-query '(a q 1.0) '())) 0)
  ;; Legacy memo context is unchanged: caller resets on private policy/view/depth
  ;; changes; domain public wrappers do this automatically. Do not claim new keys.
  (expert-reset-memo)
  (parameterize ((*expert-query-unifier* %expert-domain-unify))
    (check (length (expert-eval-query '(a q 1.0) '())) 1))
  (expert-reset-memo)
  (check (length (expert-eval-query '(a q 1.0) '())) 0)
  (let ((old *expert-inference-fact-view*))
    (dynamic-wind
      (lambda () (expert-reset-memo) (set! *expert-inference-fact-view* '(((z p 2) . 3/4))))
      (lambda () (check (%expert-test-g2-values '(?x q ?y) '(?x ?y)) '((z 2))))
      (lambda () (set! *expert-inference-fact-view* old) (expert-reset-memo))))
  (check (%expert-test-g2-values '(?x q ?y) '(?x ?y)) '((a 1)))
  (let ((old %expert-backward-state-max-depth) (warnings (open-output-string))
        (old-error-port current-error-port))
    (dynamic-wind
      (lambda ()
        (expert-reset-memo)
        (set! %expert-backward-state-max-depth 0)
        (set! current-error-port (lambda () warnings)))
      (lambda ()
        (check (expert-eval-query '(a q 1) '()) '()))
      (lambda ()
        (set! current-error-port old-error-port)
        (set! %expert-backward-state-max-depth old)
        (expert-reset-memo)))
    (check (and (string-search (get-output-string warnings) "depth limit exceeded") #t) #t))
  (check (length (expert-eval-query '(a q 1) '())) 1))

(define-test calendar-and-inclusive-view-freshness
  (%expert-test-g2-install "born(a,2000-12-17)\np(a,b) @ [9:30,10:00] ~ 80%"
    "age(?x,?n) => born(?x,?d), years-since(?d,?n)\nq(?x,?y) => p(?x,?y)")
  (check (map (lambda (e) (expert-walk '?n e)) (expert-domain-query "age(a,?n)" "2026-12-16")) '(25))
  (check (map (lambda (e) (expert-walk '?n e)) (expert-domain-query "age(a,?n)" "2026-12-17")) '(26))
  (check (length (expert-domain-query "q(a,b) @ 10:00" #f)) 1)
  (check (expert-domain-query "q(a,b) @ 10:00:01" #f) '())
  (check (length (expert-domain-query "q(a,b) @ 9:30" #f)) 1)
  (check *expert-inference-fact-view* #f)
  (check (*expert-domain-as-of*) #f)
  (check (hash-table-count %expert-backward-state-memo-table) 0))

(define-test bounded-work-and-unknown-unifier-fallback
  (%expert-test-g2-reset)
  (expert-assert-spo 'a 'p 'b)
  (expert-assert-spo 'c 'unrelated 'd)
  (expert-defrule (?x q ?y) (?x p ?y))
  (expert-defrule (?x unrelated ?y) (?x p ?y))
  (let ((old expert-freshen-rule) (fresh 0))
    (dynamic-wind
      (lambda () (set! expert-freshen-rule
                   (lambda (r) (set! fresh (+ fresh 1)) (old r))))
      (lambda ()
        (check (%expert-test-g2-values '(?x q ?y) '(?x ?y)) '((a b)))
        (check fresh 1))
      (lambda () (set! expert-freshen-rule old))))
  (expert-reset-rules)
  (let ((old expert-query-fact-cf) (reads 0))
    (dynamic-wind
      (lambda () (set! expert-query-fact-cf
                   (lambda (t) (set! reads (+ reads 1)) (old t))))
      (lambda ()
        (check (%expert-test-g2-values '(?x p ?y) '(?x ?y)) '((a b)))
        (check reads 1))
      (lambda () (set! expert-query-fact-cf old))))
  (expert-reset-memo)
  (parameterize ((*expert-query-unifier*
                  (lambda (a b env)
                    (expert-unify (if (eq? a 'alias) 'p a) b env))))
    (check (%expert-test-g2-values '(?x alias ?y) '(?x ?y)) '((a b))))
  (expert-reset-memo)
  (check
    (list (%expert-test-g2-values '(?x alias ?y) '(?x ?y))
          (begin
            (expert-defrule (?x q ?y) (?x p ?y))
            ;; Unknown policies need not be compositional on standalone
            ;; predicates. Whole-head matching must still be attempted.
            (parameterize ((*expert-query-unifier*
                            (lambda (a b env)
                              (if (and (eq? a 'q) (eq? b 'q)) #f
                                  (expert-unify a b env)))))
              (length (expert-eval-query '(a q b) '()))))
          (begin
            (expert-reset-rules)
            (let ((predicate (string->symbol "")))
              (expert-assert-spo 'empty predicate 'b)
              (length (expert-eval-query (list 'empty predicate 'b) '())))))
    '(() 1 1)))

(when (main-module?) (run-tests/report))
