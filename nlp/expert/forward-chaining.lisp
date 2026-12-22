(require "context-state.lisp")
(expert-state-module
;;; Adapted with owner authorization from 9af692cc77d756cd12ad51c3f05708090f0cb6ed.
;;; forward-chaining.lisp -- forward chaining for the expert system: activation
;;; keys, the Rete working-memory network, the agenda, truth maintenance, and
;;; run-inference. Layered on the backward evaluator, which Rete adapter nodes
;;; and negation use. Generic: no I/O and no domain-specific facts or rules.
;;;
;;; A library (specs/00-libraries-and-tests.md): it hears of fact and rule
;;; changes through the knowledge base's and the rule base's events. Its state
;;; (the network's memories, the retained justifications and their indexes) is
;;; global, so each run-inference goes on from the last.



(require "knowledge-base.lisp")
(require "inference-core.lisp")
(require "backward-chaining.lisp")

;; Optional scoped matching policy, independent of any domain reader.
(define *expert-forward-term-equal?* (make-parameter equal?))
(define *expert-forward-context* (make-parameter #f))
(define *expert-forward-adapter-query* (make-parameter expert-eval-query*))
(define *expert-forward-conjunction-stages?* (make-parameter #f))
(define %expert-forward-tracked-core? (make-parameter #f))
(define (%expert-forward-tracked-signature?)
  (or (eq? (*expert-query-unifier*) expert-unify) (%expert-forward-tracked-core?)))
(define (%expert-forward-context-signature)
  "(%expert-forward-context-signature)
Scoped value/unification policy and caller data that invalidate retained matches."
  (list (*expert-forward-term-equal?*) (*expert-query-unifier*) (*expert-forward-context*)
         (*expert-forward-adapter-query*) (*expert-forward-conjunction-stages?*)
         (*expert-claim-confidence-policy*) (*expert-annotation-window-policy*)))

;;; --- The Rete network's state -----------------------------------------------
;;; A library loads once, so it starts empty once.

;; the rule base the network was compiled from, and its nodes: (rule-index . rule)
(define %expert-forward-state-rete-compiled-rules #f)
(define %expert-forward-state-rete-nodes '())
;; alpha memories: (key pattern signature entries), an entry (triple cf)
(define %expert-forward-state-rete-alpha-memories '())
;; beta memories: (node-key signature matches inputs alpha provenance)
(define %expert-forward-state-rete-beta-memories '())
;; facts changed since the alpha memories were last brought up to date
(define %expert-forward-state-rete-dirty-facts '())
;; how many token/fact joins the network has made (the tests watch it)
(define %expert-forward-state-rete-beta-join-count 0)

(define (%expert-forward-internal-rete-mark-fact-dirty! triple)
  "(%expert-forward-internal-rete-mark-fact-dirty! triple)
Notes that triple changed, so the alpha memories refresh it. Answers triple."
  (unless (member triple %expert-forward-state-rete-dirty-facts)
    (set! %expert-forward-state-rete-dirty-facts (cons triple %expert-forward-state-rete-dirty-facts)))
  triple)

;;; --- Terms and activation keys -------------------------------------------------

(define (%expert-forward-internal-instantiate-term term env)
  "(%expert-forward-internal-instantiate-term term env)
term with every bound variable replaced by its value in env, all the way down."
  (cond ((expert-variable? term) (expert-walk term env))
        ((pair? term) (cons (%expert-forward-internal-instantiate-term (car term) env) (%expert-forward-internal-instantiate-term (cdr term) env)))
        (else term)))

(define (%expert-forward-aggregate-goal? goal)
  "(%expert-forward-aggregate-goal? goal)
True if goal is a count or sum."
  (and (pair? goal) (memq (car goal) '(count sum)) #t))

(define (%expert-forward-internal-activation-key-goal goal)
  "(%expert-forward-internal-activation-key-goal goal)
goal with each aggregate cut down to its result variable: an aggregate's own variables never name an activation."
  (cond ((%expert-forward-aggregate-goal? goal) (list (cadr goal)))
        ((pair? goal) (map %expert-forward-internal-activation-key-goal goal))
        (else goal)))

(define (%expert-forward-internal-activation-key rule-index head body env)
  "(%expert-forward-internal-activation-key rule-index head body env)
A rule firing's stable name: (rule-index values supports), the values its variables (not aggregates' own) have in env."
  (let ((vars (expert-query-variables (cons head (map %expert-forward-internal-activation-key-goal body)))))
    (append (list rule-index (map (lambda (v) (expert-walk v env)) vars) (expert-env-supports env))
      (list (map (lambda (c) (%expert-core-ref-key (%expert-core-ref c))) (%expert-core-env-carriers env))))))

;;; --- Compiling the network -----------------------------------------------------------
;;; Rules' variables are renamed canonically (?rete0, ?rete1, ...), in the order
;;; met, so rules that start alike share the beta nodes of their common prefix.

(define (%expert-forward-canonical-variable var mapping)
  "(%expert-forward-canonical-variable var mapping)
var's canonical name and the mapping: the one it has, or the next ?reteN added to it."
  (let ((entry (assoc var mapping)))
    (if entry
        (cons (cdr entry) mapping)
        (let ((fresh (string->symbol (string-append "?rete" (number->string (length mapping))))))
          (cons fresh (cons (cons var fresh) mapping))))))

(define (%expert-forward-canonical-term term mapping)
  "(%expert-forward-canonical-term term mapping)
term with its variables renamed canonically, and the mapping grown: (term . mapping)."
  (cond ((expert-variable? term) (%expert-forward-canonical-variable term mapping))
        ((pair? term)
         (let* ((head (%expert-forward-canonical-term (car term) mapping))
                (tail (%expert-forward-canonical-term (cdr term) (cdr head))))
           (cons (cons (car head) (car tail)) (cdr tail))))
        (else (cons term mapping))))

(define (%expert-forward-internal-rete-normalize-rule rule)
  "(%expert-forward-internal-rete-normalize-rule rule)
rule with its variables renamed canonically, head first: (head body cf salience)."
  (let* ((head (%expert-forward-canonical-term (car rule) '()))
         (body (%expert-forward-canonical-term (cadr rule) (cdr head))))
    (list (car head) (car body)
          (if (>= (length rule) 3) (list-ref rule 2) 1.0)
          (expert-rule-salience rule))))

(define (%expert-forward-internal-rete-ensure-network!)
  "(%expert-forward-internal-rete-ensure-network!)
Compiles the rule base into the network's nodes, once for each rule base; a new one empties the memories."
  (unless (equal? %expert-forward-state-rete-compiled-rules *expert-rules*)
    (set! %expert-forward-state-rete-nodes (map (lambda (indexed-rule) (cons (car indexed-rule) (%expert-forward-internal-rete-normalize-rule (cdr indexed-rule))))
                            (expert-indexed *expert-rules*)))
    (set! %expert-forward-state-rete-compiled-rules *expert-rules*)
    (set! %expert-forward-state-rete-alpha-memories '())
    (set! %expert-forward-state-rete-beta-memories '())))

;;; --- Alpha memories: the believed facts each fact pattern matches ---------------------

(define (%expert-forward-internal-rete-spo-goal? goal)
  "(%expert-forward-internal-rete-spo-goal? goal)
True if goal is a plain fact pattern, which an alpha memory can serve."
  (and (pair? goal) (= (length goal) 3) (not (expert-builtin-goal? goal))))

(define (%expert-forward-internal-rete-alpha-key pattern)
  "(%expert-forward-internal-rete-alpha-key pattern)
The key patterns share an alpha memory by: each variable made *any*."
  (map (lambda (term) (if (expert-variable? term) '*any* term)) pattern))

(define (%expert-forward-internal-rete-alpha-matches-triple? pattern triple)
  "(%expert-forward-internal-rete-alpha-matches-triple? pattern triple)
True if triple has pattern's constants in their places (its variables match anything)."
  (or (null? pattern)
       (and (or (expert-variable? (car pattern)) ((*expert-forward-term-equal?*) (car pattern) (car triple)))
           (%expert-forward-internal-rete-alpha-matches-triple? (cdr pattern) (cdr triple)))))

(define (%expert-forward-holds-now? triple)
  "(%expert-forward-holds-now? triple)
True if triple holds at the current time, or there is none (always)."
  (or (not (*expert-current-time*)) (apply expert-valid-at? (append triple (list (*expert-current-time*))))))

(define (%expert-forward-internal-rete-alpha-entry-for-triple pattern triple)
  "(%expert-forward-internal-rete-alpha-entry-for-triple pattern triple)
triple's alpha-memory entry, (triple cf), if it is present, believed, holds now and matches pattern; else #f."
  (let ((cf (expert-query-fact-cf triple)))
    (and (expert-query-fact-present? triple)
          (>= cf (expert-claim-threshold))
         (%expert-forward-holds-now? triple)
         (%expert-forward-internal-rete-alpha-matches-triple? pattern triple)
         (list triple cf))))

(define (%expert-forward-internal-rete-alpha-filter-facts pattern facts)
  "(%expert-forward-internal-rete-alpha-filter-facts pattern facts)
The alpha-memory entries of facts for pattern."
  (append-map (lambda (triple) (%expert-forward-core-alpha-entries pattern triple)) facts))
(define (%expert-forward-core-alpha-entries pattern triple)
  "Retained Rete consumes authoritative claim identities; plain projections retain the original two slots."
  (if (not (%expert-forward-internal-rete-alpha-matches-triple? pattern triple)) '()
  (if (%expert-core-complex? triple)
      (filter-map (lambda (claim)
        (and (expert-query-fact-present? triple) (>= (caddr claim) (expert-claim-threshold))
              (%expert-time-valid? (cadr claim) (*expert-current-time*))
             (list triple (caddr claim) claim))) (%expert-core-carriers triple))
      (let ((entry (%expert-forward-internal-rete-alpha-entry-for-triple pattern triple)))
         (if entry (list entry) '())))))

(define (%expert-forward-fresh-alpha-entries pattern)
  "(%expert-forward-fresh-alpha-entries pattern)
pattern's alpha-memory entries computed from every fact the queries see."
  (%expert-forward-internal-rete-alpha-filter-facts pattern (delete-duplicates (expert-query-facts))))

(define (%expert-forward-alpha-delta pattern entries)
  "(%expert-forward-alpha-delta pattern entries)
entries brought up to date with the dirty facts: each one's old entry dropped and its new one, if any, added."
  (fold (lambda (triple current)
          (let ((without (alist-delete triple current))
                 (matches (%expert-forward-core-alpha-entries pattern triple)))
             (append matches without)))
        entries
        %expert-forward-state-rete-dirty-facts))

(define (%expert-forward-alpha-time memory)
  "(%expert-forward-alpha-time memory)
The time an alpha memory was computed for."
  (cadr (caddr memory)))

(define (%expert-forward-internal-rete-update-alpha-entry memory)
  "(%expert-forward-internal-rete-update-alpha-entry memory)
An alpha memory brought up to date: by the dirty facts alone when the time is the same, else recomputed."
  (let* ((pattern (cadr memory))
          (entries (if (and (equal? (%expert-forward-alpha-time memory) (*expert-current-time*))
                           (equal? (caddr (caddr memory)) (%expert-forward-context-signature)))
                      (%expert-forward-alpha-delta pattern (list-ref memory 3))
                      (%expert-forward-fresh-alpha-entries pattern))))
    (list (car memory) pattern (list entries (*expert-current-time*) (%expert-forward-context-signature)) entries)))

(define (%expert-forward-internal-rete-refresh-alpha-memories!)
  "(%expert-forward-internal-rete-refresh-alpha-memories!)
Brings every alpha memory up to date, when facts changed or the time did."
  (when (or (pair? %expert-forward-state-rete-dirty-facts)
            (any (lambda (memory)
                   (or (not (equal? (%expert-forward-alpha-time memory) (*expert-current-time*)))
                       (not (equal? (caddr (caddr memory)) (%expert-forward-context-signature)))))
                 %expert-forward-state-rete-alpha-memories))
    (set! %expert-forward-state-rete-alpha-memories (map %expert-forward-internal-rete-update-alpha-entry %expert-forward-state-rete-alpha-memories))
    (set! %expert-forward-state-rete-dirty-facts '())))

(define (%expert-forward-new-alpha-memory! key pattern)
  "(%expert-forward-new-alpha-memory! key pattern)
Makes the alpha memory for key from the facts, keeps it, and answers (signature entries)."
  (let* ((entries (%expert-forward-fresh-alpha-entries pattern))
          (signature (list entries (*expert-current-time*) (%expert-forward-context-signature))))
    (set! %expert-forward-state-rete-alpha-memories (cons (list key pattern signature entries) (alist-delete key %expert-forward-state-rete-alpha-memories)))
    (list signature entries)))

(define (%expert-forward-internal-rete-alpha-candidates pattern)
  "(%expert-forward-internal-rete-alpha-candidates pattern)
The alpha memory a fact pattern reads, (signature entries): the shared one, or a new one."
  (let* ((key (%expert-forward-internal-rete-alpha-key pattern))
         (memory (assoc key %expert-forward-state-rete-alpha-memories)))
    (if memory
        (list (caddr memory) (list-ref memory 3))
        (%expert-forward-new-alpha-memory! key pattern))))

(define %expert-forward-agenda-signature (make-parameter #f))
(define (%expert-forward-internal-rete-global-signature)
  (let ((cache (%expert-forward-agenda-signature)))
    (if (and cache (car cache)) (cdr cache)
        (let ((signature (%expert-forward-compute-global-signature)))
          (when cache (set-car! cache #t) (set-cdr! cache signature))
          signature))))
(define (%expert-forward-compute-global-signature)
  "(%expert-forward-internal-rete-global-signature)
What an adapter node (a built-in goal) depends on: every fact with its CF and intervals, the negation snapshot and the time."
  (list (map (lambda (triple) (list triple (expert-query-fact-cf triple) (apply expert-fact-intervals triple)))
             (delete-duplicates (expert-query-facts)))
        *expert-negative-snapshot*
         (*expert-current-time*)
         ;; Core mutations have an explicit revision; serializing the entire
         ;; transitive proof graph for every adapter signature is unnecessary.
         ;; Snapshot/custom views retain their existing full-data fallback.
         (if (and (%expert-forward-tracked-signature?)
                  (not *expert-inference-claim-view*))
             (list *expert-claim-revision* *expert-core-input-revision*)
             (filter-map (lambda (triple)
               (and (%expert-core-complex? triple) (list triple (%expert-core-carriers triple))))
               (delete-duplicates (expert-query-facts))))))

;;; --- Beta memories: the tokens (environments) each prefix of a rule's body matches ---

(define (%expert-forward-joined-env env unified cf triple)
  "(%expert-forward-joined-env env unified cf triple)
A token joined with a fact: the unified environment, triple added to its support, its CF the weaker of the token's and the fact's."
  ;; The legacy path copied unified once to remove supports and again to remove
  ;; CF. Preserve its exact binding order and alias return rules in one pass.
  (let* ((supports (expert-env-supports unified))
         (add? (not (member triple supports)))
         (clean (filter (lambda (binding)
                          (and (not (eq? (car binding) '*cf*))
                               (or (not add?) (not (eq? (car binding) '*supports*)))))
                        unified)))
    (cons (cons '*cf* (min (expert-env-cf env) cf))
          (if add? (cons (cons '*supports* (cons triple supports)) clean) clean))))

(define (%expert-forward-internal-rete-join-alpha-entry pattern env entry)
  "(%expert-forward-internal-rete-join-alpha-entry pattern env entry)
A token joined with an alpha entry, (triple cf), for pattern; #f when they do not unify. Counts the join."
  (set! %expert-forward-state-rete-beta-join-count (+ %expert-forward-state-rete-beta-join-count 1))
  (let ((unified ((*expert-query-unifier*) pattern (car entry) env)))
    (and unified
      (let ((joined (%expert-forward-joined-env env unified (cadr entry) (car entry))))
        (if (or (> (length entry) 2) (assq '*claim-supports* env))
            (let ((claim (if (> (length entry) 2) (caddr entry)
                            (car (%expert-core-carriers (car entry))))))
              (%expert-core-with-carrier
                (%expert-core-with-carriers joined (%expert-core-env-carriers env)) claim))
            joined)))))

(define (%expert-forward-internal-rete-find-beta-pair input alpha provenance)
  "(%expert-forward-internal-rete-find-beta-pair input alpha provenance)
The remembered join of a token and an alpha entry, (input alpha result), or #f."
  (if (hash-table? provenance)
      (%expert-forward-internal-rete-find-beta-entry alpha
        (%expert-forward-internal-rete-input-row input provenance))
      (find (lambda (record) (and (equal? input (car record)) (equal? alpha (cadr record)))) provenance)))

(define (%expert-forward-internal-rete-find-beta-entry alpha row)
  "One exact alpha lookup after its input row was selected once."
  (and row
    (if (hash-table-ref/default row '%expert-core-alpha-buckets #f)
        (find (lambda (record) (equal? alpha (cadr record)))
          (hash-table-ref/default row (car alpha) '()))
        (hash-table-ref/default row alpha #f))))
(define (%expert-forward-input-bucket-key input)
  "A rejection key only; full borrowed input equality still selects the row."
  (filter (lambda (entry) (not (memq (car entry)
    '(*supports* *cf* *claim-supports* *claim-answer*)))) input))
(define (%expert-forward-internal-rete-input-row input index)
  (if (hash-table-ref/default index '%expert-core-input-buckets #f)
      (let ((row (assoc input (hash-table-ref/default index
                    (%expert-forward-input-bucket-key input) '()))))
        (and row (cdr row)))
      (hash-table-ref/default index input #f)))
(define (%expert-forward-core-pair-index provenance)
  "Bounded update-local buckets; every collision is checked with original equal?, FIRST record wins."
  (let ((index (make-hash-table)))
    (hash-table-set! index '%expert-core-input-buckets #t)
    (for-each (lambda (record)
      (let* ((input (car record)) (key (%expert-forward-input-bucket-key input))
             (rows (hash-table-ref/default index key '()))
             (old (assoc input rows)) (entries (if old (cdr old) (make-hash-table)))
             (alpha (cadr record)) (alpha-key (car alpha)))
        (unless old
          (hash-table-set! entries '%expert-core-alpha-buckets #t)
          (hash-table-set! index key (append rows (list (cons input entries)))))
        (hash-table-update! entries alpha-key (lambda (records) (append records (list record)))
          (lambda () '())))) provenance)
    index))

;; These indexes never enter a beta memory or global cell. Only synchronous pure
;; structural/symbol matching may use borrowed structural keys; unknown callbacks
;; keep the legacy path. A new update reads aliases anew, including their CFs and
;; ordered supports. Above the staging cap use the original lists, not a refusal.
(define %expert-forward-pair-index-limit 65536)
(define (%expert-forward-internal-rete-pair-index provenance)
  "Update-local input -> alpha -> FIRST provenance record, including failed joins."
  (if (any (lambda (record) (or (assq '*claim-supports* (car record))
                              (> (length (cadr record)) 2))) provenance)
      (%expert-forward-core-pair-index provenance)
  (let ((index (make-hash-table)))
    (for-each
      (lambda (record)
        (let* ((input (car record))
               (row (hash-table-ref/default index input #f))
               (entries (or row (make-hash-table))))
          (unless row (hash-table-set! index input entries))
          (unless (hash-table-contains? entries (cadr record))
            (hash-table-set! entries (cadr record) record))))
      provenance)
    index)))

(define (%expert-forward-internal-rete-membership-index tokens . kinds)
  "Update-local exact token membership, with original support/CF identity."
  (let ((kind (and (pair? kinds) (car kinds))) (index (make-hash-table)))
    (if (and kind (any (lambda (token)
          (if (eq? kind 'input) (assq '*claim-supports* token) (> (length token) 2))) tokens))
        (begin
          (hash-table-set! index '%expert-core-membership-buckets kind)
          (for-each (lambda (token)
            (let ((key (if (eq? kind 'input) (%expert-forward-input-bucket-key token) (car token))))
              (hash-table-update! index key (lambda (rows) (cons token rows)) (lambda () '())))) tokens))
        (for-each (lambda (token) (hash-table-set! index token #t)) tokens))
    index))

(define (%expert-forward-internal-rete-token-member? token tokens)
  "(%expert-forward-internal-rete-token-member? token tokens)
True if token is among tokens (equal?)."
  (if (hash-table? tokens)
      (let ((kind (hash-table-ref/default tokens '%expert-core-membership-buckets #f)))
        (if kind
            (and (member token (hash-table-ref/default tokens
              (if (eq? kind 'input) (%expert-forward-input-bucket-key token) (car token)) '())) #t)
            (hash-table-ref/default tokens token #f)))
      (and (member token tokens) #t)))

(define (%expert-forward-still-valid-join? old input entry old-inputs old-alpha)
  "(%expert-forward-still-valid-join? old input entry old-inputs old-alpha)
True if a remembered join can be reused: there is one, and its token and entry were both in the last inputs."
  (and old (%expert-forward-internal-rete-token-member? input old-inputs) (%expert-forward-internal-rete-token-member? entry old-alpha)))

(define (%expert-forward-internal-rete-beta-provenance-for-input input alphas goal old-inputs old-alpha old-provenance)
  "(%expert-forward-internal-rete-beta-provenance-for-input input alphas goal old-inputs old-alpha old-provenance)
A token's joins with every alpha entry, (input entry result): remembered ones reused, new ones made."
  ;; Hash the (potentially long) input environment once per row, not per alpha.
  (let* ((indexed? (hash-table? old-provenance))
          (row (and indexed? (%expert-forward-internal-rete-input-row input old-provenance)))
         (present? (and indexed? row (%expert-forward-internal-rete-token-member? input old-inputs))))
    (map (lambda (entry)
           (let ((old (if indexed?
                          (%expert-forward-internal-rete-find-beta-entry entry row)
                          (%expert-forward-internal-rete-find-beta-pair input entry old-provenance))))
             (if (if indexed?
                     (and old present? (%expert-forward-internal-rete-token-member? entry old-alpha))
                     (%expert-forward-still-valid-join? old input entry old-inputs old-alpha))
                 old
                 (list input entry (%expert-forward-internal-rete-join-alpha-entry goal input entry)))))
         alphas)))

(define (%expert-forward-internal-rete-beta-provenance inputs alphas goal old-inputs old-alpha old-provenance)
  "(%expert-forward-internal-rete-beta-provenance inputs alphas goal old-inputs old-alpha old-provenance)
Every token's joins with every alpha entry, remembered ones reused."
  (let* ((indexed? (and (or (eq? (*expert-query-unifier*) expert-unify)
                            (*expert-query-symbol-predicates?*))
                        (<= (length old-provenance) %expert-forward-pair-index-limit)
                        (<= (length old-inputs) %expert-forward-pair-index-limit)
                        (<= (length old-alpha) %expert-forward-pair-index-limit)))
         (pairs (if indexed? (%expert-forward-internal-rete-pair-index old-provenance) old-provenance))
          (tokens (if indexed? (%expert-forward-internal-rete-membership-index old-inputs 'input) old-inputs))
          (entries (if indexed? (%expert-forward-internal-rete-membership-index old-alpha 'alpha) old-alpha)))
    (append-map (lambda (input)
                  (%expert-forward-internal-rete-beta-provenance-for-input input alphas goal tokens entries pairs))
                inputs)))

(define (%expert-forward-cached-field cached n)
  "(%expert-forward-cached-field cached n)
Field n of a beta memory, or '() when there is none."
  (if cached (list-ref cached n) '()))

(define (%expert-forward-internal-rete-update-beta-delta node-key goal inputs alpha signature cached)
  "(%expert-forward-internal-rete-update-beta-delta node-key goal inputs alpha signature cached)
A positive beta node's new memory, joining only the token/entry pairs that changed."
  (let ((provenance (%expert-forward-internal-rete-beta-provenance inputs alpha goal
                                          (%expert-forward-cached-field cached 3) (%expert-forward-cached-field cached 4) (%expert-forward-cached-field cached 5))))
    (list node-key signature (filter-map caddr provenance) inputs alpha provenance)))

(define (%expert-forward-adapter-matches goal inputs depth)
  "(%expert-forward-adapter-matches goal inputs depth)
A built-in goal's matches for each token, asked of the backward evaluator, each as certain as the weaker of token and solution."
  (append-map (lambda (env)
                (map (lambda (solution)
                       (cons (cons '*cf* (min (expert-env-cf env) (expert-env-cf solution))) (alist-delete '*cf* solution eq?)))
                     ((*expert-forward-adapter-query*) goal env (+ depth 1) '() (*expert-current-time*))))
              inputs))

(define (%expert-forward-remember-beta! record)
  "(%expert-forward-remember-beta! record)
Keeps a beta memory, replacing the node's old one. Answers its matches."
  (set! %expert-forward-state-rete-beta-memories (cons record (alist-delete (car record) %expert-forward-state-rete-beta-memories)))
  (caddr record))

(define (%expert-forward-stage-signature goal inputs alpha)
  "(%expert-forward-stage-signature goal inputs alpha)
What a beta node's matches depend on: its goal and inputs, its alpha memory's signature (a fact pattern) or the global one (a built-in), and the time."
  (list goal inputs (and alpha (car alpha)) (if alpha #f (%expert-forward-internal-rete-global-signature))
        (*expert-current-time*) (%expert-forward-context-signature)))

(define (%expert-forward-internal-rete-run-stage node-key goal inputs depth)
  "(%expert-forward-internal-rete-run-stage node-key goal inputs depth)
The tokens one body goal passes on from inputs: the beta node's remembered ones when nothing changed, else computed and remembered."
  (let* ((alpha (and (%expert-forward-internal-rete-spo-goal? goal) (%expert-forward-internal-rete-alpha-candidates goal)))
         (signature (%expert-forward-stage-signature goal inputs alpha))
          (old (assoc node-key %expert-forward-state-rete-beta-memories))
          ;; A scoped matching policy change invalidates token/fact results too,
          ;; even if the alpha entries and input tokens happen to be identical.
          (cached (and old (equal? (list-ref (cadr old) 5) (%expert-forward-context-signature)) old)))
    (cond ((and cached (equal? (cadr cached) signature)) (caddr cached))
          (alpha (%expert-forward-remember-beta! (%expert-forward-internal-rete-update-beta-delta node-key goal inputs (cadr alpha) signature cached)))
          (else (%expert-forward-remember-beta! (list node-key signature (%expert-forward-adapter-matches goal inputs depth) inputs #f '()))))))

(define (%expert-forward-conjuncts goal)
  "(%expert-forward-conjuncts goal)
Ordered conjunction leaves for shared delta stages; other built-ins stay adapters.
The rule's original body remains intact for activation identity and specificity."
  (if (and (*expert-forward-conjunction-stages?*) (pair? goal) (eq? (car goal) 'and))
      (append-map %expert-forward-conjuncts (cdr goal))
      (list goal)))

(define (%expert-forward-internal-rete-rule-matches rule-index rule)
  "(%expert-forward-internal-rete-rule-matches rule-index rule)
The tokens that satisfy a rule's whole body, through the beta nodes of its body's prefixes."
  (let loop ((goals (append-map %expert-forward-conjuncts (cadr rule))) (stage 0) (tokens (list '())) (prefix '()))
    (if (null? goals)
        tokens
        (let ((next-prefix (append prefix (list (car goals)))))
          (loop (cdr goals) (+ stage 1) (%expert-forward-internal-rete-run-stage (list 'beta next-prefix) (car goals) tokens stage) next-prefix)))))

;;; --- The agenda ----------------------------------------------------------------------------
;;; An activation: (key head cf justification salience specificity recency
;;; rule-index match-index); its justification (rule rule-index supports).

(define (%expert-forward-ground-triple? term)
  "(%expert-forward-ground-triple? term)
True if term is a triple with no variable in it: a fact a rule can conclude."
  (and (pair? term) (= (length term) 3) (not (any expert-variable? term))))

(define (%expert-forward-activation rule-index rule match-index env)
  "(%expert-forward-activation rule-index rule match-index env)
The activation of a rule's match env: its key, its head instantiated, its CF, justification and agenda order."
  (let ((head (car rule)) (body (cadr rule)))
    (append (list (%expert-forward-internal-activation-key rule-index head body env)
          (%expert-forward-internal-instantiate-term head env)
          (* (caddr rule) (expert-env-cf env))
          (list 'rule rule-index (expert-env-supports env))
          (expert-rule-salience rule)
          (length body)
          (expert-support-recency env)
          rule-index
           match-index)
      (let* ((supports (%expert-core-env-carriers env)) (refs (map %expert-core-ref supports))
             (original (list-ref %expert-forward-state-rete-compiled-rules rule-index))
             (claim (%expert-core-conclude (%expert-forward-internal-instantiate-term head env)
                  (* (caddr rule) (expert-env-cf env)) (%expert-core-env-carriers env)
                  (list 'rule rule-index original refs
                    (%expert-forward-internal-instantiate-term head env) (* (caddr rule) (expert-env-cf env))))))
        (list (append claim (list (%expert-core-bindings env) refs
          (and (%expert-core-date-rule? original) (%expert-core-context-source))
          *expert-core-input-revision* (*expert-current-time*))))))))

(define (%expert-forward-node-activations node)
  "(%expert-forward-node-activations node)
The activations of one compiled rule, (rule-index . rule), whose heads are ground triples, in match order."
  (filter (lambda (activation) (and activation (%expert-forward-ground-triple? (cadr activation))))
          (map (lambda (indexed-match) (%expert-forward-activation (car node) (cdr node) (car indexed-match) (cdr indexed-match)))
               (expert-indexed (%expert-forward-internal-rete-rule-matches (car node) (cdr node))))))

(define (%expert-forward-sortable activation)
  "(%expert-forward-sortable activation)
An activation in the comparator's six slots: (activation salience specificity recency rule-index match-index)."
  (cons activation (list-tail activation 4)))

(define (%expert-forward-internal-build-agenda)
  "(%expert-forward-internal-build-agenda)
Every current rule activation, in the shared firing order (sort-activations)."
  (%expert-forward-internal-rete-ensure-network!)
  (%expert-forward-internal-rete-refresh-alpha-memories!)
  (parameterize ((%expert-forward-agenda-signature
                  (and (%expert-forward-tracked-signature?) (cons #f #f))))
    (map car (expert-sort-activations (map %expert-forward-sortable
      (append-map %expert-forward-node-activations %expert-forward-state-rete-nodes))))))

;;; --- Retained justifications --------------------------------------------------------------
;;; The agenda and its two indexes are kept between run-inference calls. Records
;;; are (key head justification cf supporting-facts). The indexes are hash tables
;;; from a triple to the keys of the records it supports (or that derive it).

(define %expert-forward-state-activation-records '())
(define %expert-forward-state-fact-activation-index (make-hash-table))
(define %expert-forward-state-derived-activation-index (make-hash-table))
(define %expert-forward-state-pending-retracted-facts '())

(define (expert-clear-inference-justifications!)
  "(expert-clear-inference-justifications!)
Forgets the retained justifications, their indexes, pending retractions, and the network's memories."
  (set! %expert-forward-state-activation-records '())
  (set! %expert-forward-state-fact-activation-index (make-hash-table))
  (set! %expert-forward-state-derived-activation-index (make-hash-table))
  (set! %expert-forward-state-pending-retracted-facts '())
  (set! %expert-forward-state-rete-alpha-memories '())
  (set! %expert-forward-state-rete-beta-memories '())
  (set! %expert-forward-state-rete-dirty-facts '()))

(define (%expert-forward-note-retracted! triple)
  "(%expert-forward-note-retracted! triple)
Queues a retracted base fact, whose justifications the next run-inference takes back."
  (set! %expert-forward-state-pending-retracted-facts (cons triple %expert-forward-state-pending-retracted-facts)))

;; what the knowledge base and the rule base tell this module
(expert-on-kb-event 'justifications-cleared expert-clear-inference-justifications!)
(expert-on-kb-event 'fact-retracted %expert-forward-note-retracted!)
(expert-on-kb-event 'fact-dirty %expert-forward-internal-rete-mark-fact-dirty!)
(expert-on-rules-changed (lambda () (set! %expert-forward-state-rete-compiled-rules #f)))

(define (%expert-forward-internal-index-add! index key value)
  "(%expert-forward-internal-index-add! index key value)
Adds value to an index's list for key, once."
  (hash-table-update! index key
                      (lambda (values) (if (member value values) values (cons value values)))
                      (lambda () '())))

(define (%expert-forward-internal-index-keys index triple)
  "(%expert-forward-internal-index-keys index triple)
The record keys an index holds for triple."
  (hash-table-ref/default index triple '()))

(define (%expert-forward-record-supports record)
  "(%expert-forward-record-supports record)
The facts a retained record rests on."
  (list-ref record 4))

(define (%expert-forward-index-record! record)
  "(%expert-forward-index-record! record)
Indexes a record: under the fact it derives, and under each fact it rests on."
  (%expert-forward-internal-index-add! %expert-forward-state-derived-activation-index (cadr record) (car record))
  (for-each (lambda (fact) (%expert-forward-internal-index-add! %expert-forward-state-fact-activation-index fact (car record))) (%expert-forward-record-supports record)))

(define (%expert-forward-internal-rebuild-activation-indexes!)
  "(%expert-forward-internal-rebuild-activation-indexes!)
Rebuilds both indexes from the retained records."
  (set! %expert-forward-state-fact-activation-index (make-hash-table))
  (set! %expert-forward-state-derived-activation-index (make-hash-table))
  (for-each %expert-forward-index-record! %expert-forward-state-activation-records))

(define (%expert-forward-internal-replace-activation-record records record)
  "(%expert-forward-internal-replace-activation-record records record)
records with record in place of any with the same key, at the front."
  (cons record (alist-delete (car record) records)))

(define (%expert-forward-records-keyed records keys)
  "(%expert-forward-records-keyed records keys)
The records whose keys are among keys."
  (filter (lambda (record) (member (car record) keys)) records))

(define (expert-justifications-for-fact triple)
  "(expert-justifications-for-fact triple)
The retained records that derive triple."
  (%expert-forward-records-keyed %expert-forward-state-activation-records (%expert-forward-internal-index-keys %expert-forward-state-derived-activation-index triple)))

;;; --- Derived facts in working memory ----------------------------------------------------------

(define (%expert-forward-internal-set-fact-cf! triple cf)
  "(%expert-forward-internal-set-fact-cf! triple cf)
Sets a fact's CF, as a new assertion (touch-fact)."
  (hash-table-set! *expert-cf-kb* triple cf)
  (expert-touch-fact triple))

(define (%expert-forward-internal-remove-fact-cf! triple)
  "(%expert-forward-internal-remove-fact-cf! triple)
Drops a fact's CF."
  (hash-table-delete! *expert-cf-kb* triple))

(define (%expert-forward-internal-remove-working-triple! triple)
  "(%expert-forward-internal-remove-working-triple! triple)
Takes a derived triple out of working memory and marks it changed."
  (set! *expert-working-memory* (remove (lambda (entry) (equal? (list (car entry) (cadr entry) (caddr entry)) triple))
                                 *expert-working-memory*))
  (%expert-forward-internal-rete-mark-fact-dirty! triple))

(define (%expert-forward-internal-derived-fact-present? triple)
  "(%expert-forward-internal-derived-fact-present? triple)
True if triple is in working memory now."
  (apply expert-working-memory-contains? triple))

;;; --- When a derived fact holds -------------------------------------------------------------------
;;; A firing's conclusion holds while the facts it used all hold: the
;;; intersection of their intervals. Facts that never hold together (a count over
;;; a day's hours, a rule comparing two hours) give it the span they cover. A
;;; derived fact holds whenever one of its firings' conclusions does. Facts with
;;; no interval leave it always. An interval is (start . end), #f unbounded.

(define (%expert-forward-later-start a b)
  "(%expert-forward-later-start a b)
The later of two starts, #f (unbounded) giving way to the other."
  (cond ((not a) b) ((not b) a) (else (max a b))))

(define (%expert-forward-earlier-end a b)
  "(%expert-forward-earlier-end a b)
The earlier of two ends, #f (unbounded) giving way to the other."
  (cond ((not a) b) ((not b) a) (else (min a b))))

(define (%expert-forward-internal-interval-intersection a b)
  "(%expert-forward-internal-interval-intersection a b)
The interval two intervals share, or #f when they do not overlap."
  (let ((start (%expert-forward-later-start (car a) (car b)))
        (end (%expert-forward-earlier-end (cdr a) (cdr b))))
    (and (or (not start) (not end) (< start end)) (cons start end))))

(define (%expert-forward-internal-interval-hull intervals)
  "(%expert-forward-internal-interval-hull intervals)
The span of intervals: from the earliest start to the latest end, each #f if any is unbounded."
  (cons (and (every car intervals) (apply min (map car intervals)))
        (and (every cdr intervals) (apply max (map cdr intervals)))))

(define (%expert-forward-intersect-sets acc ivs)
  "(%expert-forward-intersect-sets acc ivs)
Where two sets of intervals overlap: each pair's intersection, once each."
  (delete-duplicates (append-map (lambda (a) (filter-map (lambda (b) (%expert-forward-internal-interval-intersection a b)) ivs)) acc)))

(define (%expert-forward-internal-firing-intervals supports)
  "(%expert-forward-internal-firing-intervals supports)
When a firing's conclusion holds, from the facts it used: #f for always, else the intervals they all hold in, or their span when they never do together."
  (let ((timed (filter-map expert-holds-intervals supports)))
    (if (null? timed)
        #f
        (let ((both (fold (lambda (ivs acc) (%expert-forward-intersect-sets acc ivs)) (car timed) (cdr timed))))
          (if (pair? both) both (list (%expert-forward-internal-interval-hull (apply append timed))))))))

(define (%expert-forward-starts-before? a b)
  "(%expert-forward-starts-before? a b)
True if interval a starts before b: an unbounded start first."
  (and (car b) (or (not (car a)) (< (car a) (car b)))))

(define (%expert-forward-meets? earlier later)
  "(%expert-forward-meets? earlier later)
True if later starts no later than earlier ends: they meet or overlap."
  (or (not (cdr earlier)) (not (car later)) (<= (car later) (cdr earlier))))

(define (%expert-forward-join earlier later)
  "(%expert-forward-join earlier later)
Two intervals that meet as one: earlier's start to the later of their ends."
  (cons (car earlier) (and (cdr earlier) (cdr later) (max (cdr earlier) (cdr later)))))

(define (%expert-forward-internal-merge-intervals intervals)
  "(%expert-forward-internal-merge-intervals intervals)
intervals in start order, those that meet or overlap joined: [0,1) and [1,2) are [0,2)."
  (reverse
   (fold (lambda (iv acc)
           (if (and (pair? acc) (%expert-forward-meets? (car acc) iv))
               (cons (%expert-forward-join (car acc) iv) (cdr acc))
               (cons iv acc)))
         '()
         (sort intervals %expert-forward-starts-before?))))

(define (%expert-forward-internal-derived-intervals records)
  "(%expert-forward-internal-derived-intervals records)
When a derived fact holds, from its firings' records: #f for always, else the union of their intervals, those that meet joined."
  (let ((each (map (lambda (record) (%expert-forward-internal-firing-intervals (%expert-forward-record-supports record))) records)))
    (if (memq #f each) #f (%expert-forward-internal-merge-intervals (apply append each)))))

;;; --- Truth maintenance ----------------------------------------------------------------------------

(define (%expert-forward-restore-or-drop-cf! triple old-cf base-cf)
  "(%expert-forward-restore-or-drop-cf! triple old-cf base-cf)
A fact no firing derives any more: its base CF back if it is a base fact, else its CF and recency gone."
  (if base-cf
      (unless (equal? old-cf base-cf) (%expert-forward-internal-set-fact-cf! triple base-cf))
      (begin (%expert-forward-internal-remove-fact-cf! triple)
             (hash-table-delete! *expert-recency-kb* triple))))

(define (%expert-forward-retire-derived! triple old-cf base-cf old-present?)
  "(%expert-forward-retire-derived! triple old-cf base-cf old-present?)
Takes a fact no firing derives out of working memory, with its window, and restores or drops its CF. Answers whether anything was there to change."
  (%expert-forward-internal-remove-working-triple! triple)
  (expert-set-derived-intervals! triple #f)
  (%expert-forward-restore-or-drop-cf! triple old-cf base-cf)
  (or old-present? old-cf))

(define (%expert-forward-combined-record-cf records base-cf)
  "(%expert-forward-combined-record-cf records base-cf)
The CF a fact's firings give it together, combined with its base CF (0.0 for none)."
  (if (any (lambda (r) (> (length r) 5)) records)
      (let* ((summaries (%expert-core-derived (cadar records)))
             (base (%expert-core-base (cadar records)))
             (values (append (map caddr base) (map caddr summaries))))
        (if (and (= (length summaries) 1)
                 (every (lambda (c) (equal? (%expert-core-scope c) (%expert-core-scope (car summaries)))) base))
            (expert-combine-cf (or base-cf 0.0) (caddr (car summaries)))
            ;; No invented shared scope across different windows/sources.
            (fold (lambda (cf best) (if (> (abs cf) (abs best)) cf best)) (car values) (cdr values))))
      (fold (lambda (record cf) (expert-combine-cf cf (list-ref record 3))) (or base-cf 0.0) records)))

(define (%expert-forward-keep-derived! triple records old-present?)
  "(%expert-forward-keep-derived! triple records old-present?)
Keeps a believed derived fact in working memory (added, with its first record's justification, if it was not there) and sets its window."
  (unless old-present?
    (set! *expert-working-memory* (cons (append triple (list-ref (car records) 2)) *expert-working-memory*)))
  (expert-set-derived-intervals! triple (%expert-forward-internal-derived-intervals records)))

(define (%expert-forward-drop-derived! triple)
  "(%expert-forward-drop-derived! triple)
Takes a derived fact no longer believed out of working memory, with its window."
  (%expert-forward-internal-remove-working-triple! triple)
  (expert-set-derived-intervals! triple #f))

(define (%expert-forward-recombine-derived! triple records old-cf base-cf old-present?)
  "(%expert-forward-recombine-derived! triple records old-cf base-cf old-present?)
Sets a derived fact from its firings: their combined CF, and its presence by the threshold. Answers whether its CF or presence changed."
  (let* ((combined (%expert-forward-combined-record-cf records base-cf))
          ;; Annotated records are independent claims, not a triple-wide
          ;; confidence vote across disjoint windows or different sources.
          (annotated (%expert-core-derived triple))
          (present? (if (pair? annotated)
            (any (lambda (c) (>= (abs (caddr c)) (expert-claim-threshold))) annotated)
            (>= (abs combined) (expert-claim-threshold)))))
    (unless (equal? old-cf combined) (%expert-forward-internal-set-fact-cf! triple combined))
    (if present? (%expert-forward-keep-derived! triple records old-present?) (%expert-forward-drop-derived! triple))
    (or (not (equal? old-cf combined)) (not (equal? old-present? present?)))))

(define (%expert-forward-internal-recompute-derived-fact! triple)
  "(%expert-forward-internal-recompute-derived-fact! triple)
Brings a derived fact in line with the firings that still derive it: its presence, CF and window. Answers whether it changed."
  (let ((base-cf (hash-table-ref/default *expert-base-cf-kb* triple #f))
        (records (expert-justifications-for-fact triple))
        (old-cf (hash-table-ref/default *expert-cf-kb* triple #f))
        (old-present? (%expert-forward-internal-derived-fact-present? triple)))
    (%expert-forward-core-derived! triple records base-cf)
    (if (null? records)
        (%expert-forward-retire-derived! triple old-cf base-cf old-present?)
        (%expert-forward-recombine-derived! triple records old-cf base-cf old-present?))))
(define (%expert-forward-core-derived! triple records base-cf)
  "Core metadata is reconciled by the retained Rete's actual activation records, never a parallel chainer."
  (let* ((old (%expert-core-derived triple))
         (annotated (filter-map (lambda (r) (and (> (length r) 5) (list-ref r 5))) records))
         (new (if (pair? annotated) (%expert-core-summarize annotated)
                  (if (null? records) '()
                      (list (%expert-core-conclude triple (%expert-forward-combined-record-cf records base-cf)
                        (append-map (lambda (r)
                          (filter-map (lambda (f)
                            (let ((cs (%expert-core-carriers f))) (and (pair? cs) (car cs))))
                            (%expert-forward-record-supports r))) records)))))))
    (if (null? new) (hash-table-delete! *expert-derived-claim-kb* triple)
        (hash-table-set! *expert-derived-claim-kb* triple new))
    (unless (equal? old new)
      (for-each (lambda (c) (%expert-core-invalidate-live-scope! (%expert-core-scope c)))
        (append old new))
      (set! *expert-claim-revision* (+ 1 *expert-claim-revision*))
      (%expert-forward-internal-rete-mark-fact-dirty! triple))))

(define (%expert-forward-internal-activation->record activation)
  "(%expert-forward-internal-activation->record activation)
An agenda activation as a retained record, (key head justification cf supports)."
  (let ((justification (list-ref activation 3)))
    (append (list (car activation) (cadr activation) justification (caddr activation) (list-ref justification 2))
      (if (> (length activation) 9) (list (list-ref activation 9)) '()))))

(define (%expert-forward-merged-records old-records agenda)
  "(%expert-forward-merged-records old-records agenda)
The records once the agenda is applied: each activation's record in place of its old one, and only the agenda's kept."
  (%expert-forward-records-keyed (fold (lambda (activation records) (%expert-forward-internal-replace-activation-record records (%expert-forward-internal-activation->record activation)))
                         old-records agenda)
                  (map car agenda)))

(define (%expert-forward-affected-heads agenda old-records)
  "(%expert-forward-affected-heads agenda old-records)
Every fact the agenda or the old records derive, once each: those to bring in line."
  (delete-duplicates (append (map cadr agenda) (map cadr old-records))))

(define %expert-forward-reconcile-stamp #f)
(define %expert-forward-reconcile-input-stamp #f)
(define %expert-forward-reconcile-index-limit 4096)
(define (%expert-forward-current-input-stamp)
  (list *expert-core-input-revision* *expert-rules*
    (*expert-current-time*) (%expert-forward-context-signature)))
(define (%expert-forward-record-head-index records)
  (let ((index (make-hash-table)))
    (for-each (lambda (record)
      (hash-table-update! index (cadr record)
        (lambda (rows) (cons record rows)) (lambda () '()))) records)
    index))
(define (%expert-forward-reconcile-heads agenda old-records new-records)
  "Skip only structurally unchanged per-head records under unchanged input context."
  (let ((heads (%expert-forward-affected-heads agenda old-records)))
    (if (and (%expert-forward-tracked-signature?)
             (<= (length old-records) %expert-forward-reconcile-index-limit)
             (<= (length new-records) %expert-forward-reconcile-index-limit)
             (equal? %expert-forward-reconcile-input-stamp (%expert-forward-current-input-stamp)))
        (let ((old (%expert-forward-record-head-index old-records))
              (new (%expert-forward-record-head-index new-records)))
          (filter (lambda (head)
            (not (equal? (hash-table-ref/default old head '())
                         (hash-table-ref/default new head '())))) heads))
        heads)))
(define (%expert-forward-current-reconcile-stamp)
  (list *expert-claim-revision* *expert-core-input-revision*
    (*expert-current-time*) (%expert-forward-context-signature)))
(define (%expert-forward-internal-reconcile-activation-set! agenda)
  "(%expert-forward-internal-reconcile-activation-set! agenda)
Makes the retained records the agenda's, and brings every affected derived fact in line. Answers whether the records changed."
  (let* ((old-records %expert-forward-state-activation-records)
          (new-records (%expert-forward-merged-records old-records agenda))
          (changed? (not (%expert-forward-internal-state-equal? old-records new-records))))
    (if (and (not changed?) (equal? %expert-forward-reconcile-stamp (%expert-forward-current-reconcile-stamp)))
        #f
        (let ((heads (%expert-forward-reconcile-heads agenda old-records new-records)))
    (set! %expert-forward-state-activation-records new-records)
    (%expert-forward-internal-rebuild-activation-indexes!)
    (for-each %expert-forward-internal-recompute-derived-fact! heads)
    (set! %expert-forward-reconcile-input-stamp (%expert-forward-current-input-stamp))
    (set! %expert-forward-reconcile-stamp (%expert-forward-current-reconcile-stamp))
    changed?))))

(define (%expert-forward-recompute-and-report-lost head)
  "(%expert-forward-recompute-and-report-lost head)
Brings a derived fact in line; answers it in a list if that took it out of working memory, else '()."
  (let ((was-present? (%expert-forward-internal-derived-fact-present? head)))
    (%expert-forward-internal-recompute-derived-fact! head)
    (if (and was-present? (not (%expert-forward-internal-derived-fact-present? head))) (list head) '())))

(define (%expert-forward-withdraw-supports-of! fact)
  "(%expert-forward-withdraw-supports-of! fact)
Drops the records resting on a retracted fact and brings the facts they derived in line. Answers the derived facts that went, the last found first, which are retracted in turn."
  (let* ((keys (%expert-forward-internal-index-keys %expert-forward-state-fact-activation-index fact))
         (heads (map cadr (%expert-forward-records-keyed %expert-forward-state-activation-records keys))))
    (set! %expert-forward-state-activation-records (remove (lambda (record) (member (car record) keys)) %expert-forward-state-activation-records))
    (%expert-forward-internal-rebuild-activation-indexes!)
    (reverse (append-map %expert-forward-recompute-and-report-lost (delete-duplicates heads)))))

(define (%expert-forward-internal-invalidate-retracted-supports!)
  "(%expert-forward-internal-invalidate-retracted-supports!)
Takes back every justification rooted in a retracted fact, following the derived facts that go with them."
  (let loop ((queue %expert-forward-state-pending-retracted-facts))
    (if (null? queue)
        (set! %expert-forward-state-pending-retracted-facts '())
        (loop (append (cdr queue) (%expert-forward-withdraw-supports-of! (car queue)))))))

;;; --- run-inference -------------------------------------------------------------------------------------

(define (%expert-forward-internal-derived-state)
  "(%expert-forward-internal-derived-state)
Each derived triple with its CF and when it holds, so a changed window is a change the closure goes on for."
  (map (lambda (entry)
         (let ((triple (list (car entry) (cadr entry) (caddr entry))))
           (cons triple (list (apply expert-fact-cf triple) (expert-holds-intervals triple)))))
       *expert-working-memory*))

(define (%expert-forward-internal-state-equal? a b)
  "(%expert-forward-internal-state-equal? a b)
True if two derived states (or record lists) hold the same entries, in any order."
  (and (= (length a) (length b))
       (every (lambda (entry) (and (member entry b) #t)) a)))

(define (%expert-forward-internal-snapshot-facts)
  "(%expert-forward-internal-snapshot-facts)
Every distinct fact with its CF: the negation snapshot, ((triple . cf) ...)."
  (map (lambda (triple) (cons triple (apply expert-fact-cf triple)))
       (delete-duplicates (expert-all-spo-facts))))

;; how many rounds a closure may take before it is taken to diverge
(define %expert-forward-max-rounds 1000)

(define (%expert-forward-closure-round)
  "(%expert-forward-closure-round)
One round of the positive closure: the agenda applied to the retained records. Answers whether it changed anything."
  (expert-reset-memo)
  (let* ((before (%expert-forward-internal-derived-state))
         (records-changed? (%expert-forward-internal-reconcile-activation-set! (%expert-forward-internal-build-agenda))))
    (or records-changed? (not (%expert-forward-internal-state-equal? before (%expert-forward-internal-derived-state))))))

(define (%expert-forward-internal-run-positive-closure)
  "(%expert-forward-internal-run-positive-closure)
Takes back retracted supports, then applies the agenda round after round until nothing changes. Answers working memory."
  (%expert-forward-internal-invalidate-retracted-supports!)
  (let loop ((rounds 0))
    (when (> rounds %expert-forward-max-rounds) (error "run-inference: positive closure did not converge"))
    (if (%expert-forward-closure-round) (loop (+ rounds 1)) *expert-working-memory*)))

(define (%expert-forward-negation-round)
  "(%expert-forward-negation-round)
One round of negation: the facts snapshot for (not ...) goals, then the positive closure over it. Answers the derived state before and after."
  (let ((input-state (%expert-forward-internal-derived-state)))
    (set! *expert-negative-snapshot* (%expert-forward-internal-snapshot-facts))
    (set! *expert-negative-claim-snapshot*
      (map (lambda (row) (cons (car row) (%expert-core-carriers (car row)))) *expert-negative-snapshot*))
    (%expert-forward-internal-run-positive-closure)
    (cons input-state (%expert-forward-internal-derived-state))))

(define (%expert-forward-diverged! message)
  "(%expert-forward-diverged! message)
Resets derived state to the base KB, not the pre-run derived graph, and raises message."
  (expert-reset-derived-state)
  (error message))

(define (%expert-forward-stratified-closure)
  "(%expert-forward-stratified-closure)
Negation rounds until the derived state is stable; a state met again is a cycle (non-stratified negation) and an error. Answers working memory."
  (let loop ((seen (list (%expert-forward-internal-derived-state))) (rounds 0))
    (when (> rounds %expert-forward-max-rounds) (%expert-forward-diverged! "run-inference: did not converge after 1000 negation rounds"))
    (let* ((states (%expert-forward-negation-round))
           (output-state (cdr states)))
      (cond ((%expert-forward-internal-state-equal? (car states) output-state) *expert-working-memory*)
            ((member output-state seen) (%expert-forward-diverged! "run-inference: non-convergent negation cycle"))
            (else (loop (cons output-state seen) (+ rounds 1)))))))

(define (expert-run-inference)
  "(expert-run-inference)
Brings forward-chained working memory to a stable closure, incrementally from the last run. A negation cycle that never settles is an error, rather than an arbitrary state. Answers working memory."
  (let ((old-negative *expert-negative-snapshot*)
        (old-view *expert-inference-fact-view*)
        (old-claims *expert-inference-claim-view*)
        (old-negative-claims *expert-negative-claim-snapshot*))
    (dynamic-wind
      (lambda ()
        (set! *expert-negative-snapshot* #f)
        (set! *expert-inference-fact-view* #f)
        (set! *expert-inference-claim-view* #f)
        (set! *expert-negative-claim-snapshot* #f)
        (expert-reset-memo))
      %expert-forward-stratified-closure
      (lambda ()
        (set! *expert-negative-snapshot* old-negative)
        (set! *expert-inference-fact-view* old-view)
        (set! *expert-inference-claim-view* old-claims)
        (set! *expert-negative-claim-snapshot* old-negative-claims)
        (expert-reset-memo)))))
)
