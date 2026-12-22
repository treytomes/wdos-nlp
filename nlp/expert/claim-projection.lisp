(require "context-state.lisp")
(expert-state-module
;;; Explicit logical grouping; the ordinary matcher remains evidence-selecting.
;;; Loaded by backward-chaining after its evaluator and the core are defined.
(define (expert-projection-bindings row) (car row))
(define (expert-projection-claims row) (cadr row))
(define (expert-projection-supports row) (caddr row))
(define (expert-projection-evidence row) (cadddr row))
(define (expert-project-solutions pattern results . comparisons)
  "Group logical bindings explicitly, retaining every input evidence row and selected claim/support."
  (let ((vars (expert-query-variables pattern))
        (same? (if (null? comparisons) equal? (car comparisons))) (groups '()))
    (when (> (length results) 128) (error "logical projection evidence limit"))
    (for-each (lambda (env)
      (let* ((key (map (lambda (v) (expert-walk v env)) vars))
             (old (find (lambda (entry) (same? key (car entry))) groups)))
        (if old (set-cdr! old (append (cdr old) (list env)))
            (set! groups (append groups (list (cons key (list env)))))))) results)
    (map (lambda (group)
      (let ((evidence (cdr group)))
        (list (map (lambda (v) (cons v (expert-walk v (car evidence)))) vars)
          (delete-duplicates (filter-map (lambda (env)
            (and (not (expert-builtin-goal? pattern)) (= (length pattern) 3)
                 (expert-env-answer-claim env (expert-walk-term pattern env)))) evidence) %expert-core-same-data?)
          (delete-duplicates (append-map expert-env-claim-supports evidence))
          (%expert-core-copy evidence)))) groups)))
(define (expert-query-projected pattern env . times)
  "Logical values once, with accessible actual claim evidence; not an aggregate truth-policy change."
  (expert-project-solutions pattern
    (expert-eval-query* pattern env 0 '() (if (null? times) (*expert-current-time*) (car times)))))
(define (expert-class-projected subject . times)
  "All logical has-class values with every actual supporting claim attached; legacy instance-class remains a scalar structural selector."
  (apply expert-query-projected (append (list (list subject 'has-class '?class) '()) times)))
)
