(require "context-state.lisp")
(expert-state-module
;;; Adapted with owner authorization from 9af692cc77d756cd12ad51c3f05708090f0cb6ed.
;;; backward-chaining.lisp -- the query evaluator for the expert system. It
;;; answers goals from base facts, derived working memory and rules, through
;;; eval-query* and its evaluators, one for each kind of goal. Generic: no I/O
;;; and no domain-specific facts or rules.
;;;
;;; A library (specs/00-libraries-and-tests.md). Forward chaining sets its fact
;;; view and negation snapshot (run-inference), so those two are exported.



(require "knowledge-base.lisp")
(require "inference-core.lisp")

;; how deep a query may chain before it gives up (a warning, no solutions)
(define %expert-backward-state-max-depth 50)

;; The time queries are evaluated at (#f: always): a parameter, so with-time
;; gives it back however its thunk is left.
(define *expert-current-time* (make-parameter #f))

;; Domain adapters can choose numeric value equality without altering expert-unify.
(define *expert-query-unifier* (make-parameter expert-unify))

;; Optional pure unifiers may opt in only if fixed symbol predicates match by
;; identity. Unknown matching policies retain the full unification path.
(define *expert-query-symbol-predicates?* (make-parameter #f))

;;; --- Entry points ------------------------------------------------------------

(define (expert-eval-query pattern env)
  "(expert-eval-query pattern env)
The solutions of a goal (a fact pattern, a built-in goal, or a rule's head) as environments extending env, at the current time."
  (map expert-public-env (expert-eval-query* pattern env 0 '() (*expert-current-time*))))

(define (expert-eval-query-at pattern env time)
  "(expert-eval-query-at pattern env time)
eval-query's solutions as of time (seconds, or #f for always)."
  (map expert-public-env (expert-eval-query* pattern env 0 '() time)))

(define (expert-query-as-of time pattern)
  "(expert-query-as-of time pattern)
The solutions of pattern as of time, from no bindings."
  (expert-eval-query-at pattern '() time))

(define (expert-with-time time thunk)
  "(expert-with-time time thunk)
Runs thunk with *current-time* bound to time, and gives the old time back however thunk is left."
  (parameterize ((*expert-current-time* time)) (thunk)))

(define (expert-eval-query-depth pattern env depth)
  "(expert-eval-query-depth pattern env depth)
eval-query's solutions, starting at depth (so fewer levels are left before *max-depth*)."
  (map expert-public-env (expert-eval-query* pattern env depth '() (*expert-current-time*))))

(define (expert-eval-goals goals env)
  "(expert-eval-goals goals env)
The solutions of goals taken together (a conjunction), with full backtracking."
  (map expert-public-env (%expert-backward-internal-eval-goals* goals env 0 '() (*expert-current-time*))))

(define (expert-eval-goals-depth goals env depth)
  "(expert-eval-goals-depth goals env depth)
eval-goals' solutions, starting at depth."
  (map expert-public-env (%expert-backward-internal-eval-goals* goals env depth '() (*expert-current-time*))))

;;; --- Tracing -------------------------------------------------------------------

;; trace-on and trace-off are switches that stay set, so *trace-firings* is a
;; variable; with-tracing gives back whatever it was, rather than turning it off.
(define %expert-backward-state-trace-firings #f)

(define (expert-trace-on)
  "(expert-trace-on)
Prints each goal as queries evaluate it, from now on."
  (set! %expert-backward-state-trace-firings #t))

(define (expert-trace-off)
  "(expert-trace-off)
Stops printing goals as queries evaluate them."
  (set! %expert-backward-state-trace-firings #f))

(define-syntax expert-with-tracing
  "(expert-with-tracing body ...)
Runs body with query tracing on, and gives the tracing switch back as it was however body is left."
  (syntax-rules ()
    ((_ body ...)
     (let ((old %expert-backward-state-trace-firings))
       (dynamic-wind (lambda () (expert-trace-on)) (lambda () body ...) (lambda () (set! %expert-backward-state-trace-firings old)))))))

(define (%expert-backward-trace-goal pattern)
  "(%expert-backward-trace-goal pattern)
Prints [trace] and the goal, when tracing is on."
  (when %expert-backward-state-trace-firings (display "[trace] ") (display pattern) (newline)))

;;; --- Memoization -----------------------------------------------------------------

;; Memoized query results, keyed by (pattern env time): a hash table, which finds
;; list keys by equality.
(define %expert-backward-state-memo-table (make-hash-table))
(define %expert-core-goal-stack (make-parameter '()))
(define %expert-core-branch-active? (make-parameter #f))
(define (%expert-core-goal-key pattern env time)
  "A branch-only cycle key for annotated evidence; not a tabling or memo-policy replacement."
  (let ((names '()) (next 0))
    (letrec ((walk (lambda (term)
      (let ((value (expert-walk term env)))
        (cond ((and (symbol? value) (> (string-length (symbol->string value)) 0)
                    (expert-variable? value))
               (let ((old (assq value names)))
                 (if old (cdr old)
                     (let ((key (list 'free next)))
                       (set! next (+ next 1)) (set! names (cons (cons value key) names)) key))))
              ((pair? value) (cons (walk (car value)) (walk (cdr value))))
              (else value))))))
      (list (walk pattern) time))))
(define (%expert-core-relevant-goal? pattern env)
  "Only actual compatible annotated candidates activate the branch guard; unknown matchers keep the old fallback."
  (and (or (eq? (*expert-query-unifier*) expert-unify) (*expert-query-symbol-predicates?*))
    (any (lambda (triple) (and (%expert-core-complex? triple)
      ((*expert-query-unifier*) pattern triple env)))
      (%expert-backward-fact-candidates (expert-walk (cadr pattern) env)))))
(define (%expert-backward-memo-key pattern env time)
  "Keep the legacy key, separating explicitly selected core reasoning policies."
  (append (list pattern env time)
    (if (and (eq? (*expert-claim-confidence-policy*) 'legacy)
             (eq? (*expert-annotation-window-policy*) 'reference)
             (not (*expert-claims-facts-only*))) '()
        (list (*expert-claim-confidence-policy*) (*expert-annotation-window-policy*)
              (*expert-claims-facts-only*)))))

(define (%expert-backward-internal-memo-lookup pattern env time)
  "(%expert-backward-internal-memo-lookup pattern env time)
The memoized result for (pattern env time) as (key . result), or #f if there is none."
  (let ((key (%expert-backward-memo-key pattern env time)))
    (hash-table-ref %expert-backward-state-memo-table key
                    (lambda () #f) (lambda (result) (cons key result)))))

(define (%expert-backward-internal-memo-add pattern env time result)
  "(%expert-backward-internal-memo-add pattern env time result)
Keeps result as the solution of (pattern env time)."
  (hash-table-set! %expert-backward-state-memo-table (%expert-backward-memo-key pattern env time) result))

(define (expert-reset-memo)
  "(expert-reset-memo)
Forgets every memoized result."
  (set! %expert-backward-state-memo-table (make-hash-table))
  ;; Mutation hooks already call this procedure. Drop an active query's derived
  ;; candidate views too; no index survives a public fact/rule mutation.
  (let ((context (%expert-backward-query-index)))
    (when context
      (do ((i 0 (+ i 1))) ((= i 4)) (vector-set! context i #f)))))

;; a change to the facts or the rules makes the memoized results stale
(expert-on-kb-event 'facts-changed expert-reset-memo)
(expert-on-rules-changed expert-reset-memo)
(expert-on-rules-changed (lambda () (set! *expert-core-input-revision* (+ 1 *expert-core-input-revision*))))

;;; --- The fact view ------------------------------------------------------------------

;; The fact view and negation snapshot are set by forward chaining
;; (run-inference); with both #f, queries read the live KB. Each is an alist of
;; (triple . cf).
(define *expert-negative-snapshot* #f)
(define *expert-inference-fact-view* #f)
(define *expert-inference-claim-view* #f)
(define *expert-negative-claim-snapshot* #f)

(define (%expert-backward-internal-negative-snapshot-facts)
  "(%expert-backward-internal-negative-snapshot-facts)
The facts of the negation snapshot, or of the live KB when there is none."
  (if *expert-negative-snapshot* (map car *expert-negative-snapshot*) (%expert-core-known-triples)))

(define (expert-query-facts)
  "(expert-query-facts)
The facts queries read: the inference fact view's, or the live KB's when there is none."
  (if *expert-inference-fact-view* (map car *expert-inference-fact-view*) (%expert-core-known-triples)))

;; query-spo (the knowledge base's) reads the same view
(expert-set-fact-source! expert-query-facts)

(define (expert-query-fact-present? triple)
  "(expert-query-fact-present? triple)
True if triple is in the fact view queries read, without building the view's list."
  (if *expert-inference-fact-view*
      (and (assoc triple *expert-inference-fact-view*) #t)
      (and (or (member triple *expert-spo-kb*) (apply expert-working-memory-contains? triple)
               (pair? (%expert-core-derived triple))) #t)))

(define (%expert-backward-view-cf view triple)
  "(%expert-backward-view-cf view triple)
A fact's CF from an alist view of (triple . cf), else the knowledge base's."
  (let ((entry (and view (assoc triple view))))
    (if entry (cdr entry) (apply expert-fact-cf triple))))

(define (expert-query-fact-cf triple)
  "(expert-query-fact-cf triple)
A fact's certainty factor in the fact view queries read."
  (%expert-backward-view-cf *expert-inference-fact-view* triple))

(define (%expert-backward-internal-snapshot-cf triple)
  "(%expert-backward-internal-snapshot-cf triple)
A fact's certainty factor in the negation snapshot."
  (%expert-backward-view-cf *expert-negative-snapshot* triple))

;;; --- Small shared pieces ---------------------------------------------------------------

(define (%expert-backward-with-cf cf env)
  "(%expert-backward-with-cf cf env)
env carrying the certainty factor cf."
  (cons (cons '*cf* cf) env))

(define (%expert-backward-with-weaker-cf from env)
  "(%expert-backward-with-weaker-cf from env)
env carrying the smaller of its CF and from's: a conjunction is as certain as its weakest part."
  (%expert-backward-with-cf (min (expert-env-cf from) (expert-env-cf env)) env))

(define (%expert-backward-time-of term env)
  "(%expert-backward-time-of term env)
The time a goal names: term walked, or #f (always) while it is still a variable."
  (let ((t (expert-walk term env)))
    (if (expert-variable? t) #f t)))

(define (%expert-backward-valid-when? triple time)
  "(%expert-backward-valid-when? triple time)
True if triple holds at time, or time is #f (always)."
  (or (not time)
      (if (or (%expert-core-complex? triple) (string? time))
          (any (lambda (c) (%expert-time-valid? (cadr c) time)) (%expert-core-carriers triple))
          (apply expert-valid-at? (append triple (list time))))))

(define (%expert-backward-depth-exceeded)
  "(%expert-backward-depth-exceeded)
Warns, on the error port, that a query chained too deep, and answers no solutions."
  (when (%expert-context-budget) (raise %expert-context-incomplete))
  (display "warning: depth limit exceeded" (current-error-port))
  (newline (current-error-port))
  '())

(define (%expert-backward-one env)
  "(%expert-backward-one env)
The single solution env."
  (list env))

(define (%expert-backward-if-holds test env)
  "(%expert-backward-if-holds test env)
env as the one solution when test is true, else no solutions."
  (if test (%expert-backward-one env) '()))

;;; --- The class hierarchy as support ---------------------------------------------------------

(define (%expert-backward-internal-class-path-supports from target visited)
  "(%expert-backward-internal-class-path-supports from target visited)
The subclass-of facts on a path from class from up to target, or #f when there is none."
  (cond ((equal? from target) '())
        ((member from visited) #f)
        (else
         (any (lambda (edge)
                (let ((tail (%expert-backward-internal-class-path-supports (caddr edge) target (cons from visited))))
                  (and tail (cons edge tail))))
              (expert-query-spo from 'subclass-of #f)))))

(define (%expert-backward-internal-inheritance-supports instance target)
  "(%expert-backward-internal-inheritance-supports instance target)
The facts that show instance inherits from target: its has-class fact, if it has a class, and the subclass path."
  (let* ((class (expert-instance-class instance))
         (class-facts (if (equal? class instance) '() (list (list instance 'has-class class))))
         (path (%expert-backward-internal-class-path-supports class target '())))
    (if path (append class-facts path) '())))

;;; --- Negation ---------------------------------------------------------------------------------

(define (%expert-backward-strongly-negative? cf)
  "(%expert-backward-strongly-negative? cf)
True if cf is at or below the negative threshold: evidence against."
  (<= cf (- *expert-cf-threshold*)))

(define (%expert-backward-inconclusive? cf)
  "(%expert-backward-inconclusive? cf)
True if cf is strictly between the thresholds: evidence neither way."
  (and (> cf (- *expert-cf-threshold*)) (< cf *expert-cf-threshold*)))

(define (%expert-backward-internal-eval-against-negative-snapshot pattern env depth visited time)
  "(%expert-backward-internal-eval-against-negative-snapshot pattern env depth visited time)
The solutions of a goal against the negation snapshot's facts alone, applying no rules (the snapshot is already their closure)."
  (let ((old-view *expert-inference-fact-view*) (old-rules *expert-rules*)
        (old-claims *expert-inference-claim-view*))
    (dynamic-wind
      (lambda ()
        (expert-reset-memo)
        (set! *expert-inference-fact-view* *expert-negative-snapshot*)
        (set! *expert-inference-claim-view* *expert-negative-claim-snapshot*)
        (set! *expert-rules* '()))
      (lambda () (expert-eval-query* pattern env depth visited time))
      (lambda ()
        (set! *expert-inference-fact-view* old-view)
        (set! *expert-inference-claim-view* old-claims)
        (set! *expert-rules* old-rules)
        (expert-reset-memo)))))

(define (%expert-backward-internal-snapshot-facts-matching goal env time cf-ok?)
  "(%expert-backward-internal-snapshot-facts-matching goal env time cf-ok?)
The snapshot's facts that unify with goal, hold at time and whose CF passes cf-ok?, newest first (the order supports have always been reported in)."
  (reverse
   (filter (lambda (triple)
              (and ((*expert-query-unifier*) goal triple env)
                (if (%expert-core-complex? triple)
                    (any (lambda (c) (and (cf-ok? (caddr c)) (%expert-time-valid? (cadr c) time)))
                      (%expert-backward-snapshot-carriers triple))
                    (and (cf-ok? (%expert-backward-internal-snapshot-cf triple)) (%expert-backward-valid-when? triple time)))))
           (%expert-backward-internal-negative-snapshot-facts))))

(define (%expert-backward-internal-negative-supports goal env time)
  "(%expert-backward-internal-negative-supports goal env time)
The facts with a negative CF that support (not goal)."
  (%expert-backward-internal-snapshot-facts-matching goal env time %expert-backward-strongly-negative?))

(define (%expert-backward-internal-uncertain-supports goal env time)
  "(%expert-backward-internal-uncertain-supports goal env time)
The facts for goal whose CF is inconclusive."
  (%expert-backward-internal-snapshot-facts-matching goal env time %expert-backward-inconclusive?))

(define (%expert-backward-internal-negative-rule-results goal env depth visited time)
  "(%expert-backward-internal-negative-rule-results goal env depth visited time)
The rule solutions of goal whose CF is evidence against it."
  (filter (lambda (e) (%expert-backward-strongly-negative? (expert-env-cf e)))
    (%expert-backward-scoped-results goal env depth visited time)))

(define (%expert-backward-internal-uncertain-rule-supports goal env depth visited time)
  "(%expert-backward-internal-uncertain-rule-supports goal env depth visited time)
The rule solutions of goal whose CF is inconclusive."
  (filter (lambda (e) (%expert-backward-inconclusive? (expert-env-cf e)))
    (%expert-backward-scoped-results goal env depth visited time)))

(define (%expert-backward-combined-magnitude items cf-of)
  "(%expert-backward-combined-magnitude items cf-of)
The CFs of items (cf-of each), as magnitudes, combined (combine-cf) from 0.0."
  (fold (lambda (item cf) (expert-combine-cf cf (abs (cf-of item)))) 0.0 items))

(define (%expert-backward-internal-negation-certainty goal env depth visited time)
  "(%expert-backward-internal-negation-certainty goal env depth visited time)
How certain (not goal) is: the negative facts' CFs combined, else the negative rule solutions', else 1.0 (absence alone is certain)."
  (let ((facts (%expert-backward-internal-negative-supports goal env time))
        (rules (%expert-backward-internal-negative-rule-results goal env depth visited time)))
    (cond ((pair? facts) (%expert-backward-combined-magnitude facts %expert-backward-internal-snapshot-cf))
          ((pair? rules) (%expert-backward-combined-magnitude rules expert-env-cf))
          (else 1.0))))

(define (%expert-backward-negation-supports goal env depth visited time)
  "(%expert-backward-negation-supports goal env depth visited time)
What supports (not goal): its negative facts, else the supports of its negative rule solutions."
  (let ((facts (%expert-backward-internal-negative-supports goal env time)))
    (if (pair? facts)
        facts
        (append-map expert-env-supports (%expert-backward-internal-negative-rule-results goal env depth visited time)))))

(define (%expert-backward-internal-negation-result-env goal env depth visited time)
  "(%expert-backward-internal-negation-result-env goal env depth visited time)
The solution of (not goal): env with the negation's supports added and its certainty (no more than env's)."
  (let ((with-provenance (cons (cons '*supports* (append (%expert-backward-negation-supports goal env depth visited time) (expert-env-supports env))) env))
        (cf (min (expert-env-cf env) (%expert-backward-internal-negation-certainty goal env depth visited time))))
    (%expert-backward-with-cf cf with-provenance)))

(define (%expert-backward-goal-solutions goal env depth visited time)
  "(%expert-backward-goal-solutions goal env depth visited time)
The solutions of goal one level down: against the negation snapshot while forward chaining, else the live KB."
  (if *expert-negative-snapshot*
      (%expert-backward-internal-eval-against-negative-snapshot goal env (+ depth 1) visited time)
      (expert-eval-query* goal env (+ depth 1) visited time)))

(define (%expert-backward-inconclusive-goal? goal env depth visited time)
  "(%expert-backward-inconclusive-goal? goal env depth visited time)
True if goal has facts or rule solutions whose CF is inconclusive, so its negation is not known."
  (or (pair? (%expert-backward-internal-uncertain-supports goal env time))
      (pair? (%expert-backward-internal-uncertain-rule-supports goal env depth visited time))))

(define (%expert-backward-eval-negation goal env depth visited time)
  "(%expert-backward-eval-negation goal env depth visited time)
The solution of (not goal): one when goal has no solutions and nothing inconclusive about it, else none."
  (if (or (pair? (%expert-backward-goal-solutions goal env depth visited time))
          (%expert-backward-inconclusive-goal? goal env depth visited time))
      '()
      (let ((claims (%expert-backward-negative-claim-results goal env depth visited time)))
        (if (pair? claims) claims
            (%expert-backward-one (%expert-backward-internal-negation-result-env goal env depth visited time))))))
(define (%expert-backward-snapshot-carriers triple)
  "Use the exact frozen negative claim view when present, never a live stamp substituted into it."
  (let ((view (if *expert-negative-snapshot* *expert-negative-claim-snapshot* *expert-inference-claim-view*)))
    (if view (let ((entry (assoc triple view))) (if entry (cdr entry) '()))
        (%expert-core-carriers triple))))
(define (%expert-backward-negative-claim-results goal env depth visited time)
  "Independent annotated negative supports, with magnitude confidence and actual leaf provenance."
  (let* ((facts (append-map (lambda (triple)
            (if (and (%expert-core-complex? triple) ((*expert-query-unifier*) goal triple env))
                (filter (lambda (c) (and (%expert-backward-strongly-negative? (caddr c))
                  (%expert-time-valid? (cadr c) time))) (%expert-backward-snapshot-carriers triple)) '()))
          (%expert-backward-internal-negative-snapshot-facts)))
         (carriers (if (pair? facts) facts
           (filter-map (lambda (e) (let ((answer (assq '*claim-answer* e))) (and answer (cdr answer))))
             (%expert-backward-internal-negative-rule-results goal env depth visited time)))))
    (map (lambda (c)
      (let* ((cf (abs (caddr c)))
             (claim (%expert-core-conclude #f cf (list c) (list 'not (%expert-core-carrier-id c))))
             (result (expert-with-supports (%expert-backward-with-cf (min (expert-env-cf env) cf) env)
                       (map car (if (eq? (list-ref c 4) 'base) (list c) (list-ref c 5))))))
        (%expert-core-answer-env
          (%expert-core-with-carrier (%expert-core-with-carriers result (%expert-core-env-carriers env)) claim)
          claim))) carriers)))

;;; --- Rules ------------------------------------------------------------------------------------

(define (%expert-backward-activation solution rule-index match-index salience specificity)
  "(%expert-backward-activation solution rule-index match-index salience specificity)
An activation as sort-activations orders them: (solution salience specificity recency rule-index match-index)."
  (list solution salience specificity (expert-support-recency solution) rule-index match-index))

(define (%expert-backward-fixed-symbol? term)
  "A nonempty non-variable symbol; other terms retain full matching."
  (and (symbol? term)
       (let ((name (symbol->string term)))
          (and (> (string-length name) 0) (not (char=? (string-ref name 0) #\?))))))

;; Query-local candidate indexing, not result memoization. Four lazy fields:
;; rule-source/index, fact-source-identity/index. Never stored in an image root.
(define %expert-backward-query-index (make-parameter #f))
(define %expert-backward-index-enabled? (make-parameter #t))
(define %expert-backward-predicate-index-limit 4096)
(define (%expert-backward-symbol-policy?)
  "Only known compositional structural matching or explicit pure symbol policy."
  (or (eq? (*expert-query-unifier*) expert-unify) (*expert-query-symbol-predicates?*)))
(define (%expert-backward-build-predicate-index items predicate)
  "Ordered buckets of original indexed items, plus an ordered full fallback."
  (let ((buckets (make-hash-table eq?)) (fallback '()) (all (expert-indexed items)))
    (for-each
      (lambda (item)
        (let ((p (predicate (cdr item))))
          (if (%expert-backward-fixed-symbol? p)
              (hash-table-set! buckets p (cons item (hash-table-ref/default buckets p '())))
              (set! fallback (cons item fallback)))))
      all)
    (hash-table-walk buckets (lambda (key value) (hash-table-set! buckets key (reverse value))))
    (list all buckets (reverse fallback) (make-hash-table eq?) (vector 0))))
(define (%expert-backward-merge-indexed a b)
  "Stable merge by ORIGINAL candidate number, never renumbered after filtering."
  (let loop ((a a) (b b) (out '()))
    (cond ((null? a) (append (reverse out) b))
          ((null? b) (append (reverse out) a))
          ((< (caar a) (caar b)) (loop (cdr a) b (cons (car a) out)))
          (else (loop a (cdr b) (cons (car b) out))))))
(define (%expert-backward-predicate-bucket index predicate)
  "A fixed-symbol bucket merged with all non-fixed candidates, in source order."
  (let ((merged (cadddr index)) (size (list-ref index 4)))
    (hash-table-ref merged predicate
      (lambda ()
        (let ((items (%expert-backward-merge-indexed
                       (hash-table-ref/default (cadr index) predicate '()) (caddr index))))
          ;; Do not grow the table on arbitrarily many absent predicates.
          (let ((count (length items)))
            (when (and (hash-table-contains? (cadr index) predicate)
                       (<= (+ (vector-ref size 0) count) %expert-backward-predicate-index-limit))
              (hash-table-set! merged predicate items)
              (vector-set! size 0 (+ (vector-ref size 0) count))))
          items)))))
(define (%expert-backward-rule-candidates pattern env)
  "All original indexed rules, or their safe fixed-predicate ordered bucket."
  (let ((context (%expert-backward-query-index)) (p (expert-walk (cadr pattern) env)))
    (if (and context (%expert-backward-index-enabled?) (%expert-backward-symbol-policy?)
             (%expert-backward-fixed-symbol? p))
        (begin
          (unless (eq? (vector-ref context 0) *expert-rules*)
            (vector-set! context 1
              (if (<= (length *expert-rules*) %expert-backward-predicate-index-limit)
                  (%expert-backward-build-predicate-index *expert-rules* cadar) #f))
            (vector-set! context 0 *expert-rules*))
          (if (vector-ref context 1)
              (%expert-backward-predicate-bucket (vector-ref context 1) p)
              (expert-indexed *expert-rules*)))
        (expert-indexed *expert-rules*))))
(define (%expert-backward-fact-candidates p)
  "Candidates from EXACT current live/inference view; CF/time still read at match."
  (let* ((context (%expert-backward-query-index))
         (identity (list *expert-inference-fact-view* *expert-spo-kb* *expert-working-memory*)))
    (if (and context (%expert-backward-index-enabled?) (%expert-backward-symbol-policy?)
             (%expert-backward-fixed-symbol? p))
        (let ((old (vector-ref context 2)))
          (unless (and old (eq? (car old) (car identity))
                       (eq? (cadr old) (cadr identity)) (eq? (caddr old) (caddr identity)))
            (let ((facts (expert-query-facts)))
              (vector-set! context 3
                (if (<= (length facts) %expert-backward-predicate-index-limit)
                    (%expert-backward-build-predicate-index facts cadr) #f))
              (vector-set! context 2 identity)))
          (let ((index (vector-ref context 3)))
            (if index (map cdr (%expert-backward-predicate-bucket index p)) (expert-query-facts))))
        (expert-query-facts))))

(define (%expert-backward-rule-activations pattern rule rule-index env depth visited time)
  "(%expert-backward-rule-activations pattern rule rule-index env depth visited time)
The activations of one rule for pattern: each solution of its body, freshened and unified with pattern, its CF the rule's times the body's."
  ;; A fixed symbol predicate cannot capture a caller variable. Test it before allocating
  ;; fresh names for the entire rule. Variable predicates still take the original
  ;; path; use the selected unifier, not equal?, for matching-policy parity.
  (if (and (%expert-backward-fixed-symbol? (cadr (car rule)))
           (or (eq? (*expert-query-unifier*) expert-unify) (*expert-query-symbol-predicates?*))
           (not ((*expert-query-unifier*) (cadr pattern) (cadr (car rule)) env)))
      '()
      (let* ((fresh (expert-freshen-rule rule))
             (body (cadr fresh))
             (env-head ((*expert-query-unifier*) pattern (car fresh) env)))
        (if (not env-head)
            '()
             (let* ((scoped (or (eq? (*expert-query-unifier*) expert-unify) (*expert-query-symbol-predicates?*)))
                    (body-env (if scoped
                      (let ((local (cons (cons '*cf* 1)
                        (filter (lambda (entry) (not (memq (car entry)
                          '(*cf* *supports* *claim-answer* *claim-supports*)))) env-head))))
                        local)
                      env-head)))
             (filter-map (lambda (expert-indexed)
                   (let ((result (%expert-backward-core-rule-result pattern env-head
                       (%expert-backward-with-cf (* (caddr fresh) (expert-env-cf (cdr expert-indexed))) (cdr expert-indexed))
                       rule-index rule scoped (car fresh) time)))
                     (and result (%expert-backward-activation result
                       rule-index (car expert-indexed) (expert-rule-salience fresh) (length body)))))
                 (expert-indexed (%expert-backward-internal-eval-goals* body body-env (+ depth 1) visited time))))))))

(define (%expert-backward-core-rule-result pattern incoming result . rules)
  "Existing backward rule results carry their own actual conclusion metadata."
      (let* ((prior (%expert-core-env-carriers incoming))
             (scoped (and (> (length rules) 2) (caddr rules)))
             (supports (if scoped (%expert-core-env-carriers result)
                           (filter (lambda (c) (not (member c prior))) (%expert-core-env-carriers result))))
             (head (expert-walk-term (if (> (length rules) 3) (list-ref rules 3) pattern) result))
             (refs (map %expert-core-ref supports))
             (claim (apply %expert-core-conclude
               (append (list head (expert-env-cf result) supports)
                 (if (null? rules) '()
                     (list (list 'rule (car rules) (cadr rules) refs head (expert-env-cf result)))))))
             (contribution (append claim (list (%expert-core-bindings result) refs
               (and (pair? rules) (%expert-core-date-rule? (cadr rules)) (%expert-core-context-source))
               *expert-core-input-revision* (and (> (length rules) 4) (list-ref rules 4))))))
          (%expert-core-answer-env
            (%expert-core-with-carriers
              (if scoped (%expert-backward-with-cf (min (expert-env-cf incoming) (expert-env-cf result)) result) result)
              (append prior (list contribution))) contribution)))
(define (%expert-backward-internal-ordered-rule-results pattern env depth visited time)
  "(%expert-backward-internal-ordered-rule-results pattern env depth visited time)
Every rule solution of pattern, in the agenda's order (salience, specificity, recency), which forward chaining shares."
  (%expert-backward-summary-results pattern env (map car
       (expert-sort-activations
        (append-map (lambda (expert-indexed)
                      (%expert-backward-rule-activations pattern (cdr expert-indexed) (car expert-indexed) env depth visited time))
                     (%expert-backward-rule-candidates pattern env))))))
(define (%expert-backward-summary-results pattern incoming results)
  "One logical derived row per scope, with every deduplicated contribution preserved before pruning."
  (let ((carriers (filter-map (lambda (e) (let ((a (assq '*claim-answer* e))) (and a (cdr a)))) results)))
    (map (lambda (summary)
      (let* ((first (car (%expert-core-contributions summary)))
             (matched (find (lambda (e)
               (let ((a (assq '*claim-answer* e))) (and a
                 (equal? (%expert-core-scope (cdr a)) (%expert-core-scope summary))))) results))
             (env (if matched matched (if (> (length first) 7) (list-ref first 7) incoming)))
             (with-score (%expert-backward-with-cf (min (expert-env-cf incoming) (caddr summary)) env)))
        (%expert-core-answer-env
          (%expert-core-with-carriers
            (expert-with-supports with-score (map car (list-ref summary 5)))
            (append (%expert-core-env-carriers incoming) (list summary))) summary)))
      (%expert-core-summarize carriers))))

(define (%expert-backward-internal-rule-results-with-cf pattern env depth visited time cf-ok?)
  "(%expert-backward-internal-rule-results-with-cf pattern env depth visited time cf-ok?)
The rule solutions of pattern whose CF passes cf-ok?."
  (filter (lambda (solution) (cf-ok? (expert-env-cf solution)))
          (%expert-backward-internal-ordered-rule-results pattern env depth visited time)))

;;; --- Aggregates: count and sum --------------------------------------------------------------
;;; A subquery's own variables stay inside it: only the result escapes.

(define (%expert-backward-local-variable? term env force-local)
  "(%expert-backward-local-variable? term env force-local)
True if a variable of an aggregate's subquery is its own: forced local, or not bound outside."
  (or (memq term force-local) (not (assoc term env))))

(define (%expert-backward-localize-variable term mapping)
  "(%expert-backward-localize-variable term mapping)
A local variable's fresh name and the mapping: the one it has, or a new one added (rename-var)."
  (let ((existing (assoc term mapping)))
    (if existing
        (cons (cdr existing) mapping)
        (let ((fresh (expert-rename-var term)))
          (cons fresh (cons (cons term fresh) mapping))))))

(define (%expert-backward-localize-term term env force-local mapping)
  "(%expert-backward-localize-term term env force-local mapping)
term with each local variable freshened, consistently, and the mapping grown: (term . mapping)."
  (cond ((and (expert-variable? term) (%expert-backward-local-variable? term env force-local)) (%expert-backward-localize-variable term mapping))
        ((pair? term)
         (let* ((head (%expert-backward-localize-term (car term) env force-local mapping))
                (tail (%expert-backward-localize-term (cdr term) env force-local (cdr head))))
           (cons (cons (car head) (car tail)) (cdr tail))))
        (else (cons term mapping))))

(define (%expert-backward-internal-localize-aggregate-goal goal env force-local)
  "(%expert-backward-internal-localize-aggregate-goal goal env force-local)
An aggregate's subquery with its local variables freshened, so their bindings cannot escape: (goal mapping variables), the mapping from each old name to its fresh one."
  (let ((localized (%expert-backward-localize-term goal env force-local '())))
    (list (car localized) (cdr localized) (expert-query-variables (car localized)))))

(define (%expert-backward-internal-aggregate-distinct-solutions solutions variables)
  "(%expert-backward-internal-aggregate-distinct-solutions solutions variables)
An aggregate's matches counted once each: distinct in the local variables' values, or just one when it has none."
  (cond ((null? solutions) '())
        ((null? variables) (list (car solutions)))
        (else (expert-unique-by-vars variables solutions))))

(define (%expert-backward-internal-aggregate-confidence solutions)
  "(%expert-backward-internal-aggregate-confidence solutions)
The lowest CF among an aggregate's matches, 1.0 when there are none."
  (if (null? solutions)
      1.0
      (fold (lambda (solution cf) (min cf (expert-env-cf solution))) (expert-env-cf (car solutions)) (cdr solutions))))

(define (%expert-backward-internal-aggregate-supports solutions)
  "(%expert-backward-internal-aggregate-supports solutions)
Every fact supporting an aggregate's matches, once each, the last match's first."
  (delete-duplicates (append-map expert-env-supports (reverse solutions))))

(define (%expert-backward-numeric-value variable solution)
  "(%expert-backward-numeric-value variable solution)
variable's value in a match of a sum; one that is no number is an error."
  (let ((value (expert-walk variable solution)))
    (if (number? value) value (error "sum: subquery value is not numeric" value))))

(define (%expert-backward-internal-sum-aggregate-values solutions value-variable)
  "(%expert-backward-internal-sum-aggregate-values solutions value-variable)
The sum of value-variable over the matches; a value that is no number is an error."
  (fold (lambda (solution total) (+ total (%expert-backward-numeric-value value-variable solution))) 0 solutions))

(define (%expert-backward-localized-name variable mapping)
  "(%expert-backward-localized-name variable mapping)
The fresh name variable got in an aggregate's subquery, or #f if it was not there."
  (and variable
       (let ((entry (assoc variable mapping)))
         (and entry (cdr entry)))))

(define (%expert-backward-aggregate-value operator distinct value-variable localized-value)
  "(%expert-backward-aggregate-value operator distinct value-variable localized-value)
An aggregate's result: count's number of matches, or sum's total of the value."
  (cond ((eq? operator 'count) (length distinct))
        (localized-value (%expert-backward-internal-sum-aggregate-values distinct localized-value))
        (else (error "sum value variable must occur in its subquery" value-variable))))

(define (%expert-backward-aggregate-solution env result-env solutions)
  "(%expert-backward-aggregate-solution env result-env solutions)
An aggregate's one solution: its result bound, its matches' supports, and the CF of the weakest of them and env."
  (let ((result (expert-with-supports
    (%expert-backward-with-cf (min (expert-env-cf env) (%expert-backward-internal-aggregate-confidence solutions)) result-env)
    (%expert-backward-internal-aggregate-supports solutions))))
    (list (if (any (lambda (e) (assq '*claim-supports* e)) solutions)
              (%expert-core-with-carriers result (delete-duplicates
                (append (%expert-core-env-carriers env) (append-map %expert-core-env-carriers solutions))))
              result))))

(define (%expert-backward-internal-eval-aggregate operator result-variable value-variable subgoal env depth visited time)
  "(%expert-backward-internal-eval-aggregate operator result-variable value-variable subgoal env depth visited time)
The solution of (count result subgoal) or (sum result value subgoal), its subquery's variables kept local; none when the result is bound to another value."
  (if (not (expert-variable? result-variable)) (error "aggregate result must be a variable" result-variable))
  (let* ((localized (%expert-backward-internal-localize-aggregate-goal subgoal env (if value-variable (list value-variable) '())))
         (solutions (expert-eval-query* (car localized) env (+ depth 1) visited time))
         (distinct (%expert-backward-internal-aggregate-distinct-solutions solutions (caddr localized)))
         (value (%expert-backward-aggregate-value operator distinct value-variable (%expert-backward-localized-name value-variable (cadr localized))))
         (result-env ((*expert-query-unifier*) result-variable value env)))
    (if result-env (%expert-backward-aggregate-solution env result-env solutions) '())))

;;; --- The evaluators, one for each kind of goal --------------------------------------------------
;;; Each answers the goal's solutions as environments extending env.

(define (%expert-backward-eval-count pattern env depth visited time)
  "(%expert-backward-eval-count pattern env depth visited time)
(count ?n subgoal): the number of the subgoal's distinct matches."
  (if (not (= (length pattern) 3)) (error "count goal requires a result variable and a subgoal" pattern))
  (%expert-backward-internal-eval-aggregate 'count (cadr pattern) #f (caddr pattern) env depth visited time))

(define (%expert-backward-eval-sum pattern env depth visited time)
  "(%expert-backward-eval-sum pattern env depth visited time)
(sum ?total ?value subgoal): the total of ?value over the subgoal's distinct matches."
  (if (not (= (length pattern) 4)) (error "sum goal requires a result variable, value variable, and subgoal" pattern))
  (%expert-backward-internal-eval-aggregate 'sum (cadr pattern) (caddr pattern) (cadddr pattern) env depth visited time))

(define (%expert-backward-eval-equal pattern env depth visited time)
  "(%expert-backward-eval-equal pattern env depth visited time)
(equal a b): env, when a and b walk to equal values."
  (%expert-backward-if-holds (equal? (expert-walk (cadr pattern) env) (expert-walk (caddr pattern) env)) env))

(define (%expert-backward-eval-not pattern env depth visited time)
  "(%expert-backward-eval-not pattern env depth visited time)
(not goal): see %eval-negation."
  (if (null? (cdr pattern)) (error "not: missing goal"))
  (%expert-backward-eval-negation (cadr pattern) env depth visited time))

(define (%expert-backward-eval-missing pattern env depth visited time)
  "(%expert-backward-eval-missing pattern env depth visited time)
(missing s p o): the negation of the fact pattern (s p o)."
  (%expert-backward-eval-negation (list (cadr pattern) (caddr pattern) (cadddr pattern)) env depth visited time))

(define (%expert-backward-solve-each goal envs depth visited time)
  "(%expert-backward-solve-each goal envs depth visited time)
The solutions of goal from each of envs, each as certain as the weaker of the two."
  (append-map (lambda (e)
                (map (lambda (sol) (%expert-backward-with-weaker-cf e sol))
                     (expert-eval-query* goal e (+ depth 1) visited time)))
              envs))

(define (%expert-backward-eval-and pattern env depth visited time)
  "(%expert-backward-eval-and pattern env depth visited time)
(and goal ...): the solutions of each goal in turn, from those of the goals before it."
  (let loop ((goals (cdr pattern)) (envs (list env)))
    (cond ((null? goals) envs)
          (else (let ((next (%expert-backward-solve-each (car goals) envs depth visited time)))
                  (if (null? next) '() (loop (cdr goals) next)))))))

(define (%expert-backward-eval-or pattern env depth visited time)
  "(%expert-backward-eval-or pattern env depth visited time)
(or goal ...): the solutions of every goal, in order."
  (append-map (lambda (g) (expert-eval-query* g env (+ depth 1) visited time)) (cdr pattern)))

(define (%expert-backward-eval-comparison pattern env depth visited time)
  "(%expert-backward-eval-comparison pattern env depth visited time)
(< a b), (<= a b), (> a b) or (>= a b): env, when the comparison holds (specs/02-comparisons.md)."
  (%expert-backward-if-holds (expert-comparison-holds? pattern env) env))

(define (%expert-backward-eval-not-equal pattern env depth visited time)
  "(%expert-backward-eval-not-equal pattern env depth visited time)
(not-equal a b): env, when (equal a b) has no solution."
  (%expert-backward-if-holds (null? (expert-eval-query* (list 'equal (cadr pattern) (caddr pattern)) env (+ depth 1) visited time)) env))

(define (%expert-backward-eval-inherits pattern env depth visited time)
  "(%expert-backward-eval-inherits pattern env depth visited time)
(inherits? x y): env with the facts that show it, when x is y or inherits from it."
  (let ((x (expert-walk (cadr pattern) env))
        (y (expert-walk (caddr pattern) env)))
    (let* ((supports (%expert-backward-internal-inheritance-supports x y))
           (result (expert-with-supports env supports)))
      (%expert-backward-if-holds (expert-inherits? x y)
        (if (assq '*claim-supports* env)
            (%expert-core-with-carriers result (delete-duplicates
              (append (%expert-core-env-carriers env)
                (filter-map (lambda (triple)
                  (let ((claims (%expert-core-carriers triple)))
                    (and (pair? claims) (car claims)))) supports))))
            result)))))

(define (%expert-backward-eval-valid pattern env depth visited time)
  "(%expert-backward-eval-valid pattern env depth visited time)
(valid? s p o time): the solutions of (s p o) as of time."
  (expert-eval-query* (map (lambda (term) (expert-walk term env)) (list (cadr pattern) (caddr pattern) (cadddr pattern)))
               env (+ depth 1) visited (%expert-backward-time-of (list-ref pattern 4) env)))

(define (%expert-backward-eval-at pattern env depth visited time)
  "(%expert-backward-eval-at pattern env depth visited time)
(at time goal): the solutions of goal as of time."
  (expert-eval-query* (caddr pattern) env depth visited (%expert-backward-time-of (cadr pattern) env)))

(define (%expert-backward-fact-solution s p o triple env time . claims)
  "(%expert-backward-fact-solution s p o triple env time)
The solution a fact gives the pattern (s p o): env unified with it, carrying its CF and it as support; #f when it does not match, is not believed, or does not hold at time."
  (let* ((env1 ((*expert-query-unifier*) s (car triple) env))
         (env2 (and env1 ((*expert-query-unifier*) p (cadr triple) env1)))
         (env3 (and env2 ((*expert-query-unifier*) o (caddr triple) env2))))
    (and env3
         (let* ((claim (and (pair? claims) (car claims)))
                (cf (if claim (caddr claim) (expert-query-fact-cf triple)))
                 (result (and (or (and (> (length claims) 1) (cadr claims)) (>= cf (expert-claim-threshold)))
                  (if claim (%expert-time-valid? (cadr claim) time) (%expert-backward-valid-when? triple time))
                  (%expert-backward-with-cf cf (expert-with-support env3 triple)))))
           (and result (if claim
             (%expert-core-answer-env
               (%expert-core-with-carrier (%expert-core-with-carriers result (%expert-core-env-carriers env)) claim) claim)
             result))))))

(define (%expert-backward-fact-solutions s p o env time)
  "(%expert-backward-fact-solutions s p o env time)
The solutions the facts give the pattern (s p o)."
  (let ((fixed? (and (%expert-backward-fixed-symbol? p)
                     (or (eq? (*expert-query-unifier*) expert-unify)
                         (*expert-query-symbol-predicates?*)))))
    (append-map
      (lambda (triple)
        ;; No cache/index lifecycle: test the current view's triples in their
        ;; original order. Keep variable/non-symbol fact predicates for unification.
         (if (or (not fixed?) (eq? p (cadr triple))
                  (not (%expert-backward-fixed-symbol? (cadr triple))))
              (if (or *expert-inference-claim-view* (%expert-core-complex? triple) (assq '*claim-supports* env))
                 (filter-map (lambda (c) (%expert-backward-fact-solution s p o triple env time c))
                   (if *expert-inference-claim-view*
                       (let ((entry (assoc triple *expert-inference-claim-view*))) (if entry (cdr entry) '()))
                       (%expert-core-carriers triple)))
                 (let ((sol (%expert-backward-fact-solution s p o triple env time))) (if sol (list sol) '())))
             '()))
       (%expert-backward-fact-candidates p))))

(define (%expert-backward-inherited-solutions s p o env time)
  "(%expert-backward-inherited-solutions s p o env time)
The solutions the facts about s's classes give (s p o): what s inherits. None for a subject that is still a variable."
  (if (expert-variable? s)
      '()
       (append-map (lambda (class)
                    (append-map (lambda (triple)
                      (if (not (equal? (car triple) class)) '()
                          (if (or (%expert-core-complex? triple) (assq '*claim-supports* env))
                              (filter-map (lambda (claim)
                                (let ((sol (%expert-backward-fact-solution class p o triple env time claim)))
                                  (and sol
                                    (let* ((target (list s (expert-walk p sol) (expert-walk o sol)))
                                           (answer (%expert-core-conclude target (caddr claim) (list claim)
                                             (list 'inherited s class (%expert-core-carrier-id claim)))))
                                      (%expert-core-answer-env
                                        (%expert-core-with-carriers sol (append (%expert-core-env-carriers env) (list answer)))
                                        answer)))))
                                (%expert-core-carriers triple))
                              (let ((sol (%expert-backward-fact-solution class p o triple env time)))
                                (if sol (list sol) '())))))
                      (expert-query-facts)))
                 (expert-subject-classes s))))

(define (%expert-backward-believed-rule-solutions pattern env depth visited time)
  "(%expert-backward-believed-rule-solutions pattern env depth visited time)
The rule solutions of pattern that are believed (CF at or over the threshold), in the agenda's order."
  (if (*expert-claims-facts-only*) '()
      (%expert-backward-internal-rule-results-with-cf pattern env depth visited time (lambda (cf) (>= cf (expert-claim-threshold))))))

(define (%expert-backward-eval-fact pattern env depth visited time)
  "(%expert-backward-eval-fact pattern env depth visited time)
(s p o): the solutions of the facts, then of what s inherits, then of the rules."
  (let ((s (car pattern))
        (p (expert-walk (cadr pattern) env))
        (o (expert-walk (caddr pattern) env)))
    (let* ((facts (filter (lambda (e) (let ((a (assq '*claim-answer* e)))
                    (or (not a) (not (%expert-core-summary? (cdr a))))))
                  (%expert-backward-fact-solutions s p o env time)))
           (inherited (%expert-backward-inherited-solutions s p o env time))
           (active (or (%expert-core-branch-active?) (%expert-core-relevant-goal? pattern env)
                       (any (lambda (e) (assq '*claim-answer* e)) inherited)))
           (key (and (or (eq? (*expert-query-unifier*) expert-unify) (*expert-query-symbol-predicates?*))
                     (%expert-core-goal-key pattern env time)))
           (cycle (and active key (member key (%expert-core-goal-stack)))))
      (%expert-backward-distinct-claim-evidence pattern
        (append facts inherited
          (if cycle '()
              (parameterize ((%expert-core-goal-stack (if key (cons key (%expert-core-goal-stack)) (%expert-core-goal-stack)))
                             (%expert-core-branch-active? active))
                (filter (lambda (e) (>= (expert-env-cf e) (expert-claim-threshold)))
                  (%expert-backward-scoped-results pattern env depth visited time)))))))))
(define (%expert-backward-scoped-results pattern env depth visited time)
  "Merge retained and re-proved contributions BEFORE confidence pruning, without merging base claims."
  (let ((stored (append-map (lambda (triple)
    (filter-map (lambda (c)
      (and (%expert-core-summary? c)
        (%expert-backward-fact-solution (car pattern) (cadr pattern) (caddr pattern) triple env time c #t)))
      (if *expert-inference-claim-view*
          (let ((entry (assoc triple *expert-inference-claim-view*))) (if entry (cdr entry) '()))
          (%expert-core-carriers triple))))
      (%expert-backward-fact-candidates (expert-walk (cadr pattern) env)))))
    (%expert-backward-summary-results pattern env
      (append stored (if (*expert-claims-facts-only*) '()
        (%expert-backward-internal-ordered-rule-results pattern env depth visited time))))))
(define (%expert-backward-distinct-claim-evidence pattern results)
  "A retained result and re-proving the SAME claim path are one evidence path. Unknown matchers keep full fallback."
  (if (or (not (any (lambda (e) (assq '*claim-answer* e)) results))
          (not (or (eq? (*expert-query-unifier*) expert-unify) (*expert-query-symbol-predicates?*)))) results
      (let ((seen '()) (vars (expert-query-variables pattern)))
        (filter (lambda (env)
          (let ((answer (assq '*claim-answer* env)))
            (if (not answer) #t
                (let ((key (list (%expert-core-carrier-id (cdr answer))
                  (map (lambda (v) (expert-walk v env)) vars) (expert-env-cf env))))
                  (if (any (lambda (old)
                        (and (%expert-core-carrier-id=? (car key) (car old))
                             (equal? (cadr key) (cadr old)) (= (caddr key) (caddr old)))) seen)
                      #f (begin (set! seen (cons key seen)) #t))))))
          results))))

(define %expert-backward-extension-evaluators '())
(define (expert-register-backward-goal! operator evaluator)
  "(expert-register-backward-goal! operator evaluator)
Registers an optional evaluator (goal env depth visited time -> solutions)."
  (if (assoc operator %expert-backward-extension-evaluators)
      (error "backward operator already registered" operator))
  (set! %expert-backward-extension-evaluators
        (cons (cons operator evaluator) %expert-backward-extension-evaluators))
  operator)

(define (%expert-backward-goal-evaluator operator)
  "(%expert-backward-goal-evaluator operator)
The evaluator for goals with operator; fact patterns' for any other."
  (case operator
    ((count) %expert-backward-eval-count)
    ((sum) %expert-backward-eval-sum)
    ((equal) %expert-backward-eval-equal)
    ((not) %expert-backward-eval-not)
    ((missing) %expert-backward-eval-missing)
    ((and) %expert-backward-eval-and)
    ((or) %expert-backward-eval-or)
    ((< <= > >=) %expert-backward-eval-comparison)
    ((not-equal) %expert-backward-eval-not-equal)
    ((inherits?) %expert-backward-eval-inherits)
    ((valid?) %expert-backward-eval-valid)
    ((at) %expert-backward-eval-at)
    (else (let ((entry (assoc operator %expert-backward-extension-evaluators)))
            (if entry (cdr entry) %expert-backward-eval-fact)))))

(define (%expert-backward-evaluate-memoized pattern env depth visited time)
  "(%expert-backward-evaluate-memoized pattern env depth visited time)
A goal's solutions: the memoized ones, or evaluated (its evaluator) and memoized."
  (let ((cached (%expert-backward-internal-memo-lookup pattern env time)))
    (if cached
        (cdr cached)
        (let ((result ((%expert-backward-goal-evaluator (car pattern)) pattern env depth visited time)))
          (%expert-context-results! result)
          (%expert-backward-internal-memo-add pattern env time result)
          result))))

(define *expert-query-visit-key*
  (make-parameter (lambda (pattern env time) (list pattern env time))))

(define (expert-eval-query* pattern env depth visited time)
  "(expert-eval-query* pattern env depth visited time)
eval-query's evaluator: depth-limited (*max-depth*), cycle-protected (visited holds the (pattern env time) keys being evaluated) and memoized."
  (%expert-context-charge! 1)
  (if (and (%expert-backward-index-enabled?) (%expert-backward-symbol-policy?)
           (not (%expert-backward-query-index)))
      (parameterize ((%expert-backward-query-index (vector #f #f #f #f)))
        (%expert-backward-eval-query-body pattern env depth visited time))
      (%expert-backward-eval-query-body pattern env depth visited time)))

(define (%expert-backward-eval-query-body pattern env depth visited time)
  "The unchanged cycle/depth/memo evaluator inside one ephemeral candidate scope."
  (%expert-backward-trace-goal pattern)
  (let ((key ((*expert-query-visit-key*) pattern env time)))
    (cond ((> depth %expert-backward-state-max-depth) (%expert-backward-depth-exceeded))
          ((not (pair? pattern)) '())
          ((member key visited) '())
          (else (%expert-backward-evaluate-memoized pattern env depth (cons key visited) time)))))

(define (%expert-backward-internal-eval-goals* goals env depth visited time)
  "(%expert-backward-internal-eval-goals* goals env depth visited time)
eval-goals' evaluator: each goal's solutions from those of the goals before it, each as certain as the weaker; depth-limited and cycle-protected."
  (cond ((> depth %expert-backward-state-max-depth) (%expert-backward-depth-exceeded))
        ((null? goals) (%expert-backward-one env))
        ((not (pair? goals)) '())
        (else
         (append-map (lambda (solution)
                       (%expert-backward-internal-eval-goals* (cdr goals) (%expert-backward-with-weaker-cf env solution) (+ depth 1) visited time))
                     (expert-eval-query* (car goals) env depth visited time)))))

(require "claim-projection.lisp")
)
