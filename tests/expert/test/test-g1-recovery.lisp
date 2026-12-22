;;; G1: owned mutation-family recovery, not a transaction or signal guarantee.
(require 'test)
(require "../../../nlp/expert/forward-chaining.lisp")

(define (%expert-g1-sort values)
  "(%expert-g1-sort values)
Sorts copied evidence by printed value, never mutating an engine list."
  (sort values (lambda (a b) (string<? (format #f "~S" a) (format #f "~S" b)))))

(define (%expert-g1-table table)
  "(%expert-g1-table table)
Canonicalizes index membership independently of insertion order."
  (%expert-g1-sort
    (map (lambda (entry) (cons (car entry) (%expert-g1-sort (cdr entry))))
         (hash-table->alist table))))

(define (%expert-g1-seed)
  "(%expert-g1-seed)
Seeds timed, weighted, multiply supported conclusions and an overlapping base claim."
  (expert-reset-kb)
  (expert-reset-rules)
  (expert-assert-temporal 'a 'p 'b 0 10 (/ 4 5))
  (expert-assert-temporal 'b 'p 'c 2 12 (/ 3 5))
  (expert-assert-temporal 'a 'alt 'b 3 8 (/ 2 5))
  (expert-assert-spo 'a 'q 'b (/ 1 5))
  (expert-defrule (?x q ?y) (?x p ?y))
  (expert-defrule (?x q ?y) (?x alt ?y))
  (expert-defrule (?x r ?z) (?x q ?y) (?y p ?z) (not-equal ?x ?z)))

(define (%expert-g1-prepare scenario)
  "(%expert-g1-prepare scenario)
Prepares a real initial/addition/retraction/pruning/base-restoration workload."
  (%expert-g1-seed)
  (unless (eq? scenario 'initial) (expert-run-inference))
  (case scenario
    ((update) (expert-assert-temporal 'c 'p 'd 4 14 (/ 7 10)))
    ((retract) (expert-retract-fact 'b 'p 'c))
    ((base-retire)
     (expert-retract-fact 'a 'p 'b)
     (expert-retract-fact 'a 'alt 'b))
    ((prune)
     (expert-set-rules! '(((?x q ?y) ((?x p ?y)) 0.1 0))))))

(define (%expert-g1-state)
  "(%expert-g1-state)
Copies semantic closure, CFs/windows/records/indexes and base-only recency.
Derived and overlapping-base recency is excluded: inference touches those claims."
  (let ((facts (%expert-g1-sort (expert-all-spo-facts))))
    (list facts
          (map (lambda (triple) (apply expert-fact-cf triple)) facts)
          (map (lambda (triple) (list triple (expert-holds-intervals triple))) facts)
          (%expert-g1-sort (map %expert-g1-semantic-record %expert-forward-state-activation-records))
          (%expert-g1-table %expert-forward-state-fact-activation-index)
          (%expert-g1-table %expert-forward-state-derived-activation-index)
          (map (lambda (triple) (cons triple (expert-fact-recency triple)))
               (%expert-g1-sort (remove (lambda (triple) (equal? triple '(a q b)))
                                        *expert-spo-kb*))))))
(define (%expert-g1-semantic-record record)
  "Independent runs have different mutation epochs; compare their semantic validity, not absolute counters."
  (if (<= (length record) 5) record
      (let* ((c (list-ref record 5)) (path (%expert-core-path c))
             (epoch (if (and (eq? (car path) 'rule) (%expert-core-nonmonotonic? (caddr path)))
                        (if (= (list-ref c 10) *expert-core-input-revision*) 'current 'stale)
                        'monotonic)))
        (append (%expert-g1-prefix record 5)
          (list (append (%expert-g1-prefix c 10) (list epoch) (list-tail c 11)))))))
(define (%expert-g1-prefix xs n)
  (if (= n 0) '() (cons (car xs) (%expert-g1-prefix (cdr xs) (- n 1)))))

(define (%expert-g1-index-consistent?)
  "(%expert-g1-index-consistent?)
Checks both live indexes against an independently assembled membership relation."
  (let ((records %expert-forward-state-activation-records))
    (and
      (equal? (%expert-g1-sort
                (append-map (lambda (entry)
                              (map (lambda (key) (list (car entry) key)) (cdr entry)))
                            (hash-table->alist %expert-forward-state-derived-activation-index)))
              (%expert-g1-sort (map (lambda (record) (list (cadr record) (car record))) records)))
      (equal? (%expert-g1-sort
                (append-map (lambda (entry)
                              (map (lambda (key) (list (car entry) key)) (cdr entry)))
                            (hash-table->alist %expert-forward-state-fact-activation-index)))
              (%expert-g1-sort
                (append-map (lambda (record)
                              (map (lambda (fact) (list fact (car record)))
                                   (delete-duplicates (list-ref record 4))))
                            records))))))

(define (%expert-g1-exercise install scenario)
  "(%expert-g1-exercise install scenario)
Fails after a reached real boundary, repairs the procedure, resets and rebuilds.
Compares the result with a separately initialized control and an idempotent rerun."
  (%expert-g1-prepare scenario)
  (let ((facts *expert-spo-kb*) (rules *expert-rules*)
        (base (hash-table-copy *expert-base-cf-kb*))
        (base-times (hash-table-copy *expert-temporal-kb*))
        (overlap-recency (expert-fact-recency '(a q b)))
        (snapshot '(((outer snapshot yes) . 1)))
        (view '(((outer view yes) . 1)))
        (fired #f))
    (set! *expert-negative-snapshot* snapshot)
    (set! *expert-inference-fact-view* view)
    (install (lambda () (set! fired #t) (error "G1 after owned boundary"))
             (lambda () (check-error (expert-run-inference) "G1 after owned boundary")))
    (check fired #t)
    (check (eq? snapshot *expert-negative-snapshot*) #t)
    (check (eq? view *expert-inference-fact-view*) #t)
    (check (eq? facts *expert-spo-kb*) #t)
    (check (eq? rules *expert-rules*) #t)
    (check (%expert-g1-sort (hash-table->alist *expert-base-cf-kb*))
           (%expert-g1-sort (hash-table->alist base)))
    (check (%expert-g1-sort (hash-table->alist *expert-temporal-kb*))
           (%expert-g1-sort (hash-table->alist base-times)))
    (set! *expert-negative-snapshot* #f)
    (set! *expert-inference-fact-view* #f)
    (let ((started (get-internal-real-time)))
      (expert-reset-derived-state)
      (check *expert-working-memory* '())
      (check %expert-forward-state-activation-records '())
      (check (hash-table-count %expert-kb-state-derived-intervals) 0)
      (check (hash-table-count %expert-forward-state-fact-activation-index) 0)
      (check (hash-table-count %expert-forward-state-derived-activation-index) 0)
      (check %expert-forward-state-rete-alpha-memories '())
      (check %expert-forward-state-rete-beta-memories '())
      (check %expert-forward-state-rete-dirty-facts '())
      (check %expert-forward-state-pending-retracted-facts '())
      (check (hash-table-count %expert-backward-state-memo-table) 0)
      (check (%expert-g1-sort (hash-table->alist *expert-cf-kb*))
             (%expert-g1-sort (hash-table->alist base)))
      (expert-run-inference)
      (check (and (>= (expert-fact-recency '(a q b)) overlap-recency)
                  (<= (expert-fact-recency '(a q b)) *expert-assertion-clock*)) #t)
      (check (%expert-g1-index-consistent?) #t)
      (check (every (lambda (record)
                      (every (lambda (fact) (and (member fact (expert-all-spo-facts)) #t))
                             (list-ref record 4)))
                    %expert-forward-state-activation-records) #t)
      (let ((recovered (%expert-g1-state)))
        (expert-run-inference)
        (check (%expert-g1-state) recovered)
        (%expert-g1-prepare scenario)
        (expert-run-inference)
        (check (%expert-g1-state) recovered))
      (display "G1 reset/rebuild/control ms: ")
      (write (- (get-internal-real-time) started))
      (newline))))

(define-syntax %expert-g1-case
  "(%expert-g1-case name procedure scenario)
Registers a separate test datum; restores injected bindings before recovery."
  (syntax-rules ()
    ((_ name procedure scenario)
     (define-test name
       (%expert-g1-exercise
         (lambda (fail run)
           (let ((old procedure))
             (dynamic-wind
               (lambda ()
                 (set! procedure (lambda args
                                   (let ((answer (apply old args))) (fail) answer))))
               run
               (lambda () (set! procedure old)))))
         'scenario)))))

(define-syntax %expert-g1-before-case
  "(%expert-g1-before-case name procedure scenario)
Fails between the preceding real mutation and its next stage, before this call."
  (syntax-rules ()
    ((_ name procedure scenario)
     (define-test name
       (%expert-g1-exercise
         (lambda (fail run)
           (let ((old procedure))
             (dynamic-wind
               (lambda () (set! procedure (lambda args (fail))))
               run
               (lambda () (set! procedure old)))))
         'scenario)))))

;;; One reached post-call boundary per independently registered workload.
(%expert-g1-case g1-network %expert-forward-internal-rete-ensure-network! initial)
(%expert-g1-case g1-alpha-publish %expert-forward-new-alpha-memory! initial)
(%expert-g1-case g1-alpha-refresh %expert-forward-internal-rete-refresh-alpha-memories! update)
(%expert-g1-case g1-beta-join-counter %expert-forward-internal-rete-join-alpha-entry initial)
(%expert-g1-case g1-beta-publish %expert-forward-remember-beta! initial)
(%expert-g1-case g1-records-and-head-reconciliation %expert-forward-internal-reconcile-activation-set! initial)
(%expert-g1-case g1-index-partial-entry %expert-forward-internal-index-add! initial)
(%expert-g1-case g1-index-one-record %expert-forward-index-record! initial)
(%expert-g1-case g1-index-rebuild %expert-forward-internal-rebuild-activation-indexes! initial)
(%expert-g1-case g1-derived-cf %expert-forward-internal-set-fact-cf! initial)
(%expert-g1-case g1-derived-recency expert-touch-fact initial)
(%expert-g1-case g1-working-memory-and-window %expert-forward-keep-derived! initial)
(%expert-g1-case g1-derived-interval expert-set-derived-intervals! initial)
(%expert-g1-case g1-derived-recompute %expert-forward-internal-recompute-derived-fact! initial)
(%expert-g1-case g1-dirty-queue %expert-forward-internal-rete-mark-fact-dirty! retract)
(%expert-g1-case g1-support-record-withdrawal %expert-forward-withdraw-supports-of! retract)
(%expert-g1-case g1-retracted-queue-drain %expert-forward-internal-invalidate-retracted-supports! retract)
(%expert-g1-case g1-working-memory-removal %expert-forward-internal-remove-working-triple! retract)
(%expert-g1-case g1-cf-removal %expert-forward-internal-remove-fact-cf! retract)
(%expert-g1-case g1-retired-interval-and-recency %expert-forward-retire-derived! retract)
(%expert-g1-case g1-base-cf-restoration %expert-forward-restore-or-drop-cf! base-retire)
(%expert-g1-case g1-threshold-pruning %expert-forward-drop-derived! prune)
(%expert-g1-case g1-memo-entry %expert-backward-internal-memo-add initial)
(%expert-g1-case g1-negative-snapshot %expert-forward-negation-round initial)

;;; Interrupt partially published state, not only complete function mutations.
(%expert-g1-before-case g1-cf-before-recency expert-touch-fact initial)
(%expert-g1-before-case g1-memory-before-window expert-set-derived-intervals! initial)
(%expert-g1-before-case g1-records-before-indexes %expert-forward-internal-rebuild-activation-indexes! initial)
(%expert-g1-before-case g1-indexes-before-heads %expert-forward-internal-recompute-derived-fact! initial)

(when (main-module?) (run-tests/report))
