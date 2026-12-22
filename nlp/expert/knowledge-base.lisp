(require "context-state.lisp")
(expert-state-module
;;; Adapted with owner authorization from 9af692cc77d756cd12ad51c3f05708090f0cb6ed.
;;; knowledge-base.lisp -- the expert system's knowledge: OAV frames, SPO triples
;;; with certainty factors, validity intervals and recency, working memory, the
;;; class hierarchy, and the OAV/SPO bridge (specs/00-libraries-and-tests.md).
;;;
;;; The globals remain the legacy default; expert-state-module routes engine
;;; calls in an explicit owner scope to that context's cells. Rules, queries
;;; and views there all read the same owned knowledge base. Everything else here
;;; is small procedures over them. The inference modules that keep caches of it
;;; (backward-chaining's memo, forward-chaining's Rete memories and
;;; justifications) register for its events with on-kb-event, so this library
;;; needs neither of them.




;;; --- Events, for the modules that keep caches of the knowledge base ---------
;;;   facts-changed           a fact was added, changed or removed, or all reset
;;;   justifications-cleared  derived facts were reset; their justifications go too
;;;   fact-retracted (triple) a base fact was retracted
;;;   fact-dirty (triple)     a fact's presence, CF, recency or window changed

;; event -> the procedures listening for it, in the order they registered
(define %expert-kb-listeners (make-hash-table))

(define (expert-on-kb-event event proc)
	"(expert-on-kb-event event proc)
Calls proc whenever event happens: facts-changed and justifications-cleared with no arguments, fact-retracted and fact-dirty with the triple. Answers event."
	(hash-table-update! %expert-kb-listeners event (lambda (procs) (append procs (list proc))) (lambda () '()))
	event)

(define (%expert-kb-notify event . args)
	"(%expert-kb-notify event arg ...)
Calls every listener of event with args."
	(for-each (lambda (proc) (apply proc args)) (hash-table-ref/default %expert-kb-listeners event '())))

(define (%expert-kb-notify-fact-changed triple)
	"(%expert-kb-notify-fact-changed triple)
Tells the listeners that triple changed (fact-dirty), then that the facts did (facts-changed)."
	(%expert-kb-notify 'fact-dirty triple)
	(%expert-kb-notify 'facts-changed))

(define (%expert-kb-notify-derived-reset)
	"(%expert-kb-notify-derived-reset)
Tells the listeners that the derived facts and their justifications are gone."
	(%expert-kb-notify 'justifications-cleared)
	(%expert-kb-notify 'facts-changed))

;; Where query-spo finds its facts: all-spo-facts, unless the query evaluator
;; installs its own view (backward-chaining's query-facts).
(define %expert-kb-fact-source #f)

(define (expert-set-fact-source! thunk)
	"(expert-set-fact-source! thunk)
Makes query-spo read its facts from (thunk), or from all-spo-facts when thunk is #f."
	(set! %expert-kb-fact-source thunk))

(define (expert-kb-replaced!)
	"(expert-kb-replaced!)
Tells the inference caches that the whole knowledge base was replaced (load-kb does)."
	(%expert-kb-notify-derived-reset))

;;; --- OAV store: frames, (object (attribute . value) ...) --------------------

(define *expert-oav-kb* '())

(define (%expert-kb-frame object)
	"(%expert-kb-frame object)
The frame of object in the OAV store, (object (attribute . value) ...), or #f."
	(assoc object *expert-oav-kb*))

(define (%expert-kb-slot frame attribute)
	"(%expert-kb-slot frame attribute)
The (attribute . value) pair of frame, or #f."
	(assoc attribute (cdr frame)))

(define (%expert-kb-add-slot! frame attribute value)
	"(%expert-kb-add-slot! frame attribute value)
Puts a new (attribute . value) pair at the front of frame's slots."
	(set-cdr! frame (cons (cons attribute value) (cdr frame))))

(define (%expert-kb-add-frame! object attribute value)
	"(%expert-kb-add-frame! object attribute value)
Puts a new frame for object, with one slot, at the front of the OAV store."
	(set! *expert-oav-kb* (cons (list object (cons attribute value)) *expert-oav-kb*)))

(define (%expert-kb-set-in-frame! frame attribute value)
	"(%expert-kb-set-in-frame! frame attribute value)
Sets attribute in frame: the slot's value in place if it has one, else a new slot."
	(let ((slot (%expert-kb-slot frame attribute)))
		(if slot
			(set-cdr! slot value)
			(%expert-kb-add-slot! frame attribute value))))

(define (expert-set-oav object attribute value)
	"(expert-set-oav object attribute value)
Sets an attribute's value on an object in the OAV store, in place. Answers value."
	(let ((frame (%expert-kb-frame object)))
		(if frame
			(%expert-kb-set-in-frame! frame attribute value)
			(%expert-kb-add-frame! object attribute value)))
	value)

(define (%expert-kb-with-value current value)
	"(%expert-kb-with-value current value)
A slot's value once value is added to it: value alone into an empty slot, consed onto a list, or a list of both with a single value."
	(cond ((null? current) value)
	      ((list? current) (cons value current))
	      (else (list value current))))

(define (expert-add-oav subject attribute value)
	"(expert-add-oav subject attribute value)
Adds a value to an attribute: set alone into an empty slot, prepended to a list, or making a list of a single value and it."
	(expert-set-oav subject attribute (%expert-kb-with-value (expert-get-oav subject attribute) value)))

(define (expert-get-oav object attribute)
	"(expert-get-oav object attribute)
An attribute's value for an object, or '() if it has none."
	(let* ((frame (%expert-kb-frame object))
	       (slot (and frame (%expert-kb-slot frame attribute))))
		(if slot (cdr slot) '())))

;;; --- SPO store: (subject predicate object) triples ---------------------------

;; The base facts, newest first.
(define *expert-spo-kb* '())

;; The stores keyed by an (s p o) triple are hash tables, which find list keys
;; by equality. *cf-kb* holds every fact's current CF in [-1, 1]; *base-cf-kb*
;; the CFs base facts were asserted with. *cf-kb* is reset to a copy of
;; *base-cf-kb*, never to the table itself, so a derived CF never changes a
;; base one.
(define *expert-cf-kb* (make-hash-table))
(define *expert-base-cf-kb* (make-hash-table))

;; Temporal validity: from a triple to its list of (start . end) intervals, where
;; start/end are Unix timestamps (seconds); #f for end means "forever".
(define *expert-temporal-kb* (make-hash-table))

;; Recency is independent of temporal validity: it records when a fact was
;; asserted or had its certainty factor changed.
(define *expert-assertion-clock* 0)
(define *expert-recency-kb* (make-hash-table))

(define *expert-cf-threshold* 0.2)

;; Working memory: derived facts, each an (s p o . justification) entry.
(define *expert-working-memory* '())

;; Derived facts' time windows: from a triple run-inference derived to the
;; intervals it holds in (forward-chaining.lisp sets them from the facts that
;; support it). A derived fact with no entry holds always.
(define %expert-kb-state-derived-intervals (make-hash-table))

(define (%expert-kb-both-signed? cf1 cf2 sign?)
	"(%expert-kb-both-signed? cf1 cf2 sign?)
True if both certainty factors pass sign?, such as (lambda (cf) (>= cf 0))."
	(and (sign? cf1) (sign? cf2)))

(define (%expert-kb-mixed-cf cf1 cf2)
	"(%expert-kb-mixed-cf cf1 cf2)
EMYCIN's combination of a positive and a negative CF: their sum over one less the smaller magnitude, 0.0 when they cancel exactly."
	(let ((denom (- 1 (min (abs cf1) (abs cf2)))))
		(if (= denom 0) 0.0 (/ (+ cf1 cf2) denom))))

(define (expert-combine-cf cf1 cf2)
	"(expert-combine-cf cf1 cf2)
EMYCIN-style consensus combination of two CFs in [-1, 1]."
	(cond ((%expert-kb-both-signed? cf1 cf2 (lambda (cf) (>= cf 0))) (+ cf1 (* cf2 (- 1 cf1))))
	      ((%expert-kb-both-signed? cf1 cf2 (lambda (cf) (<= cf 0))) (+ cf1 (* cf2 (+ 1 cf1))))
	      (else (%expert-kb-mixed-cf cf1 cf2))))

;;; --- Resetting -----------------------------------------------------------------

(define (%expert-kb-clear-derived!)
	"(%expert-kb-clear-derived!)
Empties working memory and the derived windows, and puts every CF back to its base value."
	(when (or (pair? *expert-working-memory*) (> (hash-table-size *expert-derived-claim-kb*) 0))
	  (set! *expert-claim-revision* (+ 1 *expert-claim-revision*)))
	(set! *expert-working-memory* '())
	(set! *expert-derived-claim-kb* (make-hash-table))
	(%expert-core-clear-live-cache!)
	(set! %expert-kb-state-derived-intervals (make-hash-table))
	(set! *expert-cf-kb* (hash-table-copy *expert-base-cf-kb*)))

(define (%expert-kb-clear-base!)
	"(%expert-kb-clear-base!)
Empties the OAV and SPO stores, the base CFs, the validity intervals and recency."
	(set! *expert-oav-kb* '())
	(set! *expert-spo-kb* '())
	(set! *expert-claim-kb* (make-hash-table))
	(set! *expert-claim-order* '())
	(set! *expert-claim-revision* (+ 1 *expert-claim-revision*))
	(set! *expert-core-input-revision* (+ 1 *expert-core-input-revision*))
	(set! *expert-base-cf-kb* (make-hash-table))
	(set! *expert-temporal-kb* (make-hash-table))
	(set! *expert-assertion-clock* 0)
	(set! *expert-recency-kb* (make-hash-table)))

(define (expert-reset-kb)
	"(expert-reset-kb)
Clears the whole knowledge base: frames, triples, derived facts, CFs, intervals and recency."
	(%expert-kb-clear-base!)
	(%expert-kb-clear-derived!)
	(%expert-kb-notify-derived-reset))

(define (expert-reset-working-memory)
	"(expert-reset-working-memory)
Clears only the derived facts in working memory, and their CFs and windows."
	(%expert-kb-clear-derived!)
	(%expert-kb-notify-derived-reset))

(define (expert-reset-derived-state)
	"(expert-reset-derived-state)
Clears derived facts and resets derived CFs, keeping base facts and their timestamps."
	(%expert-kb-clear-derived!)
	(%expert-kb-notify-derived-reset))

;;; --- Retracting ---------------------------------------------------------------

(define (%expert-kb-forget-base! triple)
	"(%expert-kb-forget-base! triple)
Removes a base triple and everything kept about it: its CFs, recency and intervals."
	(set! *expert-spo-kb* (delete triple *expert-spo-kb*))
	(hash-table-delete! *expert-claim-kb* triple)
	(set! *expert-claim-order* (filter (lambda (c) (not (equal? (car c) triple))) *expert-claim-order*))
	(set! *expert-claim-revision* (+ 1 *expert-claim-revision*))
	(set! *expert-core-input-revision* (+ 1 *expert-core-input-revision*))
	(for-each (lambda (table) (hash-table-delete! table triple))
	          (list *expert-cf-kb* *expert-base-cf-kb* *expert-recency-kb* *expert-temporal-kb*)))

(define (expert-retract-fact subject predicate object)
	"(expert-retract-fact subject predicate object)
Removes a base fact; run-inference reconciles the conclusions that depended on it. Answers the triple."
	(let ((triple (list subject predicate object)))
		(%expert-kb-forget-base! triple)
		(%expert-kb-notify 'fact-retracted triple)
		(%expert-kb-notify-fact-changed triple)
		triple))

(define (expert-retract-derived subject predicate object)
	"(expert-retract-derived subject predicate object)
Removes a derived fact from working memory. Answers the triple."
	(let ((triple (list subject predicate object)))
		(%expert-kb-forget-derived! triple)
		triple))

(define (%expert-kb-restore-base-cf! triple)
	"(%expert-kb-restore-base-cf! triple)
After a derived triple goes: its base CF back if it is also a base fact, else its CF and recency gone."
	(let ((base-cf (hash-table-ref/default *expert-base-cf-kb* triple #f)))
		(if base-cf
			(hash-table-set! *expert-cf-kb* triple base-cf)
			(begin
				(hash-table-delete! *expert-cf-kb* triple)
				(hash-table-delete! *expert-recency-kb* triple)))))

(define (%expert-kb-forget-derived! triple)
	"(%expert-kb-forget-derived! triple)
Removes a derived triple from working memory with its window, restores or drops its CF, and tells the caches."
	(when (or (apply expert-working-memory-contains? triple) (pair? (%expert-core-derived triple)))
	  (set! *expert-claim-revision* (+ 1 *expert-claim-revision*)))
	(set! *expert-working-memory* (remove (lambda (e) (%expert-kb-wm-entry-for? e triple)) *expert-working-memory*))
	(hash-table-delete! %expert-kb-state-derived-intervals triple)
	(hash-table-delete! *expert-derived-claim-kb* triple)
	(%expert-kb-restore-base-cf! triple)
	(%expert-kb-notify-fact-changed triple))

;;; --- Working memory -------------------------------------------------------------

(define (%expert-kb-wm-triple entry)
	"(%expert-kb-wm-triple entry)
The (s p o) triple of a working-memory entry, (s p o . justification)."
	(list (car entry) (cadr entry) (caddr entry)))

(define (%expert-kb-wm-entry-for? entry triple)
	"(%expert-kb-wm-entry-for? entry triple)
True if the working-memory entry is for triple."
	(equal? (%expert-kb-wm-triple entry) triple))

(define (%expert-kb-internal-wm-entry-is? e s p o)
	"(%expert-kb-internal-wm-entry-is? e s p o)
True if the working-memory entry e, (s p o . justification), is for the triple (s p o)."
	(%expert-kb-wm-entry-for? e (list s p o)))

(define (expert-working-memory-contains? s p o)
	"(expert-working-memory-contains? s p o)
True if working memory already has a triple (s p o)."
	(any (lambda (e) (%expert-kb-internal-wm-entry-is? e s p o)) *expert-working-memory*))

(define (%expert-kb-option options n default)
	"(%expert-kb-option options n default)
The nth (from 0) of a procedure's optional arguments, or default when it was not given."
	(if (> (length options) n) (list-ref options n) default))

(define (%expert-kb-add-to-working-memory! triple justification)
	"(%expert-kb-add-to-working-memory! triple justification)
Puts (s p o . justification) at the front of working memory, unless the triple is there already."
	(unless (apply expert-working-memory-contains? triple)
		(set! *expert-working-memory* (cons (%expert-kb-wm-entry triple justification) *expert-working-memory*))))

(define (%expert-kb-wm-entry triple justification)
	"(%expert-kb-wm-entry triple justification)
A working-memory entry, (s p o . justification)."
	(cons (car triple) (cons (cadr triple) (cons (caddr triple) justification))))

(define (%expert-kb-prune-derived! triple)
	"(%expert-kb-prune-derived! triple)
Takes a derived triple whose CF fell under the threshold out of working memory, if it is there."
	(if (apply expert-working-memory-contains? triple)
		(%expert-kb-forget-derived! triple)))

(define (%expert-kb-record-derived! triple justification existing combined)
	"(%expert-kb-record-derived! triple justification existing combined)
Keeps a derived triple in working memory with its combined CF; a CF that changed from existing is a new assertion (touch-fact)."
	(%expert-kb-add-to-working-memory! triple justification)
	(unless (= existing combined) (expert-touch-fact triple))
	(hash-table-set! *expert-cf-kb* triple combined)
	;; This explicitly legacy consensus operation owns one current unrestricted
	;; derived summary. Rete's independent annotated records use their own path.
	(let ((next (list (%expert-core-conclude triple combined '() (list 'legacy-derived justification)))))
	  (unless (equal? next (%expert-core-derived triple))
	    (set! *expert-claim-revision* (+ 1 *expert-claim-revision*)))
	  (hash-table-set! *expert-derived-claim-kb* triple next))
	(%expert-kb-notify 'facts-changed))

(define (expert-assert-derived subject predicate object justification . options)
	"(expert-assert-derived subject predicate object justification [cf [threshold]])
Asserts a derived fact into working memory with its justification, once. Its CF (1.0) is combined with the one it has; under threshold (*cf-threshold*) it is pruned instead. Answers the triple."
	(%expert-core-assert-manual-derived (list subject predicate object) justification
	  (%expert-kb-option options 0 1.0) (%expert-kb-option options 1 *expert-cf-threshold*)))

(define (expert-all-spo-facts)
	"(expert-all-spo-facts)
Base facts followed by derived (working memory) facts."
	(append *expert-spo-kb* (map %expert-kb-wm-triple *expert-working-memory*)))

(define (expert-fact-cf subject predicate object)
	"(expert-fact-cf subject predicate object)
 Explicit legacy triple CF projection, 1.0 when absent. Authoritative individual confidence/time/source is expert-fact-claims."
	(hash-table-ref/default *expert-cf-kb* (list subject predicate object) 1.0))

;;; --- When facts hold --------------------------------------------------------------

(define (expert-set-derived-intervals! triple intervals)
	"(expert-set-derived-intervals! triple intervals)
Sets when a derived fact holds: a list of (start . end) intervals, or #f for always. Tells the caches when it changes."
	(unless (equal? intervals (hash-table-ref/default %expert-kb-state-derived-intervals triple #f))
		(if intervals
			(hash-table-set! %expert-kb-state-derived-intervals triple intervals)
			(hash-table-delete! %expert-kb-state-derived-intervals triple))
		(%expert-kb-notify-fact-changed triple)))

(define (%expert-kb-base-intervals triple)
	"(%expert-kb-base-intervals triple)
When a base fact holds: always for a base fact asserted with no interval, its intervals for one asserted with some, #f for a triple that is no base fact."
	(and (hash-table-contains? *expert-base-cf-kb* triple)
	     (if (any (lambda (c) (not (cadr c))) (%expert-core-base triple)) 'always
	         (hash-table-ref/default *expert-temporal-kb* triple 'always))))

(define (expert-holds-intervals triple)
	"(expert-holds-intervals triple)
When a fact holds: #f for always, else its (start . end) intervals, each start inclusive and end exclusive, #f for unbounded. A base fact's are those it was asserted with; a derived fact's those run-inference gave it; a fact that is both holds in either's."
	(let ((base (%expert-kb-base-intervals triple))
	      (derived (hash-table-ref/default %expert-kb-state-derived-intervals triple #f)))
		(cond ((eq? base 'always) #f)
		      ((and base derived) (append base derived))
		      (else (or base derived (hash-table-ref/default *expert-temporal-kb* triple #f))))))

(define (expert-fact-intervals subject predicate object)
	"(expert-fact-intervals subject predicate object)
A fact's validity intervals (holds-intervals'), ((0 . #f)) when it holds always."
	(or (expert-holds-intervals (list subject predicate object)) (list (cons 0 #f))))

(define (expert-fact-interval subject predicate object)
	"(expert-fact-interval subject predicate object)
The first interval a fact was asserted with, (0 . #f) when it has none."
	(let ((ivs (hash-table-ref/default *expert-temporal-kb* (list subject predicate object) '())))
		(if (pair? ivs) (car ivs) (cons 0 #f))))

(define (%expert-kb-interval-contains? iv time)
	"(%expert-kb-interval-contains? iv time)
True if time is in the interval (start . end): start inclusive, end exclusive, #f unbounded."
	(and (or (not (car iv)) (>= time (car iv)))
	     (or (not (cdr iv)) (< time (cdr iv)))))

(define (expert-valid-at? subject predicate object time)
	"(expert-valid-at? subject predicate object time)
True if the fact is valid at time (seconds): in one of its intervals, [start, end), so back-to-back hours do not both hold at the hour between them. A fact with no interval is valid from 0 on."
	(let ((triple (list subject predicate object)))
          (or (and (not (pair? (hash-table-ref/default *expert-temporal-kb* triple '())))
                   (not (hash-table-ref/default %expert-kb-state-derived-intervals triple #f))
                   (any (lambda (c) (not (cadr c))) (%expert-core-carriers triple)))
              (if (%expert-core-complex? triple)
                  (any (lambda (c) (%expert-time-valid? (cadr c) time)) (%expert-core-carriers triple))
                  (any (lambda (iv) (%expert-kb-interval-contains? iv time))
                       (expert-fact-intervals subject predicate object))))))

(define (%expert-kb-add-interval! triple iv)
	"(%expert-kb-add-interval! triple iv)
Adds an interval to those a triple holds in."
	(hash-table-update! *expert-temporal-kb* triple (lambda (ivs) (cons iv ivs)) (lambda () '())))

(define (expert-assert-temporal subject predicate object start . options)
	"(expert-assert-temporal subject predicate object start [end [cf]])
Asserts a fact that holds from start (inclusive) to end (exclusive; #f, the default, for forever), with a CF (1.0). Another call adds another interval to the same triple. Answers the triple."
	(expert-assert-claim subject predicate object
	  (list 'interval start (%expert-kb-option options 0 #f))
	  (%expert-kb-option options 1 1.0) #f))

;;; --- Class / inheritance hierarchy ------------------------------------------------

(define (expert-add-subclass subclass superclass)
	"(expert-add-subclass subclass superclass)
Records that subclass is a subclass of superclass. Answers the triple."
	(expert-assert-spo subclass 'subclass-of superclass))

(define (%expert-kb-objects subject predicate)
	"(%expert-kb-objects subject predicate)
The objects of subject's believed facts with predicate (at or over the CF threshold)."
	(map caddr (%expert-kb-internal-positive-query-spo subject predicate #f)))

(define (expert-instance-class x)
	"(expert-instance-class x)
The class of instance x, or x itself if none is recorded."
	(let ((cs (%expert-kb-objects x 'has-class)))
		(if (null? cs) x (car cs))))

(define (expert-superclasses class)
	"(expert-superclasses class)
Every superclass of class, transitively, nearest first (breadth first)."
	(let loop ((frontier (list class)) (seen '()) (acc '()))
		(if (null? frontier)
			acc
			(let* ((c (car frontier))
			       (new (remove (lambda (s) (member s seen)) (%expert-kb-objects c 'subclass-of))))
				(loop (append (cdr frontier) new) (cons c seen) (append acc new))))))

(define (expert-subject-classes s)
	"(expert-subject-classes s)
The classes subject s inherits from: its class, unless it has none, then that class's superclasses."
	(let ((c (expert-instance-class s)))
		(if (equal? c s)
			(expert-superclasses c)
			(cons c (expert-superclasses c)))))

(define (expert-inherits? x y)
	"(expert-inherits? x y)
True if x is y or a subclass (transitively) of y."
	(let ((cx (expert-instance-class x)))
		(or (equal? cx y) (member y (expert-superclasses cx)))))

;;; --- Asserting base facts ------------------------------------------------------------

(define (%expert-kb-cf-changed? old-cf cf)
	"(%expert-kb-cf-changed? old-cf cf)
True if a fact asserted with cf had no CF (old-cf #f) or another one."
	(or (not old-cf) (not (= old-cf cf))))

(define (expert-assert-spo subject predicate object . options)
	"(expert-assert-spo subject predicate object [cf [timeframe [source]]])
Core metadata defaults to unrestricted time, confidence1 and unknown source. Existing plain/CF calls keep their signatures."
	(if (> (length options) 1)
	    (expert-assert-claim subject predicate object (%expert-kb-option options 1 #f)
	      (%expert-kb-option options 0 1) (%expert-kb-option options 2 #f))
	(let* ((triple (list subject predicate object))
	       (cf (%expert-kb-option options 0 1.0))
	       (new-fact? (not (member triple *expert-spo-kb*)))
	       (old-cf (hash-table-ref/default *expert-base-cf-kb* triple #f))
	       (plain (and (not (%expert-core-projecting)) (%expert-core-plain-target triple cf))))
		(if (and plain (= (caddr plain) cf) (not new-fact?)) triple
		(begin
		(if new-fact? (set! *expert-spo-kb* (cons triple *expert-spo-kb*)))
		(hash-table-set! *expert-cf-kb* triple cf)
		(hash-table-set! *expert-base-cf-kb* triple cf)
		(%expert-core-write-default! triple cf)
		(if (or new-fact? (%expert-kb-cf-changed? old-cf cf)) (expert-touch-fact triple))
		(%expert-kb-notify 'facts-changed)
		triple)))))

(define (expert-fact-recency triple)
	"(expert-fact-recency triple)
The assertion timestamp of triple, or 0 if it has none."
	(hash-table-ref/default *expert-recency-kb* triple 0))

(define (expert-touch-fact triple)
	"(expert-touch-fact triple)
Records a new assertion time for triple: the clock's next tick. Answers it."
	(set! *expert-assertion-clock* (+ *expert-assertion-clock* 1))
	(hash-table-set! *expert-recency-kb* triple *expert-assertion-clock*)
	(%expert-kb-notify 'fact-dirty triple)
	*expert-assertion-clock*)

;;; --- Querying ----------------------------------------------------------------------------

(define (%expert-kb-term-matches? query term)
	"(%expert-kb-term-matches? query term)
True if a query position matches a fact's term: #f matches anything, else they are equal?."
	(or (not query) (equal? query term)))

(define (%expert-kb-triple-matches? s-query p-query o-query triple)
	"(%expert-kb-triple-matches? s-query p-query o-query triple)
True if each of triple's terms matches its query position (#f: any)."
	(and (%expert-kb-term-matches? s-query (car triple))
	     (%expert-kb-term-matches? p-query (cadr triple))
	     (%expert-kb-term-matches? o-query (caddr triple))))

(define (%expert-kb-facts)
	"(%expert-kb-facts)
The facts query-spo searches: the installed fact source's, else all-spo-facts."
	(if %expert-kb-fact-source (%expert-kb-fact-source) (expert-all-spo-facts)))

(define (expert-query-spo s-query p-query o-query)
	"(expert-query-spo s-query p-query o-query)
The facts matching the pattern, #f a wildcard in any position."
	(filter (lambda (triple) (%expert-kb-triple-matches? s-query p-query o-query triple)) (%expert-kb-facts)))

(define (expert-spo-match? subject predicate object)
	"(expert-spo-match? subject predicate object)
True if some fact matches the pattern (#f: any)."
	(pair? (expert-query-spo subject predicate object)))

(define (%expert-kb-internal-positive-query-spo s-query p-query o-query)
	"(%expert-kb-internal-positive-query-spo s-query p-query o-query)
query-spo's facts whose CF is at or above the threshold: those believed."
	(filter (lambda (triple) (>= (apply expert-fact-cf triple) *expert-cf-threshold*))
	        (expert-query-spo s-query p-query o-query)))

;;; --- Translation bridge (OAV <-> SPO) ---------------------------------------------------

(define (%expert-kb-slot-values value)
	"(%expert-kb-slot-values value)
A slot's values as a list: a list as it is, a single value alone in one."
	(if (list? value) value (list value)))

(define (%expert-kb-slot->triples subject slot attr->pred-fn)
	"(%expert-kb-slot->triples subject slot attr->pred-fn)
The triples of one (attribute . value) slot: one per value, the attribute mapped to a predicate."
	(let ((predicate (attr->pred-fn (car slot))))
		(map (lambda (value) (list subject predicate value)) (%expert-kb-slot-values (cdr slot)))))

(define (%expert-kb-frame->triples frame attr->pred-fn)
	"(%expert-kb-frame->triples frame attr->pred-fn)
The triples of a frame, (object (attribute . value) ...), its slots in order."
	(append-map (lambda (slot) (%expert-kb-slot->triples (car frame) slot attr->pred-fn)) (cdr frame)))

(define (expert-oav->spo attr->pred-fn)
	"(expert-oav->spo attr->pred-fn)
The OAV frames as SPO triples, frame by frame and slot by slot; a slot holding a list gives a triple per item."
	(append-map (lambda (frame) (%expert-kb-frame->triples frame attr->pred-fn)) *expert-oav-kb*))

(define (expert-spo->oav)
	"(expert-spo->oav)
Adds every base triple to the OAV store as a frame slot (add-oav), its predicate as an attribute."
	(for-each (lambda (triple)
	            (expert-add-oav (car triple) (expert-predicate->attribute (cadr triple)) (caddr triple)))
	          *expert-spo-kb*))

(define (expert-attribute->predicate attribute)
	"(expert-attribute->predicate attribute)
The SPO predicate of an OAV attribute: temperature becomes has-temperature."
	(string->symbol (string-append "has-" (symbol->string attribute))))

(define (expert-predicate->attribute predicate)
	"(expert-predicate->attribute predicate)
attribute->predicate's inverse: has-temperature becomes temperature; a predicate without has- stays as it is."
	(let ((s (symbol->string predicate)))
		(if (string-prefix? "has-" s)
			(string->symbol (substring s 4 (string-length s)))
			predicate)))

(require "core-claims.lisp")
)
