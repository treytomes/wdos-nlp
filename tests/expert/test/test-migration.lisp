;;; Migration-only contracts, separate from pinned source-suite expectations.
(require 'test)
(require "../../../nlp/expert/init.lisp")

;; Deliberately incompatible peer helpers, NOT a fake forward engine.
(define (%option options key default)
  "(%option options key default)
A hostile peer's named-option helper; expert KB must not call it."
  (error "peer option helper called"))
(define (%activation a b c d)
  "(%activation a b c d)
A hostile peer's four-argument helper; backward's five-argument helper is separate."
  (error "peer activation helper called"))

(define (%expert-test-migration-reset)
  "(%expert-test-migration-reset)
Empties the shared stores through their public mutation hooks."
  (expert-reset-kb)
  (expert-reset-rules))

(define-test import-is-quiet-and-empty
  (check *expert-spo-kb* '())
  (check *expert-oav-kb* '())
  (check *expert-working-memory* '())
  (check *expert-rules* '())
  (check (guard (e (#t 'unloaded)) expert-run-inference) 'unloaded))

(define-test repeated-import-keeps-stores-hooks-and-memo
  (%expert-test-migration-reset)
  (expert-assert-spo 'a 'p 'b)
  (expert-eval-query '(a p ?x) '())
  (let ((facts *expert-spo-kb*)
        (listeners %expert-kb-listeners)
        (memo %expert-backward-state-memo-table))
    (require "../../../nlp/expert/init.lisp")
    (require "../../../nlp/expert/backward-chaining.lisp")
    (require "../../../nlp/expert/knowledge-base.lisp")
    (check (eq? facts *expert-spo-kb*) #t)
    (check (eq? listeners %expert-kb-listeners) #t)
    (check (eq? memo %expert-backward-state-memo-table) #t))
  (expert-retract-fact 'a 'p 'b)
  (check (expert-eval-query '(a p ?x) '()) '()))

(define-test mapped-macro-captures-owner-helper-not-lexical-peer
  (%expert-test-migration-reset)
  (expert-assert-spo 'a 'p 'b)
  (let ((%expert-core-internal-register-rule! (lambda args (error "lexical peer called")))
        (old 'peer))
    (expert-defrule (?x q ?y) (?x p ?y) :cf 0.8 :salience 3))
  (check (length *expert-rules*) 1)
  (check (expert-walk '?y (car (expert-eval-query '(a q ?y) '()))) 'b)
  (check (expert-env-cf (car (expert-eval-query '(a q b) '()))) 0.8)
  (check (expert-rule-salience (car *expert-rules*)) 3))

(define-test peer-private-helpers-do-not-change-options-or-activation
  (%expert-test-migration-reset)
  (expert-assert-spo 'a 'p 'b 0.7)
  (expert-defrule (?x q ?y) (?x p ?y))
  (check (expert-fact-cf 'a 'p 'b) 0.7)
  (check (expert-env-cf (car (expert-eval-query '(a q b) '()))) 0.7)
  (check (length (%expert-backward-activation '() 0 0 1 2)) 6))

(define-test datum-names-are-not-binding-names
  (%expert-test-migration-reset)
  (expert-assert-spo 'walk 'inherits? 'variable?)
  (check (car *expert-spo-kb*) '(walk inherits? variable?))
  (check (length (expert-eval-query '(walk inherits? variable?) '())) 1)
  (check (expert-walk '?x (car (expert-eval-query '(?x inherits? variable?) '()))) 'walk))

(define-test public-setter-and-rule-hook-invalidate-failed-query
  (%expert-test-migration-reset)
  (expert-assert-spo 'a 'p 'b)
  (check (expert-eval-query '(a q b) '()) '())
  (expert-set-rules! '(((?x q ?y) ((?x p ?y)) 1.0 0)))
  (check (length (expert-eval-query '(a q b) '())) 1)
  (expert-set-rules! '())
  (check (expert-eval-query '(a q b) '()) '()))

(define-test cf-and-temporal-mutations-invalidate-memo
  (%expert-test-migration-reset)
  (expert-assert-temporal 'a 'p 'b 10 20 0.8)
  (check (expert-query-as-of 25 '(a p b)) '())
  (expert-assert-temporal 'a 'p 'b 20 30 0.8)
  (check (length (expert-query-as-of 25 '(a p b))) 1)
  ;; Owner Option2: correct each identified window, never a triple-wide CF family.
  (expert-correct-claim 'a 'p 'b '(interval 10 20) 0.8 -0.8)
  (expert-correct-claim 'a 'p 'b '(interval 20 30) 0.8 -0.8)
  (check (expert-eval-query '(a p b) '()) '())
  ;; Signed evidence/pruning remains covered; a later plain weak claim is separate.
  (check (expert-env-cf (car (expert-eval-query '(not (a p b)) '()))) 0.8)
  (expert-assert-spo 'a 'p 'b 0.1)
  (check (expert-eval-query '(not (a p b)) '()) '()))

(define-test freshening-and-supports-retain-user-origin
  (%expert-test-migration-reset)
  (expert-assert-spo 'a 'p 'b)
  (expert-defrule (?parent q ?child) (?parent p ?child))
  (let* ((fresh (expert-freshen-rule (car *expert-rules*)))
         (internal (car (expert-eval-query* '(a q ?answer) '() 0 '() #f))))
    (check (expert-variable-origin (caar fresh)) '?parent)
    (check (expert-env-supports internal) '((a p b)))
    (check (assoc '*supports* (expert-public-env internal)) #f)
    (check (expert-unify '?answer '(?answer) '()) #f)))

(define-test half-open-and-explicitly-unbounded-endpoints
  (%expert-test-migration-reset)
  (expert-assert-temporal 'a 'p 'left #f 10)
  (expert-assert-temporal 'a 'p 'right 10 #f)
  (expert-assert-temporal 'b 'p 'always #f #f)
  (expert-assert-temporal 'c 'p 'finite 10 20)
  (check (map (lambda (env) (expert-walk '?side env))
              (expert-query-as-of -100 '(a p ?side))) '(left))
  (check (map (lambda (env) (expert-walk '?side env))
              (expert-query-as-of 10 '(a p ?side))) '(right))
  (check (length (expert-query-as-of -100 '(b p always))) 1)
  (check (length (expert-query-as-of 10 '(c p finite))) 1)
  (check (expert-query-as-of 20 '(c p finite)) '()))

(define-test tracing-macro-unwinds-its-global-switch
  (%expert-test-migration-reset)
  (expert-trace-off)
  (check (guard (e (#t 'caught))
           (let ((old 'peer) (%expert-backward-state-trace-firings 'peer))
             (expert-with-tracing (error "finite tracing unwind")))) 'caught)
  (check %expert-backward-state-trace-firings #f))

(define-test backward-family-never-installs-derived-facts
  (%expert-test-migration-reset)
  (expert-load-family-data)
  (let ((base *expert-spo-kb*) (derived *expert-working-memory*))
    (check (sort (map (lambda (env) (symbol->string (expert-walk '?child env)))
                      (expert-eval-query '(?child has-parent parent-b) '())) string<?)
           '("child-b1" "child-b2" "child-b3" "child-b4"))
    (check (pair? (expert-eval-query '(child-b1 has-uncle parent-a) '())) #t)
    (check (eq? base *expert-spo-kb*) #t)
    (check (eq? derived *expert-working-memory*) #t)
    (check *expert-working-memory* '())
    (check (guard (e (#t 'unloaded)) expert-run-inference) 'unloaded)))

(when (main-module?) (run-tests/report))
