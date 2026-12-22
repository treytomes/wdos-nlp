;;; Engine-owned state routing. No KB swapping: only the current OWNER is scoped.
;;; The legacy globals remain the default for existing Expert programs.
(define %expert-context-current (make-parameter #f))
(define %expert-context-definitions '())
(define %expert-context-state-names
  '(%expert-kb-listeners %expert-kb-fact-source
    *expert-oav-kb* *expert-spo-kb* *expert-cf-kb* *expert-base-cf-kb*
    *expert-temporal-kb* *expert-assertion-clock* *expert-recency-kb*
    *expert-cf-threshold* *expert-working-memory* %expert-kb-state-derived-intervals
    *expert-claim-kb* *expert-derived-claim-kb* *expert-claim-revision*
    *expert-core-input-revision* *expert-claim-order* %expert-core-context-source
    %expert-core-live-cache-key %expert-core-live-cache %expert-core-live-dependents
    *expert-rules* %expert-core-rules-listeners %expert-core-builtin-operators %expert-core-extension-validators
    %expert-core-extension-rule-checks %expert-core-state-fresh-counter
    %expert-backward-state-max-depth %expert-backward-state-trace-firings
    %expert-backward-state-memo-table *expert-negative-snapshot*
    *expert-inference-fact-view* *expert-inference-claim-view*
    *expert-negative-claim-snapshot* %expert-backward-extension-evaluators
    *expert-domain-schema* *expert-domain-document* *expert-domain-claims*
    %expert-explanation-state-explanation-depth-limit
    %expert-forward-state-rete-compiled-rules %expert-forward-state-rete-nodes
    %expert-forward-state-rete-alpha-memories %expert-forward-state-rete-beta-memories
    %expert-forward-state-rete-dirty-facts %expert-forward-state-rete-beta-join-count
    %expert-forward-state-activation-records %expert-forward-state-fact-activation-index
    %expert-forward-state-derived-activation-index %expert-forward-state-pending-retracted-facts
    %expert-forward-reconcile-stamp %expert-forward-reconcile-input-stamp))
(define-record-type <expert-context>
  (%expert-context-new cells state busy)
  expert-context?
  (cells %expert-context-cells %expert-context-cells!)
  (state expert-context-status %expert-context-status!)
  (busy %expert-context-busy %expert-context-busy!))
(define (%expert-context-copy x)
  (cond ((pair? x) (cons (%expert-context-copy (car x)) (%expert-context-copy (cdr x))))
        ((vector? x) (list->vector (map %expert-context-copy (vector->list x))))
        ((string? x) (string-copy x))
        ((hash-table? x)
         (let ((t (make-hash-table)))
           (hash-table-walk x (lambda (k v) (hash-table-set! t (%expert-context-copy k) (%expert-context-copy v)))) t))
        (else x)))
(define (%expert-context-register! key factory get put)
  (set! %expert-context-definitions
    (cons (list key factory get put) (alist-delete key %expert-context-definitions eq?))))
(define (%expert-context-ref key)
  (let ((owner (%expert-context-current)) (entry (assq key %expert-context-definitions)))
    (unless entry (error "Expert state declaration missing" key))
    (if owner
        (hash-table-ref (%expert-context-cells owner) key
          (lambda ()
            (let ((value ((cadr entry))))
              (hash-table-set! (%expert-context-cells owner) key value) value)))
        ((caddr entry)))))
(define (%expert-context-put! key value)
  (let ((owner (%expert-context-current)))
    (if owner (hash-table-set! (%expert-context-cells owner) key value)
        ((cadddr (assq key %expert-context-definitions)) value))))
;;; A small source macro, not an engine copy. The bodies below are still the
;;; original Expert implementation; quoted terms and diagnostic strings stay data.
(define (%expert-context-expand x)
  (cond
    ((symbol? x) (if (memq x %expert-context-state-names) (list '%expert-context-ref (list 'quote x)) x))
    ((not (pair? x)) x)
    ((eq? (car x) 'quote) x)
    ((and (eq? (car x) 'set!) (symbol? (cadr x)) (memq (cadr x) %expert-context-state-names))
     (list '%expert-context-put! (list 'quote (cadr x)) (%expert-context-expand (caddr x))))
    ((and (eq? (car x) 'define) (symbol? (cadr x)) (memq (cadr x) %expert-context-state-names))
     (let ((name (cadr x)) (value (caddr x)))
       (list 'begin x
         (list '%expert-context-register! (list 'quote name)
           (list 'lambda '() (%expert-context-expand value))
           (list 'lambda '() name)
           (list 'lambda '(value) (list 'set! name 'value))))))
    ;; Preserve procedure names and formal bindings, including dotted rest lists.
    ((and (eq? (car x) 'define) (pair? (cadr x)))
     (cons 'define (cons (cadr x) (map %expert-context-expand (cddr x)))))
    ((eq? (car x) 'lambda) (cons 'lambda (cons (cadr x) (map %expert-context-expand (cddr x)))))
    (else (cons (%expert-context-expand (car x)) (%expert-context-expand (cdr x))))))
(define-macro (expert-state-module . forms)
  (cons 'begin (map %expert-context-expand forms)))
(define (expert-context-create)
  "Fresh engine stores; copied registered hook/policy definitions, never legacy facts or caches."
  (let ((owner (%expert-context-new (make-hash-table eq?) 'ready #f)))
    (parameterize ((%expert-context-current owner))
      (for-each (lambda (entry) (%expert-context-ref (car entry))) %expert-context-definitions))
    ;; These are module registrations, not facts. A hook is trusted code, not a sandbox.
    (for-each (lambda (key)
      (let ((entry (assq key %expert-context-definitions)))
        (when entry
          (hash-table-set! (%expert-context-cells owner) key (%expert-context-copy ((caddr entry)))))))
      '(%expert-kb-listeners %expert-core-rules-listeners %expert-kb-fact-source
        %expert-core-context-source %expert-core-builtin-operators %expert-core-extension-validators
        %expert-core-extension-rule-checks %expert-backward-extension-evaluators))
    owner))
(define (expert-context-call owner thunk)
  "Exclusive explicit owner scope. Unknown failures quarantine this owner, not another context."
  (unless (and (expert-context? owner) (eq? (expert-context-status owner) 'ready)
               (not (%expert-context-busy owner)) (procedure? thunk))
    (error "Expert context unavailable, faulted, closed or busy"))
  (dynamic-wind
    (lambda () (%expert-context-busy! owner #t))
    (lambda ()
      (parameterize ((%expert-context-current owner))
        (guard (e (#t (%expert-context-status! owner 'faulted) (raise e))) (thunk))))
    (lambda () (%expert-context-busy! owner #f))))
(define (expert-context-release! owner)
  "Drop only this owner's engine state; release is allowed after a fault."
  (unless (and (expert-context? owner) (not (%expert-context-busy owner)))
    (error "Expert context is busy or invalid"))
  (%expert-context-cells! owner (make-hash-table eq?))
  (%expert-context-status! owner 'closed))
;;; Optional query accounting. Legacy queries have no new quota or status.
(define %expert-context-budget (make-parameter #f))
(define %expert-context-quota (list 'expert-context-quota))
(define %expert-context-incomplete (list 'expert-context-depth))
(define (%expert-context-charge! n)
  (let ((budget (%expert-context-budget)))
    (when budget
      (vector-set! budget 0 (+ n (vector-ref budget 0)))
      (when (> (vector-ref budget 0) (vector-ref budget 1)) (raise %expert-context-quota)))))
(define (%expert-context-results! results)
  (let ((budget (%expert-context-budget)))
    (when (and budget (> (length results) (vector-ref budget 2))) (raise %expert-context-quota)))
  results)
