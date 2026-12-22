(require 'test)
(require "../../../nlp/expert/forward-chaining.lisp")

(define (%expert-test-recovery-seed)
  (expert-reset-kb)
  (expert-reset-rules)
  (expert-assert-spo 'a 'p 'b)
  (expert-assert-spo 'b 'p 'c)
  (expert-defrule (?x q ?y) (?x p ?y))
  (expert-defrule (?x r ?z) (?x q ?y) (?y p ?z)))

(define (%expert-test-recovery-state)
  (list (sort (expert-all-spo-facts)
              (lambda (a b) (string<? (format #f "~S" a) (format #f "~S" b))))
        (map (lambda (t) (apply expert-fact-cf t)) '((a q b) (b q c) (a r c)))
        (map (lambda (t) (length (expert-justifications-for-fact t)))
             '((a q b) (b q c) (a r c)))))

(define-test recovery-after-owned-mutation-boundaries
  ;; Inject AFTER real mutations, not before an empty no-op. Restore procedures
  ;; before reset: a failing callback is not safe to invoke during recovery.
  (for-each
    (lambda (boundary)
      (%expert-test-recovery-seed)
      (let ((old-assert %expert-forward-internal-recompute-derived-fact!)
            (old-notify %expert-kb-notify)
            (old-record %expert-forward-internal-reconcile-activation-set!))
        (dynamic-wind
          (lambda ()
            (case boundary
              ((derived)
               (set! %expert-forward-internal-recompute-derived-fact!
                 (lambda args (apply old-assert args) (error "phase6 injected"))))
              ((notification)
               (set! %expert-kb-notify
                 (lambda args (apply old-notify args) (error "phase6 injected"))))
              ((activation)
               (set! %expert-forward-internal-reconcile-activation-set!
                 (lambda args (apply old-record args) (error "phase6 injected"))))))
          (lambda () (check-error (expert-run-inference) "phase6 injected"))
          (lambda ()
            (set! %expert-forward-internal-recompute-derived-fact! old-assert)
            (set! %expert-kb-notify old-notify)
            (set! %expert-forward-internal-reconcile-activation-set! old-record))))
      (check *expert-negative-snapshot* #f)
      (check *expert-inference-fact-view* #f)
      ;; Existing public recovery contract: discard owned derived graph,
      ;; rebuild from retained authored facts/rules. NOT rollback.
      (expert-reset-derived-state)
      (check *expert-working-memory* '())
      (check %expert-forward-state-activation-records '())
      (check (hash-table-count %expert-backward-state-memo-table) 0)
      (expert-run-inference)
      (let ((recovered (%expert-test-recovery-state)))
        (check (car recovered) '((a p b) (a q b) (a r c) (b p c) (b q c)))
        (check (every (lambda (cf) (= cf 1)) (cadr recovered)) #t)
        (check (caddr recovered) '(1 1 1))
        (%expert-test-recovery-seed)
        (expert-run-inference)
        (check (%expert-test-recovery-state) recovered)))
    '(derived notification activation)))

(define-test external-effects-and-aliases-are-not-rollback
  (%expert-test-recovery-seed)
  (let ((alias *expert-spo-kb*) (effects '()) (old %expert-kb-notify))
    (dynamic-wind
      (lambda ()
        (set! %expert-kb-notify
          (lambda args
            (apply old args)
            (set! effects (cons 'external effects))
            (error "external injection"))))
      (lambda () (check-error (expert-run-inference) "external injection"))
      (lambda () (set! %expert-kb-notify old)))
    (expert-reset-derived-state)
    (expert-run-inference)
    (check (eq? alias *expert-spo-kb*) #t)
    (check effects '(external))))

(when (main-module?) (run-tests/report))
