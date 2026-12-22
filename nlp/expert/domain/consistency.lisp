;;; Cross-file rule/schema consistency, separate from binding safety.
(require "../context-state.lisp")
(expert-state-module
(require "goals.lisp")

(define (%expert-domain-compatible-types? a b)
  "(%expert-domain-compatible-types? a b) Nonempty intersection of field value types."
  (let ((a (%expert-domain-plain-type a)) (b (%expert-domain-plain-type b)))
    (cond ((equal? a b) #t)
          ((eq? a 'text) (not (eq? b 'number)))
          ((eq? b 'text) (not (eq? a 'number)))
          ((and (pair? a) (eq? (car a) 'enum))
           (any (lambda (v) (%expert-domain-fits? v b #f)) (cdr a)))
          ((and (pair? b) (eq? (car b) 'enum))
           (any (lambda (v) (%expert-domain-fits? v a #f)) (cdr b)))
          (else #f))))
(define (%expert-domain-paths goal)
  "(%expert-domain-paths goal) Ordered alternative paths, bounded to 256; negation remains a scoped node."
  (let ((paths
          (case (car goal)
            ((or) (append-map %expert-domain-paths (cdr goal)))
            ((and)
             (fold (lambda (g paths)
                     (let ((next (append-map (lambda (path) (map (lambda (tail) (append path tail)) (%expert-domain-paths g))) paths)))
                       (if (> (length next) 256) (%expert-domain-error "rule alternative limit"))
                       next)) (list '()) (cdr goal)))
            (else (list (list goal))))))
    (if (> (length paths) 256) (%expert-domain-error "rule alternative limit"))
    paths))
(define (%expert-domain-type-restrictions types goal)
  "(%expert-domain-type-restrictions types goal) Variable field restrictions; constraints stay built-ins."
  (let ((op (car goal)))
    (cond
      ((memq op '(domain-less domain-less-equal domain-greater domain-greater-equal))
       (map (lambda (v) (list v 'number)) (expert-query-variables (cdr goal))))
      ((eq? op 'domain-years-since)
       (append (map (lambda (v) (list v 'date)) (expert-query-variables (cadr goal)))
               (map (lambda (v) (list v 'number)) (expert-query-variables (caddr goal)))))
      ((eq? op 'domain-equal)
       (append-map (lambda (term)
                     (if (%expert-domain-expression? term)
                         (map (lambda (v) (list v 'number)) (expert-query-variables term)) '()))
                   (cdr goal)))
      ((expert-builtin-goal? goal) '())
      (else
       (let ((type (assoc (cadr goal) types)))
         (if type
             (append (if (expert-variable? (car goal)) (list (list (car goal) (cadr type))) '())
                     (if (expert-variable? (caddr goal)) (list (list (caddr goal) (caddr type))) '()))
             '()))))))
(define (%expert-domain-check-type-path! types path inherited)
  "(%expert-domain-check-type-path! types path inherited)
Checks aliases against all field types in one alternative; not's locals are independent."
  (let ((aliases '()) (restrictions inherited))
    (for-each
      (lambda (goal)
        (if (and (eq? (car goal) 'domain-equal)
                 (expert-variable? (cadr goal)) (expert-variable? (caddr goal)))
            (set! aliases (expert-unify (cadr goal) (caddr goal) aliases)))
        (set! restrictions (append restrictions (%expert-domain-type-restrictions types goal))))
      path)
    (for-each
      (lambda (restriction)
        (for-each
          (lambda (other)
            (if (and (eq? (expert-walk (car restriction) aliases) (expert-walk (car other) aliases))
                     (not (%expert-domain-compatible-types? (cadr restriction) (cadr other))))
                (%expert-domain-error "rule variable has incompatible schema field types")))
          restrictions))
      restrictions)
    (for-each
      (lambda (goal)
        (if (eq? (car goal) 'domain-equal)
            (for-each
              (lambda (sides)
                (let ((variable (car sides)) (value (cadr sides)))
                  (if (and (expert-variable? variable) (not (expert-variable? value)) (not (pair? value)))
                      (for-each
                        (lambda (restriction)
                          (if (and (eq? (expert-walk variable aliases) (expert-walk (car restriction) aliases))
                                   (not (%expert-domain-fits? value (cadr restriction) #f)))
                              (%expert-domain-error "equality literal contradicts schema field type")))
                        restrictions))))
              (list (cdr goal) (reverse (cdr goal))))))
      path)
    (for-each
      (lambda (goal)
        (if (eq? (car goal) 'domain-not)
            (for-each (lambda (local) (%expert-domain-check-type-path! types local restrictions))
                      (%expert-domain-paths (cadr goal)))))
      path)))
(define (%expert-domain-rule-types! types rule)
  "(%expert-domain-rule-types! types rule) Consistency in every alternative including existential scopes."
  (for-each (lambda (path) (%expert-domain-check-type-path! types path '()))
            (%expert-domain-paths (cons 'and (cons (car rule) (cadr rule))))))
)
