(require "context-state.lisp")
(expert-state-module
;;; Adapted with owner authorization from 9af692cc77d756cd12ad51c3f05708090f0cb6ed.
;;; persistence.lisp -- versioned persistence for the expert system's base
;;; knowledge and rules: save-kb writes one datum,
;;;   (cog-lisp-kb version (facts records) (rules rules) (assertion-clock n))
;;; a fact record (triple cf interval recency), and load-kb checks it all before
;;; it replaces anything. A library (specs/00-libraries-and-tests.md).



(require "knowledge-base.lisp")
(require "inference-core.lisp")

(define %expert-persistence-state-kb-persistence-version 1)

;;; --- Saving -------------------------------------------------------------------

(define (%expert-persistence-internal-persistence-cf-for triple)
  "(%expert-persistence-internal-persistence-cf-for triple)
A base fact's certainty factor, 1.0 when it has none."
  (hash-table-ref/default *expert-base-cf-kb* triple 1.0))

(define (%expert-persistence-internal-persistence-interval-for triple)
  "(%expert-persistence-internal-persistence-interval-for triple)
A fact's first interval as a list, (start end), or #f when it has none."
  (let ((ivs (hash-table-ref/default *expert-temporal-kb* triple '())))
    (and (pair? ivs) (list (car (car ivs)) (cdr (car ivs))))))

(define (%expert-persistence-internal-persistence-fact-record triple)
  "(%expert-persistence-internal-persistence-fact-record triple)
A base fact's saved record: (triple cf interval recency)."
  (list triple (%expert-persistence-internal-persistence-cf-for triple) (%expert-persistence-internal-persistence-interval-for triple) (expert-fact-recency triple)))

(define (%expert-persistence-payload)
  "(%expert-persistence-payload)
The knowledge base as the one datum a file holds: the base facts' records, the rules and the assertion clock, under a header and version."
  (for-each (lambda (triple)
    (let ((claims (%expert-core-base triple)))
      (when (or (> (length claims) 1)
                (any (lambda (c) (or (cadddr c)
                  (and (cadr c) (not (and (pair? (cadr c)) (eq? (caadr c) 'interval)))))) claims))
        (error "legacy version1 cannot preserve independent claim metadata; refusing lossy save"))))
    (delete-duplicates *expert-spo-kb*))
  (list 'cog-lisp-kb
        %expert-persistence-state-kb-persistence-version
        (list 'facts (map %expert-persistence-internal-persistence-fact-record (delete-duplicates *expert-spo-kb*)))
        (list 'rules *expert-rules*)
        (list 'assertion-clock *expert-assertion-clock*)))

(define (expert-legacy-save-kb path)
  "(expert-legacy-save-kb path)
Writes the base facts, the rules and the assertion clock to path, as one versioned datum. Answers path."
  (let ((payload (%expert-persistence-payload)))
  (call-with-output-file path
    (lambda (port)
      (write payload port)
      (newline port))))
  path)

;;; --- Checking what a file holds ---------------------------------------------------

(define (%expert-persistence-internal-persistence-valid-cf? value)
  "(%expert-persistence-internal-persistence-valid-cf? value)
True if value is a certainty factor: a real number in [-1, 1]."
  (and (real? value) (>= value -1) (<= value 1)))

(define (%expert-persistence-valid-bound? bound)
  "(%expert-persistence-valid-bound? bound)
True if an interval's start or end is a number, or #f (unbounded)."
  (or (not bound) (number? bound)))

(define (%expert-persistence-ordered-interval? interval)
  "(%expert-persistence-ordered-interval? interval)
True if a saved interval's start is no later than its end (an unbounded one always is)."
  (or (not (and (car interval) (cadr interval)))
      (<= (car interval) (cadr interval))))

(define (%expert-persistence-internal-persistence-valid-interval? interval)
  "(%expert-persistence-internal-persistence-valid-interval? interval)
True if a saved interval is #f, or (start end) with numbers or #f, in order."
  (or (not interval)
      (and (list? interval) (= (length interval) 2)
           (%expert-persistence-valid-bound? (car interval))
           (%expert-persistence-valid-bound? (cadr interval))
           (%expert-persistence-ordered-interval? interval))))

(define (%expert-persistence-valid-recency? recency clock)
  "(%expert-persistence-valid-recency? recency clock)
True if a fact's saved assertion time is a whole number no later than the saved clock."
  (and (integer? recency) (>= recency 0) (<= recency clock)))

(define (%expert-persistence-triple? x)
  "(%expert-persistence-triple? x)
True if x has a triple's shape: a list of three."
  (and (list? x) (= (length x) 3)))

(define (%expert-persistence-internal-persistence-validate-fact-record! record clock)
  "(%expert-persistence-internal-persistence-validate-fact-record! record clock)
Checks one saved fact record against the saved clock; a bad one is an error. Answers #t."
  (if (not (and (list? record) (= (length record) 4))) (error "load-kb: malformed fact record" record))
  (if (not (%expert-persistence-triple? (car record))) (error "load-kb: fact must be an SPO triple" (car record)))
  (if (not (%expert-persistence-internal-persistence-valid-cf? (cadr record))) (error "load-kb: certainty factor must be in [-1, 1]" (cadr record)))
  (if (not (%expert-persistence-internal-persistence-valid-interval? (caddr record))) (error "load-kb: malformed temporal interval" (caddr record)))
  (if (not (%expert-persistence-valid-recency? (cadddr record) clock)) (error "load-kb: invalid fact assertion timestamp" (cadddr record)))
  #t)

(define (%expert-persistence-internal-persistence-validate-rule! rule)
  "(%expert-persistence-internal-persistence-validate-rule! rule)
Checks a saved rule's shape, then validates it as defrule would. Answers #t."
  (if (not (and (list? rule) (= (length rule) 4))) (error "load-kb: malformed rule record" rule))
  (expert-validate-rule! (car rule) (cadr rule) (caddr rule) (cadddr rule))
  #t)

(define (%expert-persistence-section? section name valid-value?)
  "(%expert-persistence-section? section name valid-value?)
True if a payload section is (name value) with a value valid-value? accepts."
  (and (list? section) (= (length section) 2) (eq? (car section) name) (valid-value? (cadr section))))

(define (%expert-persistence-check-header! payload)
  "(%expert-persistence-check-header! payload)
Checks that payload is a cog-lisp knowledge base of five parts, in a version this reads."
  (if (not (and (list? payload) (= (length payload) 5) (eq? (car payload) 'cog-lisp-kb)))
      (error "load-kb: not a Cog-Lisp knowledge-base file"))
  (if (not (and (integer? (cadr payload)) (= (cadr payload) %expert-persistence-state-kb-persistence-version)))
      (error "load-kb: unsupported persistence version" (cadr payload))))

(define (%expert-persistence-clock-value? x)
  "(%expert-persistence-clock-value? x)
True if x can be the assertion clock: a whole number from 0."
  (and (integer? x) (>= x 0)))

(define (%expert-persistence-check-sections! facts rules clock)
  "(%expert-persistence-check-sections! facts rules clock)
Checks the facts, rules and assertion-clock sections' shapes."
  (if (not (%expert-persistence-section? facts 'facts list?)) (error "load-kb: malformed facts section" facts))
  (if (not (%expert-persistence-section? rules 'rules list?)) (error "load-kb: malformed rules section" rules))
  (if (not (%expert-persistence-section? clock 'assertion-clock %expert-persistence-clock-value?)) (error "load-kb: malformed assertion clock" clock)))

(define (%expert-persistence-check-facts! records clock)
  "(%expert-persistence-check-facts! records clock)
Checks every fact record, and that no fact is saved twice."
  (for-each (lambda (record) (%expert-persistence-internal-persistence-validate-fact-record! record clock)) records)
  (if (not (= (length records) (length (delete-duplicates (map car records)))))
      (error "load-kb: duplicate base fact")))

(define (%expert-persistence-internal-persistence-validate-payload! payload)
  "(%expert-persistence-internal-persistence-validate-payload! payload)
Checks a whole payload: its header and version, its sections, every fact and every rule. A bad one is an error. Answers payload."
  (%expert-persistence-check-header! payload)
  (%expert-persistence-check-sections! (caddr payload) (cadddr payload) (list-ref payload 4))
  (%expert-persistence-check-facts! (cadr (caddr payload)) (cadr (list-ref payload 4)))
  (for-each %expert-persistence-internal-persistence-validate-rule! (cadr (cadddr payload)))
  payload)

(define (%expert-persistence-internal-persistence-input path)
  "Bound input before the data reader; no load/eval of payloads."
  (call-with-input-file path
    (lambda (port)
      (let loop ((chars '()) (n 0))
        (let ((c (read-char port)))
          (if (eof-object? c) (list->string (reverse chars))
              (begin (if (>= n 262144) (error "load-kb: input size limit"))
                     (loop (cons c chars) (+ n 1)))))))))

(define (%expert-persistence-internal-persistence-read-file path)
  "(%expert-persistence-internal-persistence-read-file path)
The one datum a persistence file holds; an empty file, or one with more, is an error."
  (let ((port (open-input-string (%expert-persistence-internal-persistence-input path))))
      (let ((payload (read port)))
        (if (eof-object? payload) (error "load-kb: empty knowledge-base file"))
        (if (not (eof-object? (read port))) (error "load-kb: expected exactly one data expression"))
        payload)))

;;; --- Loading --------------------------------------------------------------------------

(define (%expert-persistence-table-of records value)
  "(%expert-persistence-table-of records value)
A hash table from each record's triple to (value record)."
  (alist->hash-table (map (lambda (record) (cons (car record) (value record))) records)))

(define (%expert-persistence-interval-table records)
  "(%expert-persistence-interval-table records)
A hash table from each fact saved with an interval to its interval list, ((start . end))."
  (alist->hash-table
   (filter-map (lambda (record)
                 (let ((interval (caddr record)))
                   (and interval (cons (car record) (list (cons (car interval) (cadr interval)))))))
               records)))

(define (%expert-persistence-install-facts! records clock)
  "(%expert-persistence-install-facts! records clock)
Replaces the stores with the saved facts: their triples, CFs, intervals and recency, and the clock. Frames and working memory are emptied."
  (set! *expert-oav-kb* '())
  (set! *expert-spo-kb* (map car records))
  (set! *expert-claim-kb* (make-hash-table))
  (set! *expert-claim-order* '())
  (set! *expert-derived-claim-kb* (make-hash-table))
  (set! *expert-claim-revision* (+ 1 *expert-claim-revision*))
  (set! *expert-core-input-revision* (+ 1 *expert-core-input-revision*))
  (for-each (lambda (record)
    (let* ((triple (car record)) (interval (caddr record))
           (claim (list triple (and interval (cons 'interval interval)) (cadr record) #f)))
      (let ((carrier (%expert-core-carrier claim 'base '())))
        (hash-table-set! *expert-claim-kb* triple (list carrier))
        (set! *expert-claim-order* (cons carrier *expert-claim-order*))))) records)
  (set! *expert-base-cf-kb* (%expert-persistence-table-of records cadr))
  (set! *expert-cf-kb* (hash-table-copy *expert-base-cf-kb*))
  (set! *expert-temporal-kb* (%expert-persistence-interval-table records))
  (set! *expert-recency-kb* (%expert-persistence-table-of records cadddr))
  (set! *expert-assertion-clock* clock)
  (set! *expert-working-memory* '()))

(define (expert-legacy-load-kb path)
  "(expert-legacy-load-kb path)
Checks a saved knowledge base, then replaces the base facts and rules with it; derived working memory starts empty. Answers path."
  (let ((payload (%expert-persistence-internal-persistence-validate-payload! (%expert-persistence-internal-persistence-read-file path))))
    (%expert-persistence-install-facts! (cadr (caddr payload)) (cadr (list-ref payload 4)))
    ;; and the caches: the rules' (memo, compiled network), the facts' (memo,
    ;; justifications, Rete memories)
    (expert-set-rules! (cadr (cadddr payload)))
    (expert-kb-replaced!)
    ;; Optional domain ownership must not survive a successful legacy replacement.
    ;; This data-only notification is not a dependency on the domain package.
    (%expert-kb-notify 'legacy-kb-loaded)
    path))
)
