;;; vader.lisp -- offline VADER sentiment analysis for wdos/cog-lisp.
;;; Adapted from C.J. Hutto's VADER; see LICENSE.txt and sources.json.
;;; API: (vader-polarity-scores text) => symbol-keyed association list.
;;;      (vader-sentiment text) => positive, negative or neutral symbol.
;;;      (vader-polarity-scores/trace text) => bounded version-1 plain evidence.
;;; Require this file once; tables are read relative to this file at load time.

(require "constants.lisp")

; Empirical VADER parameters. Keep these pinned, not user-tunable defaults.
(define %vader-cap-increment 0.733)
(define %vader-negation-scalar -0.74)
(define %vader-distance-weights (vector 1.0 0.95 0.9))
(define %vader-never-amplifier 1.25)
(define %vader-exclamation-step 0.292)
(define %vader-question-step 0.18)
(define %vader-question-max 0.96)
(define %vader-normalization-alpha 15.0)
(define %vader-positive-threshold 0.05)
(define %vader-negative-threshold -0.05)
(define %vader-decimal-characters (string->list "0123456789+-.eE"))

;; Transient observation only; parameterize unwinds on refusal/interrupt. The
;; ordinary and explained APIs execute precisely the same arithmetic below.
(define %vader-observer (make-parameter #f))
(define (%vader-event kind data)
  (let ((emit (%vader-observer))) (when emit (emit kind data))))

(define (%vader-table-error path line message)
  (error (format #f "~A:~D: ~A" path line message)))

(define (%vader-read-table-port path numeric? port)
  (let ((table (make-hash-table)))
    (let loop ((line-number 1))
      (let ((line (read-line port)))
        (unless (eof-object? line)
          (unless (string=? (string-trim line) "")
            ; Trim the whole row, as upstream does; ignore unused extra columns.
            (let ((fields (string-split (string-trim line) #\tab)))
              (when (< (length fields) 2)
                (%vader-table-error path line-number "expected at least two tab-separated fields"))
              (when (string=? (string-trim (car fields)) "")
                (%vader-table-error path line-number "empty lexicon key"))
              (let* ((text (cadr fields))
                     (value (if numeric? (string->number text) text)))
                (if numeric?
                    (unless (and value (real? value) (finite? value)
                                 (<= -4 value 4)
                                 (every (lambda (c) (memv c %vader-decimal-characters))
                                        (string->list text)))
                      (%vader-table-error path line-number "expected a finite decimal valence in [-4, 4]"))
                    (when (string=? (string-trim text) "")
                      (%vader-table-error path line-number "empty emoji description")))
                ; Last duplicate wins, including a zero-valued lexicon entry.
                (hash-table-set! table (car fields)
                  (if numeric? (exact->inexact value) value)))))
          (loop (+ line-number 1)))))
    table))

(define (%vader-read-table path numeric?)
  (call-with-input-file path
    (lambda (port) (%vader-read-table-port path numeric? port))))

(define %vader-lexicon (%vader-read-table "vader_lexicon.txt" #t))
(define %vader-emojis (%vader-read-table "emoji_utf8_lexicon.txt" #f))
(define %vader-punctuation
  (string->list "!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~"))

(define (%vader-get table key)
  (hash-table-ref/default table key #f))

(define (%vader-upper? word)
  ; Like Python isupper: at least one cased character, no lowercase ones.
  (and (string=? word (string-upcase word))
       (not (string=? word (string-downcase word)))))

(define (%vader-contains? text fragment)
  (let ((n (string-length text)) (m (string-length fragment)))
    (let loop ((i 0))
      (and (<= (+ i m) n)
           (or (string=? (substring text i (+ i m)) fragment)
               (loop (+ i 1)))))))

(define (%vader-negated? word)
  (or (%vader-get %vader-negations word)
      (%vader-contains? word "n't")))

(define (%vader-expand-emojis text)
  ; Deliberately matches upstream's code-point (not grapheme) replacement.
  ; Retain whole non-emoji runs, not one string fragment per character.
  (let loop ((chars (string->list text)) (space? #t) (run '()) (pieces '())
             (source 0) (expanded 0) (run-start 0))
    (if (null? chars)
        (begin
          (unless (null? run)
            (%vader-event 'source (list expanded (+ expanded (length run)) run-start source 'literal)))
          (if (null? pieces) text
              (string-join
                (reverse (if (null? run) pieces
                             (cons (list->string (reverse run)) pieces))) "")))
        (let* ((c (car chars)) (description (%vader-get %vader-emojis (string c))))
          (if description
              (let* ((flushed (if (null? run) pieces
                                 (cons (list->string (reverse run)) pieces)))
                     (at (+ expanded (length run)))
                     (start (+ at (if space? 0 1)))
                     (end (+ start (string-length description))))
                (unless (null? run)
                  (%vader-event 'source (list expanded at run-start source 'literal)))
                (unless space?
                  (%vader-event 'source (list at start source (+ source 1) 'inserted-space)))
                (%vader-event 'source (list start end source (+ source 1) 'emoji))
                (%vader-event 'emoji (list source (+ source 1) start end description))
                (loop (cdr chars) #f '()
                  (cons description (if space? flushed (cons " " flushed)))
                  (+ source 1) end (+ source 1)))
              (loop (cdr chars) (char=? c #\space)
                (cons c run) pieces (+ source 1) expanded run-start))))))

(define (%vader-strip-token token)
  (let* ((chars (list->vector (string->list token)))
         (n (vector-length chars)))
    (let left ((a 0))
      (if (and (< a n) (memv (vector-ref chars a) %vader-punctuation))
          (left (+ a 1))
          (let right ((b n))
            (if (and (> b a) (memv (vector-ref chars (- b 1)) %vader-punctuation))
                (right (- b 1))
                (if (<= (- b a) 2) token (substring token a b))))))))

(define (%vader-tokens text)
  ; A character walk is linear in the reference VM too: its string-ref
  ; materializes a Unicode character array on every call.
  (define (finish run start end index)
    (let* ((raw (list->string (reverse run))) (token (%vader-strip-token raw))
           (left (if (string=? raw token) 0
                     (let find ((i 0))
                       (if (memv (string-ref raw i) %vader-punctuation)
                           (find (+ i 1)) i)))))
      (%vader-event 'token (list index token (+ start left) (+ start left (string-length token))
                                start end))
      token))
  (let loop ((chars (string->list text)) (run '()) (out '()) (at 0) (start 0) (index 0))
    (cond
      ((null? chars)
       (reverse (if (null? run) out
                     (cons (finish run start at index) out))))
      ((char-whitespace? (car chars))
       (loop (cdr chars) '()
          (if (null? run) out
              (cons (finish run start at index) out))
          (+ at 1) (+ at 1) (if (null? run) index (+ index 1))))
      (else (loop (cdr chars) (cons (car chars) run) out (+ at 1) start index)))))

(define (%vader-scalar word lowercase valence cap-diff?)
  (let ((booster (%vader-get %vader-boosters lowercase)))
    (if (not booster) 0.0
        (+ (if (< valence 0) (- booster) booster)
           (if (and cap-diff? (%vader-upper? word))
                (if (> valence 0) %vader-cap-increment (- %vader-cap-increment)) 0.0)))))

(define (%vader-negation valence words distance i)
  (let ((prior (vector-ref words (- i distance))))
    (define (apply-rule reason factor)
      (let ((after (* valence factor)))
        (%vader-event reason (list i (- i distance) distance valence after factor))
        after))
    (cond
      ((and (= distance 2) (string=? prior "never")
            (member (vector-ref words (- i 1)) '("so" "this")))
       (apply-rule 'never-so %vader-never-amplifier))
      ; Preserve upstream's operator precedence in the three-word rule:
      ; an immediately preceding "so"/"this" also activates it.
      ((and (= distance 3)
            (or (and (string=? prior "never")
                     (member (vector-ref words (- i 2)) '("so" "this")))
                (member (vector-ref words (- i 1)) '("so" "this"))))
       (apply-rule 'never-so-precedence %vader-never-amplifier))
      ((and (> distance 1) (string=? prior "without")
            (or (string=? (vector-ref words (- i 1)) "doubt")
                (and (= distance 3)
                     (string=? (vector-ref words (- i 2)) "doubt"))))
        (%vader-event 'without-doubt (list i (- i distance) distance valence valence))
        valence)
      ((%vader-negated? prior) (apply-rule 'negation %vader-negation-scalar))
      (else valence))))

(define (%vader-phrase words start count)
  (string-join
    (map (lambda (offset) (vector-ref words (+ start offset))) (iota count)) " "))

(define (%vader-idiom valence words i)
  (let* ((onezero (%vader-phrase words (- i 1) 2))
         (twoonezero (%vader-phrase words (- i 2) 3))
         (twoone (%vader-phrase words (- i 2) 2))
         (threetwoone (%vader-phrase words (- i 3) 3))
         (threetwo (%vader-phrase words (- i 3) 2))
         (match (find (lambda (s) (%vader-get %vader-idioms s))
                     (list onezero twoonezero twoone threetwoone threetwo))))
    (define (override phrase value)
      (%vader-event 'idiom (list i phrase valence value))
      (set! valence value))
    (when match (override match (%vader-get %vader-idioms match)))
    (when (< (+ i 1) (vector-length words))
      (let ((v (%vader-get %vader-idioms (%vader-phrase words i 2))))
        (when v (override (%vader-phrase words i 2) v))))
    (when (< (+ i 2) (vector-length words))
      (let ((v (%vader-get %vader-idioms (%vader-phrase words i 3))))
        (when v (override (%vader-phrase words i 3) v))))
    (for-each
      (lambda (phrase)
        (let ((v (%vader-get %vader-boosters phrase)))
          (when v
            (%vader-event 'phrase-booster (list i phrase valence (+ valence v) v))
            (set! valence (+ valence v)))))
      (list threetwoone threetwo twoone))
    valence))

(define (%vader-word-valence original words i cap-diff?)
  (let* ((word (vector-ref words i))
         (base (%vader-get %vader-lexicon word))
         (n (vector-length words)))
    (%vader-event 'lexicon (list i word base))
    (if (or (not base) (%vader-get %vader-boosters word)
            (and (string=? word "kind") (< (+ i 1) n)
                 (string=? (vector-ref words (+ i 1)) "of")))
        (begin
          (%vader-event 'zero (list i (cond ((%vader-get %vader-boosters word) 'modifier)
                                           ((and (string=? word "kind") (< (+ i 1) n)
                                                 (string=? (vector-ref words (+ i 1)) "of")) 'kind-of)
                                           (else 'no-lexicon-evidence))))
          0.0)
        (let ((v base))
          (when (and (string=? word "no") (< (+ i 1) n)
                     (%vader-get %vader-lexicon (vector-ref words (+ i 1))))
            (%vader-event 'no-before-lexicon (list i v 0.0))
            (set! v 0.0))
          (when (or (and (> i 0) (string=? (vector-ref words (- i 1)) "no"))
                    (and (> i 1) (string=? (vector-ref words (- i 2)) "no"))
                    (and (> i 2) (string=? (vector-ref words (- i 3)) "no")
                         (member (vector-ref words (- i 1)) '("or" "nor"))))
            (%vader-event 'no-negation (list i v (* base %vader-negation-scalar) base))
            (set! v (* base %vader-negation-scalar)))
          (when (and cap-diff? (%vader-upper? (vector-ref original i)))
            (let ((after (+ v (if (> v 0) %vader-cap-increment (- %vader-cap-increment)))))
              (%vader-event 'capitalization (list i v after))
              (set! v after)))
          (when (and (not cap-diff?) (%vader-upper? (vector-ref original i)))
            (%vader-event 'capitalization-excluded (list i 'no-capital-contrast v)))
          (for-each
            (lambda (distance)
               (when (and (>= i distance)
                          (%vader-get %vader-lexicon (vector-ref words (- i distance))))
                 (%vader-event 'lexicon-prior (list i (- i distance) distance
                                                   (vector-ref words (- i distance)) v)))
               (when (and (>= i distance)
                          (not (%vader-get %vader-lexicon
                                 (vector-ref words (- i distance)))))
                 (let* ((scalar (%vader-scalar
                                  (vector-ref original (- i distance))
                                  (vector-ref words (- i distance)) v cap-diff?))
                        (weight (vector-ref %vader-distance-weights (- distance 1)))
                        (after (+ v (* scalar weight))))
                   (unless (= scalar 0)
                     (%vader-event 'booster (list i (- i distance) distance v after scalar weight)))
                   (set! v after))
                (set! v (%vader-negation v words distance i))
                (when (= distance 3) (set! v (%vader-idiom v words i)))))
            '(1 2 3))
          (when (and (> i 0) (string=? (vector-ref words (- i 1)) "least")
                     (not (%vader-get %vader-lexicon "least"))
                     (or (= i 1)
                         (not (member (vector-ref words (- i 2)) '("at" "very")))))
            (%vader-event 'least (list i v (* v %vader-negation-scalar)))
            (set! v (* v %vader-negation-scalar)))
          (when (and (> i 1) (string=? (vector-ref words (- i 1)) "least")
                     (member (vector-ref words (- i 2)) '("at" "very")))
            (%vader-event 'least-excluded (list i (vector-ref words (- i 2)) v)))
          v))))

(define (%vader-heap-push! heap index)
  ; Heap = #(count backing-vector), ordered by token index.
  (let* ((n (vector-ref heap 0)) (data (vector-ref heap 1)))
    (when (= n (vector-length data))
      (let ((grown (make-vector (* 2 (vector-length data)) 0)))
        (do ((i 0 (+ i 1))) ((= i n))
          (vector-set! grown i (vector-ref data i)))
        (vector-set! heap 1 grown)
        (set! data grown)))
    (vector-set! heap 0 (+ n 1))
    (let rise ((i n))
      (let ((parent (quotient (- i 1) 2)))
        (if (and (> i 0) (< index (vector-ref data parent)))
            (begin (vector-set! data i (vector-ref data parent)) (rise parent))
            (vector-set! data i index))))))

(define (%vader-heap-pop! heap)
  (let* ((n (- (vector-ref heap 0) 1))
         (data (vector-ref heap 1))
         (last (vector-ref data n)))
    (vector-set! heap 0 n)
    (when (> n 0)
      (let sink ((i 0))
        (let* ((left (+ (* i 2) 1)) (right (+ left 1)))
          (if (>= left n)
              (vector-set! data i last)
              (let ((child (if (and (< right n)
                                   (< (vector-ref data right) (vector-ref data left)))
                               right left)))
                (if (< (vector-ref data child) last)
                    (begin (vector-set! data i (vector-ref data child)) (sink child))
                    (vector-set! data i last)))))))))

(define (%vader-score-heap heaps score)
  ; Runtime valences are floats. Normalize exact numeric test values too.
  (let* ((key (exact->inexact score))
         (heap (hash-table-ref/default heaps key #f)))
    (if heap heap
        (let ((new (vector 0 (make-vector 4 0))))
          (hash-table-set! heaps key new)
          new))))

(define (%vader-but! words sentiments)
  ; Preserve upstream's first equal score in the *mutating* list. Each score's
  ; min-heap locates its earliest live token. Old entries are removed lazily:
  ; only current sentiments decide validity, even if a token revisits a score.
  ; At most n initial entries + n changes: O(n) storage, O(n log n) heap work.
  (let ((n (vector-length words)))
    (let search ((i 0))
      (when (< i n)
        (if (not (string=? (vector-ref words i) "but"))
            (search (+ i 1))
            (let ((heaps (make-hash-table)))
              (do ((j 0 (+ j 1))) ((= j n))
                (%vader-heap-push! (%vader-score-heap heaps (vector-ref sentiments j)) j))
              (do ((j 0 (+ j 1))) ((= j n))
                (let* ((score (vector-ref sentiments j))
                       (heap (%vader-score-heap heaps score)))
                  (let live ()
                    (let ((k (vector-ref (vector-ref heap 1) 0)))
                      (if (not (= (vector-ref sentiments k) score))
                          (begin (%vader-heap-pop! heap) (live))
                           (let ((changed (* score
                                            (cond ((< k i) 0.5) ((> k i) 1.5) (else 1.0)))))
                             (%vader-event 'but (list j k i score changed
                                                   (cond ((< k i) 0.5) ((> k i) 1.5) (else 1.0))))
                            (unless (= changed score)
                              (vector-set! sentiments k changed)
                              (%vader-heap-push! (%vader-score-heap heaps changed) k))))))))))))))

(define (%vader-round value places)
  ; Round the exact binary value to decimal places, as Python does. Multiplying
  ; the float first can manufacture a tie (e.g. 0.0005 * 1000 becomes 0.5).
  (let ((scale (expt 10 places)))
    (exact->inexact (/ (round (* (inexact->exact value) scale)) scale))))

(define (%vader-score sentiments text)
  (let ((sum 0.0) (pos 0.0) (neg 0.0) (neu 0.0) (ep 0) (qm 0))
    (do ((i 0 (+ i 1))) ((= i (vector-length sentiments)))
      (let ((v (vector-ref sentiments i)))
        (set! sum (+ sum v))
        (cond ((> v 0) (set! pos (+ pos v 1.0)))
              ((< v 0) (set! neg (+ neg v -1.0)))
              (else (set! neu (+ neu 1.0))))))
    (for-each
      (lambda (c)
        (cond ((char=? c #\!) (set! ep (+ ep 1)))
              ((char=? c #\?) (set! qm (+ qm 1)))))
      (string->list text))
    (let ((emphasis (+ (* (min ep 4) %vader-exclamation-step)
                       (cond ((<= qm 1) 0.0) ((<= qm 3) (* qm %vader-question-step))
                              (else %vader-question-max)))))
      (%vader-event 'tallies (list sum pos neg neu))
      (%vader-event 'punctuation (list ep qm emphasis))
      (cond ((> sum 0) (set! sum (+ sum emphasis)))
            ((< sum 0) (set! sum (- sum emphasis))))
      (cond ((> pos (abs neg)) (set! pos (+ pos emphasis)))
            ((< pos (abs neg)) (set! neg (- neg emphasis))))
      (let ((total (+ pos (abs neg) neu)))
        (%vader-event 'normalization
          (list sum pos neg neu total %vader-normalization-alpha
                (/ sum (sqrt (+ (* sum sum) %vader-normalization-alpha)))
                (if (= total 0) 0.0 (/ (abs neg) total))
                (if (= total 0) 0.0 (/ neu total))
                (if (= total 0) 0.0 (/ pos total))))
        (list
          (cons 'neg (if (= total 0) 0.0 (%vader-round (/ (abs neg) total) 3)))
          (cons 'neu (if (= total 0) 0.0 (%vader-round (/ neu total) 3)))
          (cons 'pos (if (= total 0) 0.0 (%vader-round (/ pos total) 3)))
          (cons 'compound (%vader-round (/ sum (sqrt (+ (* sum sum) %vader-normalization-alpha))) 4)))))))

(define (vader-polarity-scores text)
  "Return ((neg . n) (neu . n) (pos . n) (compound . n)) for a string."
  (unless (string? text) (error "vader-polarity-scores: expected a string" text))
  (let* ((expanded (%vader-expand-emojis text))
         (observed (%vader-event 'expanded (list expanded)))
         (tokens (%vader-tokens expanded))
         (original (list->vector tokens))
         (words (list->vector (map string-downcase tokens)))
         (caps (length (filter %vader-upper? tokens)))
         (n (length tokens))
         (cap-diff? (and (> caps 0) (< caps n)))
          (sentiments (make-vector n 0.0)))
    (%vader-event 'capital-contrast (list caps n cap-diff?))
    (do ((i 0 (+ i 1))) ((= i n))
      (vector-set! sentiments i (%vader-word-valence original words i cap-diff?))
      (%vader-event 'valence (list i (vector-ref sentiments i))))
    (%vader-but! words sentiments)
    (do ((i 0 (+ i 1))) ((= i n))
      (%vader-event 'final-valence (list i (vector-ref sentiments i))))
    ; Empty text returns four zeroes, with freshly allocated mutable score pairs.
    (if (= n 0)
        (list (cons 'neg 0.0) (cons 'neu 0.0)
              (cons 'pos 0.0) (cons 'compound 0.0))
        (%vader-score sentiments expanded))))

(define (%vader-classify compound)
  (cond ((>= compound %vader-positive-threshold) 'positive)
        ((<= compound %vader-negative-threshold) 'negative)
        (else 'neutral)))

(define (vader-sentiment text)
  "Classify the rounded compound score using VADER's standard +/-0.05 cutoffs."
  (%vader-classify (cdr (assq 'compound (vader-polarity-scores text)))))

;; Versioned plain data. No live observer, lexicon table or input authority is
;; reachable from a result. String/node limits count retained detail, not work:
;; all tokens still score when observation truncates.
(define %vader-trace-event-limit 256)
(define %vader-trace-token-limit 128)
(define %vader-trace-scalar-limit 8192)
(define %vader-trace-node-limit 8192)

(define (%vader-copy-data value budget depth)
  (when (or (> depth 12) (<= (vector-ref budget 1) 0))
    (error "VADER trace: copy bound"))
  (vector-set! budget 1 (- (vector-ref budget 1) 1))
  (cond
    ((string? value)
     (when (> (string-length value) (vector-ref budget 0))
       (error "VADER trace: scalar bound"))
     (vector-set! budget 0 (- (vector-ref budget 0) (string-length value)))
     (string-copy value))
    ((pair? value) (cons (%vader-copy-data (car value) budget (+ depth 1))
                        (%vader-copy-data (cdr value) budget depth)))
    ((or (null? value) (boolean? value) (symbol? value) (number? value)) value)
    (else (error "VADER trace: expected plain data"))))

(define (%vader-prefix text)
  (string-copy (substring text 0 (min 4096 (string-length text)))))

(define (vader-polarity-scores/trace text)
  "(vader-polarity-scores/trace text) -- one score pass plus bounded version-1 wording evidence.
Final scores/classification and sentence arithmetic survive detail truncation.
Tokens use expanded scalar [start,end) spans and original source intersections;
emoji/inserted-space origins are not literal words. See README.md for event fields."
  (unless (string? text) (error "VADER trace: expected a string"))
  (let ((events '()) (sources '()) (source-complete? #t) (count 0) (omitted 0)
        (retained 0) (expanded #f)
        (sentence (list (cons 'tallies (list 0.0 0.0 0.0 0.0))
                        (cons 'punctuation (list 0 0 0.0))
                        (cons 'normalization (list 0.0 0.0 0.0 0.0 0.0 15.0 0.0 0.0 0.0 0.0))))
        (caps #f)
        (budget (vector %vader-trace-scalar-limit %vader-trace-node-limit)))
    (define (origins start end)
      (if (not source-complete?) 'unavailable
          (let ((parts
                  (filter-map
                    (lambda (s)
                      (let ((a (max start (car s))) (b (min end (cadr s))))
                        (and (< a b)
                             (if (eq? (list-ref s 4) 'literal)
                                 (list (+ (caddr s) (- a (car s)))
                                       (+ (caddr s) (- b (car s))) 'literal a b)
                                 (list (caddr s) (cadddr s) (list-ref s 4) a b)))))
                    (reverse sources))))
            (if (= (- end start) (apply + (map (lambda (s) (- (list-ref s 4) (list-ref s 3))) parts)))
                parts 'unavailable))))
    (define (emit kind data)
      (cond
        ((eq? kind 'source)
         ;; Provenance only, bounded independently of input length.
         (if (< (length sources) 256) (set! sources (cons data sources))
             (set! source-complete? #f)))
        (else
          (when (eq? kind 'capital-contrast) (set! caps data))
          (when (memq kind '(tallies punctuation normalization))
            (set-cdr! (assq kind sentence) data))
          (set! count (+ count 1))
          (if (or (>= retained %vader-trace-event-limit)
                  (and (memq kind '(token lexicon zero valence final-valence))
                       (>= (car data) %vader-trace-token-limit)))
              (set! omitted (+ omitted 1))
              (let ((old-scalars (vector-ref budget 0)) (old-nodes (vector-ref budget 1)))
                (guard (e ((error-object? e)
                           (vector-set! budget 0 old-scalars) (vector-set! budget 1 old-nodes)
                           (set! omitted (+ omitted 1))))
                  (let ((owned (%vader-copy-data
                                 (list kind
                                   (if (eq? kind 'token)
                                       (append data (list (origins (caddr data) (cadddr data))))
                                       data))
                                 budget 0)))
                    (set! events (cons owned events))
                    (set! retained (+ retained 1)))))))))
    ;; Capture the exact expanded value through the scorer, not a second pass.
    (define (observe kind data)
      (if (eq? kind 'expanded) (set! expanded (car data)) (emit kind data)))
    (let* ((scores (parameterize ((%vader-observer observe)) (vader-polarity-scores text)))
           (compound (cdr (assq 'compound scores))))
      (list
        (cons 'version 1) (cons 'scorer (string-copy "wdos-vader/1"))
        (cons 'revision (string-copy "44fc044cd877310ee8278a0eadf34bcd50d41d06"))
        (cons 'lexicon-sha256 (string-copy "ec636f884f36b5de6a4d681b2f61c08c2ec90eeb440472033f3307d0d6fa8bc9"))
        (cons 'emoji-sha256 (string-copy "25b217601fb59d4ed8f89360b719ddb4f352a40df0743f1cfb6f8150d02eb83a"))
        (cons 'scores scores) (cons 'classification (%vader-classify compound))
        (cons 'thresholds (list %vader-negative-threshold %vader-positive-threshold))
        (cons 'rounding (list 'binary-ties-to-even 3 4))
        (cons 'original (%vader-prefix text)) (cons 'original-length (string-length text))
        (cons 'expanded (%vader-prefix expanded)) (cons 'expanded-length (string-length expanded))
        (cons 'capital-contrast caps) (cons 'sentence sentence)
        (cons 'events (reverse events)) (cons 'event-count count) (cons 'omitted-events omitted)
        (cons 'truncated? (or (> omitted 0) (> (string-length text) 4096)
                             (> (string-length expanded) 4096) (not source-complete?)))
        (cons 'retention-omitted? #f)
        (cons 'provenance-omitted? (not source-complete?))
        (cons 'detail-scalars (- %vader-trace-scalar-limit (vector-ref budget 0)))
        (cons 'detail-nodes (- %vader-trace-node-limit (vector-ref budget 1)))))))

(define (vader-trace-copy trace)
  "(vader-trace-copy trace) -- copy scorer-produced plain version-1 data without scoring.
Not a general untrusted deserializer; malformed, cyclic or oversized data refuses."
  (unless (and (list? trace) (equal? (assq 'version trace) '(version . 1))
               (assq 'scores trace) (assq 'classification trace) (assq 'events trace))
    (error "VADER trace: expected version-1 analysis"))
  (%vader-copy-data trace (vector 20000 12000) 0))

(define (%vader-event-line event)
  ;; Format only recorded operations. No lexicon lookup, heuristics, scoring or
  ;; retrospective reconstruction is permitted in this presentation path.
  (let ((kind (car event)) (d (cadr event)))
    (case kind
      ((token)
       (format #f "Token #~A ~S | expanded [~A,~A) | original origins (start end kind expanded-start end): ~S"
         (car d) (cadr d) (caddr d) (cadddr d) (list-ref d 6)))
      ((emoji)
       (format #f "Emoji original [~A,~A) expanded to ~S at [~A,~A); not literal typed words."
         (car d) (cadr d) (list-ref d 4) (caddr d) (cadddr d)))
      ((lexicon)
       (format #f "Lexicon #~A ~S: ~A" (car d) (cadr d)
         (if (caddr d) (format #f "base valence ~A" (caddr d)) "no lexical evidence")))
      ((zero)
       (format #f "Zero #~A: ~A; zero contribution is not objective neutrality." (car d) (cadr d)))
      ((valence final-valence)
       (format #f "~A #~A: ~A" (if (eq? kind 'valence) "Before but" "Final token valence")
         (car d) (cadr d)))
      ((booster)
       (format #f "Booster/dampener #~A from #~A, distance ~A: ~A -> ~A (scalar ~A * weight ~A, caps included)."
         (car d) (cadr d) (caddr d) (cadddr d) (list-ref d 4) (list-ref d 5) (list-ref d 6)))
      ((negation never-so never-so-precedence)
       (format #f "~A #~A from #~A, distance ~A: ~A -> ~A (* ~A)."
         kind (car d) (cadr d) (caddr d) (cadddr d) (list-ref d 4) (list-ref d 5)))
      ((without-doubt)
       (format #f "Without-doubt exception #~A from #~A, distance ~A: ~A unchanged."
         (car d) (cadr d) (caddr d) (cadddr d)))
      ((capitalization no-before-lexicon no-negation least)
       (format #f "~A #~A: ~A -> ~A." kind (car d) (cadr d) (caddr d)))
      ((capitalization-excluded least-excluded)
       (format #f "~A #~A: ~A; valence ~A unchanged by this rule." kind (car d) (cadr d) (caddr d)))
      ((lexicon-prior)
       (format #f "Window exclusion #~A: prior #~A ~S has a lexicon entry, distance ~A; modifier/negation path skipped."
         (car d) (cadr d) (cadddr d) (caddr d)))
      ((idiom phrase-booster)
       (format #f "~A #~A ~S: ~A -> ~A." kind (car d) (cadr d) (caddr d) (cadddr d)))
      ((but)
       (format #f "But loop #~A -> destination #~A (but #~A): ~A -> ~A (* ~A), first-equal mutating score search."
         (car d) (cadr d) (caddr d) (cadddr d) (list-ref d 4) (list-ref d 5)))
      (else (format #f "~A: ~S" kind d)))))

(define (%vader-summary-value value)
  ;; Abbreviate display only. The copied trace retains the original arithmetic.
  (if (number? value) (number->string (%vader-round value 3)) "not retained"))

(define (%vader-summary-compound value)
  (let* ((n (inexact->exact (floor (+ (* (abs value) 10000) 1/2))))
         (digits (number->string (modulo n 10000))))
    (string-append (if (and (< value 0) (> n 0)) "-" "+")
                   (number->string (quotient n 10000)) "."
                   (make-string (- 4 (string-length digits)) #\0) digits)))

(define (vader-trace-summary-rows trace)
  "(vader-trace-summary-rows trace) -- concise, sectioned (role text) rows from copied evidence.
Roles describe presentation, not new inference: title, heading, positive,
negative, neutral, text, muted, warning. No rescoring or lexicon lookup.
Only retained lexical hits and applied adjustments are shown; complete raw
events/spans remain available through vader-trace-copy and vader-trace-lines."
  (let* ((trace (vader-trace-copy trace))
         (scores (cdr (assq 'scores trace))) (events (cdr (assq 'events trace)))
         (kind (cdr (assq 'classification trace)))
         (compound (cdr (assq 'compound scores)))
         (sentence (cdr (assq 'sentence trace)))
         (raw (cdr (assq 'tallies sentence)))
         (punctuation (cdr (assq 'punctuation sentence)))
         (normal (cdr (assq 'normalization sentence)))
         (hits (filter (lambda (event)
                         (and (eq? (car event) 'lexicon)
                              (number? (caddr (cadr event))))) events))
         (adjustments
           (filter (lambda (event)
                     (memq (car event)
                       '(emoji booster negation never-so never-so-precedence
                         without-doubt capitalization no-before-lexicon
                         no-negation least idiom phrase-booster but))) events)))
    (define (row role text) (list role (string-copy text)))
    (define (section title) (list (row 'text "") (row 'heading title)))
    (define (final-value index)
      (let ((event (find (lambda (event)
                          (and (eq? (car event) 'final-valence)
                               (= (car (cadr event)) index))) events)))
        (and event (cadr (cadr event)))))
    (define (polarity value)
      (cond ((and (number? value) (> value 0)) 'positive)
            ((and (number? value) (< value 0)) 'negative)
            (else 'neutral)))
    (append
      (list (row 'title "VADER wording analysis")
            (row kind
              (format #f "~A wording | compound ~A"
                (string-upcase (symbol->string kind)) (%vader-summary-compound compound)))
            (row 'text
              (format #f "Positive ~A% | Neutral ~A% | Negative ~A%"
                (%vader-round (* 100 (cdr (assq 'pos scores))) 1)
                (%vader-round (* 100 (cdr (assq 'neu scores))) 1)
                (%vader-round (* 100 (cdr (assq 'neg scores))) 1)))
            (row 'muted "Wording evidence, not mood, diagnosis or intent."))
      (if (cdr (assq 'truncated? trace))
          (list (row 'warning
                  (format #f "DETAIL INCOMPLETE: ~A events omitted. Scores remain complete."
                    (cdr (assq 'omitted-events trace)))))
          '())
      (section "MESSAGE")
      (list (row 'text (format #f "Original: ~S" (cdr (assq 'original trace)))))
      (if (string=? (cdr (assq 'original trace)) (cdr (assq 'expanded trace)))
          '()
          (list (row 'text (format #f "Expanded: ~S" (cdr (assq 'expanded trace))))
                (row 'muted "Expanded emoji descriptions are not literal typed words.")))
      (section "LEXICON EVIDENCE")
      (if (null? hits)
          (list (row 'text "No lexicon hits in the retained detail.")
                (row 'muted "Unknown words lack evidence; this does not prove objective neutrality."))
          (cons (row 'muted "Token | original lexical value -> final adjusted value")
            (map (lambda (event)
                   (let* ((data (cadr event)) (index (car data))
                          (final (final-value index)))
                     (row (polarity final)
                       (format #f "  #~A ~S: ~A -> ~A" index (cadr data)
                         (%vader-summary-value (caddr data)) (%vader-summary-value final)))))
                 hits)))
      (section "TOKEN ADJUSTMENTS")
      (if (null? adjustments)
          (list (row 'text "No token adjustment events in the retained detail."))
          (map (lambda (event)
                 (let ((text (%vader-event-line event)))
                   (row 'text (if (> (string-length text) 8000)
                                  (string-append (substring text 0 7960) "... [abbreviated]")
                                  text))))
               adjustments))
      (section "SENTENCE ARITHMETIC")
      (list
        (row 'text
          (format #f "Raw sum ~A | positive tally ~A | negative tally ~A | neutral tokens ~A"
            (%vader-summary-value (list-ref raw 0)) (%vader-summary-value (list-ref raw 1))
            (%vader-summary-value (list-ref raw 2)) (%vader-summary-value (list-ref raw 3))))
        (row 'text
          (format #f "Punctuation: ~A ! and ~A ? | emphasis ~A"
            (car punctuation) (cadr punctuation) (%vader-summary-value (caddr punctuation))))
        (row 'text
          (format #f "Adjusted sum ~A | tally denominator ~A | normalization alpha ~A"
            (%vader-summary-value (list-ref normal 0))
            (%vader-summary-value (list-ref normal 4))
            (%vader-summary-value (list-ref normal 5))))
        (row 'text
          (format #f "compound = sum / sqrt(sum*sum + alpha) -> ~A"
            (%vader-summary-compound compound)))
        (row kind
          (format #f "Rounded compound ~A; thresholds ~A / ~A -> ~A"
            (%vader-summary-compound compound)
            (car (cdr (assq 'thresholds trace))) (cadr (cdr (assq 'thresholds trace))) kind))
        (row 'muted "Tallies use positive +1, negative -1 and neutral +1; proportions are not probabilities."))
      (section "AUDIT")
      (list (row 'muted
              (format #f "~A | ~A recorded events, ~A omitted"
                (cdr (assq 'scorer trace)) (cdr (assq 'event-count trace))
                (cdr (assq 'omitted-events trace))))
            (row 'muted "Full token offsets, exclusions and raw values remain in the copied analysis.")
            (row 'muted "Display values are abbreviated; raw scoring and retained evidence are unchanged.")))))

(define (vader-trace-lines trace)
  "(vader-trace-lines trace) -- copied textual/CLI explanation of stored evidence; no scoring.
Positional event fields are documented in README.md; arithmetic is sentence-level."
  (let* ((trace (vader-trace-copy trace)) (scores (cdr (assq 'scores trace)))
         (kind (cdr (assq 'classification trace))))
    (map string-copy (append
      (list "VADER wording analysis"
            (format #f "~A | compound ~A | neg/neu/pos ~A/~A/~A"
              kind (cdr (assq 'compound scores)) (cdr (assq 'neg scores))
              (cdr (assq 'neu scores)) (cdr (assq 'pos scores)))
            "Wording evidence, not diagnosis or intended emotion."
            (if (cdr (assq 'truncated? trace))
                (format #f "DETAIL INCOMPLETE: ~A events omitted; retention: ~A; provenance: ~A; input/expanded prefixes: ~A/~A"
                  (cdr (assq 'omitted-events trace)) (cdr (assq 'retention-omitted? trace))
                  (cdr (assq 'provenance-omitted? trace))
                  (> (cdr (assq 'original-length trace)) 4096)
                  (> (cdr (assq 'expanded-length trace)) 4096))
                "Stored single-pass evidence (complete within stated bounds).")
            (format #f "Original: ~S" (cdr (assq 'original trace)))
            (format #f "Expanded: ~S" (cdr (assq 'expanded trace)))
            (format #f "Capital contrast (uppercase/total/applied): ~S"
              (cdr (assq 'capital-contrast trace)))
            "TOKEN/RULE EVIDENCE: token indices are zero-based; spans [start,end).")
      (map (lambda (e)
             (let ((text (%vader-event-line e)))
               (if (> (string-length text) 8000)
                   (string-append (substring text 0 7960) "... [display line abbreviated]")
                   text)))
           (cdr (assq 'events trace)))
      (list "SENTENCE ARITHMETIC"
            (format #f "raw sum/positive(+1)/negative(-1)/neutral count: ~S"
              (cdr (assq 'tallies (cdr (assq 'sentence trace)))))
            (format #f "punctuation (! count / ? count / capped emphasis): ~S"
              (cdr (assq 'punctuation (cdr (assq 'sentence trace)))))
            (format #f "adjusted sum/pos/neg/neu/total/alpha/compound/neg/neu/pos: ~S"
              (cdr (assq 'normalization (cdr (assq 'sentence trace)))))
            "compound = sum/sqrt(sum*sum+15); rounded binary ties-to-even, 4 places."
            "Proportions use tallies, 3 places; not additive word percentages/probabilities."
            "Classify rounded compound: >=0.05 positive; <=-0.05 negative; else neutral."
            (format #f "Scorer ~A | upstream ~A" (cdr (assq 'scorer trace)) (cdr (assq 'revision trace))))))))
