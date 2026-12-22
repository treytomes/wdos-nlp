;;; M0 observation adapter; trusted, dedicated fresh VM, not an owned session.
(require "../nlp/expert/domain/forward.lisp")

(define (pet-observe-level! predicate value)
  "Replace one pet hunger/energy reading. Does not infer or choose a goal.
Values are exact integers in 0..100. Trusted hooks may fail after effects;
this operation does not promise rollback. Source metadata is deferred."
  (unless (and (memq predicate '(hunger energy))
               (integer? value) (exact? value) (<= 0 value 100))
    (error "pet observation requires hunger/energy and exact level 0..100"))
  ;; Validate all input before removal. This prototype controls only the fixed
  ;; pet subject's current untimed readings; it never clears the whole KB.
  (let ((old (filter (lambda (claim)
                      (let ((triple (car claim)))
                        (and (equal? (car triple) "pet")
                             (eq? (cadr triple) predicate))))
                    (expert-base-claims))))
    (if (and (= (length old) 1)
             (equal? (car old) (list (list "pet" predicate value) #f 1 #f)))
        #f
        (begin
          (for-each (lambda (claim)
                      (apply expert-retract-claim (append (car claim) (cdr claim))))
                    old)
          ;; Use authoritative core claims for changing readings. The legacy
          ;; domain assertion wrapper's compatibility list is not reconciled
          ;; by direct core retraction; mixing those mutation paths falsely
          ;; reports a unique-field clash. The fixed schema/types are checked
          ;; above; domain queries/forward rules read authoritative core facts.
          (expert-assert-claim "pet" predicate value #f 1 #f)
          #t))))
