;;; Actual proof/trace/missing adapters, using the same domain question policy.
(require "../context-state.lisp")
(expert-state-module
(require "writer.lisp")
(require "../explanation.lisp")

(define (expert-domain-prove text as-of . solutions)
  "(expert-domain-prove text as-of [selected-solutions]) Real proof search; supplied solutions skip top-level querying. @ variable selects direct authored base claims, not invented rule windows."
  (%expert-domain-question text as-of
    (lambda (goal at)
      (if (and at (expert-variable? at))
          (let ((selected (if (null? solutions) (expert-domain-query text as-of) (car solutions))))
             (parameterize ((*expert-proof-groups?* #t))
               (expert-prove goal selected)))
           (parameterize
         ((*expert-proof-groups?* #t)
          (*expert-proof-facts* (lambda () (filter (lambda (f) (member f *expert-spo-kb*)) (expert-query-facts))))
          (*expert-proof-fact-node*
           (lambda (triple env)
             (list 'fact triple
                     (cons 'claims (let ((selected (filter (lambda (claim)
                       (%expert-domain-value=? triple (car claim))) (expert-env-claims env))))
                       (if (pair? selected) selected (map %expert-core-data (%expert-core-base triple)))))))))
         (expert-prove goal (if (null? solutions) (expert-eval-query goal '()) (car solutions))))))))
(define (%expert-domain-historical-variable-proof selected goal at)
             (filter-map
              (lambda (env)
                (let* ((triple (expert-walk-term goal env)) (stamp (expert-walk at env))
                       (claims (filter (lambda (claim)
                                         (and (%expert-domain-value=? triple (car claim)) (equal? stamp (cadr claim))))
                                       (%expert-domain-live-claims))))
                  (and (pair? claims) (list 'fact triple (cons 'claims claims)))))
               (%expert-domain-distinct (append (expert-query-variables goal) (list at)) selected)))
(define (expert-domain-explain text as-of)
  "(expert-domain-explain text as-of) Real textual trace with scoped calendar/constraint/binding semantics."
  (%expert-domain-question text as-of
    (lambda (goal at)
      (if (and at (expert-variable? at)) (%expert-domain-error "written-at variable trace is not supported"))
      (expert-explain goal))))
(define (expert-domain-missing-facts text as-of)
  "(expert-domain-missing-facts text as-of) Constraints and existential not remain built-ins, never missing fact predicates."
  (%expert-domain-question text as-of
    (lambda (goal at)
      (if (and at (expert-variable? at)) (%expert-domain-error "written-at variable missing report is not supported"))
      (expert-missing-facts goal))))
)
