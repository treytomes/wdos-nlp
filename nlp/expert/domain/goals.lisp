;;; Domain-only constraint semantics. Legacy equal/not remain unchanged.
(require "../context-state.lisp")
(expert-state-module
(require "schema.lisp")
(require "../backward-chaining.lisp")

(define *expert-domain-as-of* (make-parameter #f))
(define (%expert-domain-walk term env)
  "(%expert-domain-walk term env) Bounded alias traversal; refuses cyclic caller environments."
  (let loop ((value term) (seen '()))
    (let ((binding (and (symbol? value) (assoc value env))))
      (if binding
          (begin
            (if (or (memq value seen) (>= (length seen) %expert-domain-token-limit))
                (%expert-domain-error "cyclic or oversized binding chain"))
            (loop (cdr binding) (cons value seen)))
          value))))
(define (%expert-domain-expression? term)
  "(%expert-domain-expression? term) Private tagged expression, never host evaluation."
  (and (pair? term) (eq? (car term) 'domain-expression)))
(define (%expert-domain-round value places)
  "(%expert-domain-round value places)
Explicit target rounding: half away from zero, integral places -12..12; unsupported places fail."
  (and (integer? places) (>= places -12) (<= places 12)
       (let* ((scale (expt 10 places)) (scaled (* value scale))
              (magnitude (floor (+ (abs scaled) 1/2))))
         (/ (if (< scaled 0) (- magnitude) magnitude) scale))))
(define (%expert-domain-value term env depth)
  "(%expert-domain-value term env depth)
Returns (value), even for false text; #f means no value. Variables may remain free outside expressions."
  (if (> depth %expert-domain-depth-limit) #f
      (let ((term (%expert-domain-walk term env)))
        (if (not (%expert-domain-expression? term)) (list term)
            (let ((a (%expert-domain-value (caddr term) env (+ depth 1)))
                  (b (%expert-domain-value (cadddr term) env (+ depth 1))))
              (and a b (real? (car a)) (real? (car b))
                   (let* ((x (car a)) (y (car b))
                          (value (case (cadr term)
                                   ((add) (+ x y)) ((subtract) (- x y)) ((multiply) (* x y))
                                   ((divide) (and (not (= y 0)) (/ x y)))
                                   ((round) (%expert-domain-round x y))
                                   (else #f))))
                     (and value (= value value) (<= (abs value) 1e100) (list value)))))))))
(define (expert-domain-equal-env left right env)
  "(expert-domain-equal-env left right env)
Binding equality with existing structural unification/occurs safety; #f on unresolved expressions."
  (let ((a (%expert-domain-value left env 0)) (b (%expert-domain-value right env 0)))
    (for-each (lambda (binding) (%expert-domain-walk (car binding) env)) env)
    (and a b (%expert-domain-unify (car a) (car b) env))))
(define (%expert-domain-unify left right env)
  "(%expert-domain-unify left right env)
Domain numeric equality compares value, with legacy occurs-safe binding and structural recursion."
  (%expert-context-charge! 1)
  (let ((a (%expert-domain-walk left env)) (b (%expert-domain-walk right env)))
    (cond ((and (real? a) (real? b) (= a b)) env)
          ((equal? a b) env)
          ((expert-variable? a) (%expert-core-bind a b env))
          ((expert-variable? b) (%expert-core-bind b a env))
          ((and (pair? a) (pair? b))
           (let ((next (%expert-domain-unify (car a) (car b) env)))
             (and next (%expert-domain-unify (cdr a) (cdr b) next))))
          (else #f))))
(define (%expert-domain-value=? a b)
  "(%expert-domain-value=? a b) Structural domain value equality, never unification of free variables."
  (cond ((and (real? a) (real? b)) (= a b))
        ((and (pair? a) (pair? b))
         (and (%expert-domain-value=? (car a) (car b)) (%expert-domain-value=? (cdr a) (cdr b))))
         (else (equal? a b))))
(define %expert-domain-distinct-value-equality %expert-domain-value=?)
(define %expert-domain-distinct-index-limit 4096)
(define (%expert-domain-distinct-scalar? value)
  "Only scalars whose domain value equality is exactly equal?, without numeric normalization."
  (or (string? value) (symbol? value) (boolean? value)))
(define (%expert-domain-distinct-keyed keyed)
  "Existing final first-result selection, indexed only for bounded exact scalar keys.
Numeric/nested values and overridden comparison retain the original full comparator."
  (if (and (eq? %expert-domain-value=? %expert-domain-distinct-value-equality)
           (<= (length keyed) %expert-domain-distinct-index-limit)
           (every (lambda (entry) (every %expert-domain-distinct-scalar? (car entry))) keyed))
      (let ((seen (make-hash-table)))
        (filter-map
          (lambda (entry)
            (if (hash-table-contains? seen (car entry)) #f
                (begin (hash-table-set! seen (car entry) #t) (cdr entry))))
          keyed))
      (map cdr (delete-duplicates keyed
                 (lambda (a b) (%expert-domain-value=? (car a) (car b)))))))
(define (%expert-domain-distinct vars results)
  "(%expert-domain-distinct vars results) Distinct domain answers, independent of support paths and numeric exactness."
  (if (any (lambda (e) (assq '*claim-answer* e)) results)
      (map cdr (delete-duplicates
        (map (lambda (e) (cons (list (map (lambda (v) (expert-walk v e)) vars)
           (let ((a (assq '*claim-answer* e))) (and a (%expert-core-carrier-id (cdr a))))
           (map %expert-core-claim-id (%expert-core-proof-supports e))) e)) results)
        (lambda (a b)
          (let ((left (car a)) (right (car b)))
            (and (%expert-domain-value=? (car left) (car right))
                 (if (and (cadr left) (cadr right))
                     (%expert-core-carrier-id=? (cadr left) (cadr right))
                     (equal? (cadr left) (cadr right)))
                 (%expert-domain-value=? (caddr left) (caddr right)))))))
  (if (null? vars) (if (null? results) '() (list (car results)))
      (%expert-domain-distinct-keyed
        (map (lambda (env) (cons (map (lambda (v) (expert-walk v env)) vars) env)) results)))))
(define (expert-domain-years-since date as-of)
  "(expert-domain-years-since date as-of)
Whole Gregorian years, birthday subtraction (Feb 29 matures Mar 1 in nonleap years), future dates fail."
  (let ((birth (%expert-domain-date-loose date)) (today (%expert-domain-date as-of)))
    (and birth today
         (let ((years (- (car today) (car birth)
                         (if (or (< (cadr today) (cadr birth))
                                 (and (= (cadr today) (cadr birth)) (< (caddr today) (caddr birth)))) 1 0))))
           (and (>= years 0) years)))))
(define (%expert-domain-constraint-env goal env)
  "(%expert-domain-constraint-env goal env)
Pure constraint adapter, reusable by future forward evaluator; returns env or #f."
  (let ((op (car goal)))
    (if (eq? op 'domain-equal) (expert-domain-equal-env (cadr goal) (caddr goal) env)
        (let ((a (%expert-domain-value (cadr goal) env 0)) (b (%expert-domain-value (caddr goal) env 0)))
          (and a b
               (let ((x (car a)) (y (car b)))
                 (case op
                   ((domain-years-since)
                    (if (not (*expert-domain-as-of*)) (%expert-domain-error "years-since requires explicit as-of calendar date"))
                    (let ((years (expert-domain-years-since x (*expert-domain-as-of*))))
                      (and years (or (expert-variable? y) (real? y)) (%expert-domain-unify y years env))))
                   ((domain-not-equal) (and (not (expert-variable? x)) (not (expert-variable? y)) (not (%expert-domain-unify x y '())) env))
                   (else
                    (and (real? x) (real? y)
                         (case op ((domain-less) (< x y)) ((domain-less-equal) (<= x y))
                               ((domain-greater) (> x y)) ((domain-greater-equal) (>= x y)) (else #f))
                         env)))))))))
(define (%expert-domain-eval-constraint goal env depth visited time)
  "(%expert-domain-eval-constraint goal env depth visited time) Shared pure constraint -> solutions."
  (let ((result (%expert-domain-constraint-env goal env))) (if result (list result) '())))
(define (%expert-domain-eval-not goal env depth visited time)
  "(%expert-domain-eval-not goal env depth visited time)
Existential local search; return ONLY incoming bindings. Does not change legacy negation/CF."
   ;; During explicit forward closure the snapshot is already closed: do not
   ;; re-prove its absent facts against the live rule base. Backward-only is unchanged.
   (if (null? (%expert-backward-goal-solutions (cadr goal) env depth visited time)) (list env) '()))

;; Common validator registration preserves operator classification in tracing and future proofs.
;; Domain admission below adds alias-aware head safety; these validators cannot make legacy not permissive.
(define (%expert-domain-validate-constraint goal bound)
  "(%expert-domain-validate-constraint goal bound) Common shape/binding validator for domain tags."
  (%expert-core-require-arity! goal 2 "domain constraint requires two fields")
  (case (car goal)
    ((domain-equal) (expert-query-variables (cdr goal)))
    ((domain-years-since)
     (%expert-core-require-bound! (expert-query-variables (cadr goal)) bound "years-since date is unbound" goal)
     (expert-query-variables (caddr goal)))
    (else
     (%expert-core-require-bound! (expert-query-variables (cdr goal)) bound "domain comparison is unbound" goal)
     '())))
(define (%expert-domain-validate-not goal bound)
  "(%expert-domain-validate-not goal bound) Domain existential subgoal validates locally, binds nothing outside."
  (%expert-core-require-arity! goal 1 "domain not requires one subgoal")
  (%expert-core-internal-validate-rule-goal! (cadr goal) bound)
  '())
(for-each
  (lambda (operator)
    (expert-register-goal-validator! operator %expert-domain-validate-constraint)
    (expert-register-backward-goal! operator %expert-domain-eval-constraint))
  (map cdr %expert-domain-goal-names))
(expert-register-goal-validator! 'domain-not %expert-domain-validate-not)
(expert-register-backward-goal! 'domain-not %expert-domain-eval-not)

;;; Abstract binding environment: aliases are real unification links; known values a private marker.
(define (%expert-domain-known? term env)
  "(%expert-domain-known? term env) All variables of term resolve in abstract env."
  (every (lambda (v) (not (expert-variable? (expert-walk v env)))) (expert-query-variables term)))
(define (%expert-domain-mark vars env)
  "(%expert-domain-mark vars env) Resolves free aliases together to an abstract known value."
  (fold (lambda (v e) (let ((walked (expert-walk v e)))
                        (if (expert-variable? walked) (expert-unify walked '*domain-known* e) e))) env vars))
(define (%expert-domain-safety goal env)
  "(%expert-domain-safety goal env)
Alias-aware ordered safety; negated locals never escape, or retains only guaranteed bindings."
  (case (car goal)
    ((and) (fold (lambda (g e) (%expert-domain-safety g e)) env (cdr goal)))
    ((or)
     (let ((branches (map (lambda (g) (%expert-domain-safety g env)) (cdr goal))))
       (%expert-domain-mark
         (filter (lambda (v) (every (lambda (e) (%expert-domain-known? v e)) branches))
                 (expert-query-variables goal)) env)))
    ((domain-not) (%expert-domain-safety (cadr goal) env) env)
    ((domain-equal)
     (let ((a (cadr goal)) (b (caddr goal)))
       (if (or (and (%expert-domain-expression? a) (not (%expert-domain-known? a env)))
               (and (%expert-domain-expression? b) (not (%expert-domain-known? b env))))
           (%expert-domain-error "equality expression operands are unbound"))
       (cond ((and (expert-variable? (expert-walk a env)) (expert-variable? (expert-walk b env)))
              (expert-unify a b env))
             ((%expert-domain-known? a env) (%expert-domain-mark (expert-query-variables b) env))
             ((%expert-domain-known? b env) (%expert-domain-mark (expert-query-variables a) env))
             (else (%expert-domain-error "equality expression operands are unbound")))))
    ((domain-years-since)
     (if (not (%expert-domain-known? (cadr goal) env)) (%expert-domain-error "years-since date is unbound"))
     (%expert-domain-mark (expert-query-variables (caddr goal)) env))
    ((domain-not-equal domain-less domain-less-equal domain-greater domain-greater-equal)
     (if (not (%expert-domain-known? (cdr goal) env)) (%expert-domain-error "comparison operands are unbound"))
     env)
    (else (%expert-domain-mark (expert-query-variables goal) env))))
(define (%expert-domain-validate-rule! rule)
  "(%expert-domain-validate-rule! rule) Shapes, common validator, and alias-aware head safety."
  (expert-validate-rule! (car rule) (cadr rule) (caddr rule) (cadddr rule))
  (let ((env (fold (lambda (g e) (%expert-domain-safety g e)) '() (cadr rule))))
    (if (not (%expert-domain-known? (car rule) env)) (%expert-domain-error "rule head contains unbound variable"))))
(define (%expert-domain-tagged? term)
  "(%expert-domain-tagged? term) True only for rules containing distinct domain goal tags."
  (and (pair? term)
       (or (memq (car term) (cons 'domain-not (map cdr %expert-domain-goal-names)))
           (%expert-domain-tagged? (car term)) (%expert-domain-tagged? (cdr term)))))
(define (%expert-domain-rule-check head body cf salience)
  "(%expert-domain-rule-check head body cf salience)
Common rule registration cannot bypass alias-aware safety; unrelated Lisp rules are untouched."
  (if (%expert-domain-tagged? body)
      (let ((env (fold (lambda (g e) (%expert-domain-safety g e)) '() body)))
        (if (not (%expert-domain-known? head env)) (%expert-domain-error "rule head contains unbound variable")))))
(expert-register-rule-check! %expert-domain-rule-check)

(define (%expert-domain-visit-key pattern env time)
  "(%expert-domain-visit-key pattern env time)
Variant branch-cycle guard for domain questions; normalizes free variables positionally.
Not tabling or a claim of complete left-recursive logic programming."
  (let ((mapping '()) (counter 0))
    (letrec ((normalize
              (lambda (term)
                (let ((value (expert-walk term env)))
                  (cond ((expert-variable? value)
                         (let ((entry (assoc value mapping)))
                           (if entry (cdr entry)
                               (let ((key (list 'domain-free counter)))
                                 (set! counter (+ counter 1))
                                 (set! mapping (cons (cons value key) mapping))
                                 key))))
                        ((pair? value) (cons (normalize (car value)) (normalize (cdr value))))
                        (else value))))))
      (list (normalize pattern) time))))
)
