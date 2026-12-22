;;; Optional explicit forward entry; importing domain/init stays backward-only.
(require "../context-state.lisp")
(expert-state-module
(require "init.lisp")
(require "../forward-chaining.lisp")

(define (%expert-domain-forward-query goal env depth visited time)
  "(%expert-domain-forward-query goal env depth visited time)
Real backward built-in evaluator over retained facts only, not recursive rule
re-proving. Domain forward chaining itself supplies the explicit positive closure."
    (dynamic-wind
      expert-reset-memo
      (lambda ()
        (parameterize ((*expert-claims-facts-only* #t))
          (expert-eval-query* goal env depth visited time)))
      expert-reset-memo))

(define (expert-domain-run-inference! as-of)
  "(expert-domain-run-inference! as-of)
Explicit reconciliation at a validated calendar date (or #f for date-free rules).
Uses the domain's binding equality, numeric value matching and existential not;
keeps legacy inference policies separate. Errors do not imply whole-run rollback."
  (if (and as-of (not (%expert-domain-date as-of))) (%expert-domain-error "invalid as-of calendar date"))
  (parameterize ((*expert-domain-as-of* as-of)
                 (*expert-query-visit-key* %expert-domain-visit-key)
                 (*expert-query-unifier* %expert-domain-unify)
                 (*expert-query-symbol-predicates?* #t)
                 (*expert-forward-term-equal?* %expert-domain-value=?)
                 (*expert-forward-adapter-query* %expert-domain-forward-query)
                  (*expert-forward-conjunction-stages?* #t)
                  ;; These library-owned adapters mutate no KB data. Unknown
                  ;; caller matchers retain the full signature fallback.
                  (%expert-forward-tracked-core? #t)
                 (*expert-forward-context* as-of))
    (expert-run-inference)))
)
