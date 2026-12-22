;;; G4: real query/forward/proof paths; independent numeric oracles + explicit policy.
(require 'test)
(require "../../../nlp/expert/domain/explanation.lisp")
(require "../../../nlp/expert/domain/forward.lisp")

(define (%expert-g4-close? actual expected)
  "(%expert-g4-close? actual expected)
Comparison policy for independently captured binary results; never converts a refusal to success."
  (and (real? actual)
       (<= (abs (- actual expected)) (max 1e-12 (* (abs expected) 1e-14)))))

(define (%expert-g4-values results finite expected)
  "(%expert-g4-values results finite expected)
Checks one bound numeric answer or an empty stream, never an unbound output variable."
  (if finite
      (check (%expert-g4-close? (expert-walk '?out (car results)) expected) #t)
      (check results '())))

(define (%expert-g4-proof-value proofs finite expected)
  "(%expert-g4-proof-value proofs finite expected)
Checks actual rule proof bindings, or no proof for a failed expression."
  (if finite
      (check (%expert-g4-close? (expert-walk '?out (cadr (caddr (car proofs)))) expected) #t)
      (check proofs '())))

(define (%expert-g4-install rules)
  "(%expert-g4-install rules)
Installs a fresh marker fact and constant expression rule through normal schema validation."
  (expert-domain-install!
    (expert-domain-stage (expert-domain-read-schema "g4-schema" "")
                         (expert-domain-read-facts "g4-facts" "seed(sample,1)")
                         (expert-domain-read-rules "g4-rules" rules))))

(define (%expert-g4-case id expression finite expected unbound-rule)
  "(%expert-g4-case id expression finite expected unbound-rule)
Exercises captured expression semantics through direct constraints, rule queries,
selected/default proofs, forward inference and repeated forward/backward coexistence."
  (%expert-g4-install "")
  (let* ((question (string-append "equal(?out," expression ")"))
         (facts *expert-spo-kb*) (claims *expert-domain-claims*)
         (solutions (expert-domain-query question #f))
         (proofs (expert-domain-prove question #f solutions)))
    (check (length solutions) (if finite 1 0))
    (%expert-g4-values solutions finite expected)
    (check (eq? facts *expert-spo-kb*) #t)
    (check (eq? claims *expert-domain-claims*) #t)
    (check *expert-working-memory* '())
    (check (length proofs) (if finite 1 0))
    (if finite
        (check (car (car proofs)) 'domain-equal)
        (check (expert-domain-prove question #f) '()))
    (check *expert-working-memory* '())
    ;; A free expression operand cannot be registered as a safe rule. Its direct
    ;; query/proof above still exercises the no-binding evaluator path.
    (let ((rule (string-append "result(sample,?out) => " question)))
      (if unbound-rule
          (check-error (%expert-g4-install rule) "expression operands are unbound")
          (check (begin (%expert-g4-install rule) #t) #t)))
    (check (length *expert-rules*) (if unbound-rule 0 1))
    (let* ((results (expert-domain-query "result(sample,?out)" #f))
           (proofs (expert-domain-prove "result(sample,?out)" #f results)))
      (check (length results) (if finite 1 0))
      (%expert-g4-values results finite expected)
      (check (length proofs) (if finite 1 0))
      (%expert-g4-proof-value proofs finite expected))
    (check *expert-working-memory* '())
    (expert-domain-run-inference! #f)
    (let ((memory *expert-working-memory*))
      (check (length memory) (if finite 1 0))
      (if finite
          (check (%expert-g4-close? (caddr (car memory)) expected) #t)
          (check memory '()))
      (check (every (lambda (entry)
                      (null? (expert-query-variables (list (car entry) (cadr entry) (caddr entry)))))
                    memory) #t)
      (expert-domain-run-inference! #f)
      (check *expert-working-memory* memory))
    (let ((results (expert-domain-query "result(sample,?out)" #f)))
      (check (length results) (if finite 1 0))
      (%expert-g4-values results finite expected)
      (check (length (expert-domain-prove "result(sample,?out)" #f)) (if finite 1 0)))
    (check (filter expert-variable? (map car (if finite (car solutions) '())))
           (if finite '(?out) '()))
    (check *expert-spo-kb* '(("sample" seed 1)))))

(require "g4-vectors.lisp")
(when (main-module?) (run-tests/report))
