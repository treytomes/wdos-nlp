;;; Core text operations: pure bounded normalization/matching; no regex/read/eval.
;;; Public callers validate text here before touching session state. Local set!
;;; builds fresh lists only: externally, these operations are pure.
(define %eliza-match-extension (make-parameter #f))
(define %eliza-render-extension (make-parameter #f))
(define (%eliza-strip-quotes word)
  "(%eliza-strip-quotes word) -- remove ASCII apostrophes at the edges, preserving internal ones.
For example 'hello' becomes hello, while don't remains a contraction candidate."
  (let left ((start 0))
    (if (and (< start (string-length word)) (char=? (string-ref word start) #\'))
        (left (+ start 1))
        (let right ((end (string-length word)))
          (if (and (> end start) (char=? (string-ref word (- end 1)) #\'))
              (right (- end 1))
              (substring word start end))))))

(define (%eliza-clauses text . maps)
  "(%eliza-clauses text) -- return nonempty clauses of normalized word strings.
Limit the original input to 4096 scalar characters, expanded words to 128, and
nonempty clauses to 32. Lowercase, expand known contractions once, normalize
curly apostrophes and strip edge quotes. Sentence punctuation/newlines end clauses;
other non-word characters separate words. Empty/punctuation-only text yields '().
Does not mutate text or any session. This is a small tokenizer, not Treebank/NLP
analysis: numbers such as 3.14 split at the period."
  (unless (string? text) (error "ELIZA: expected a string"))
  (when (> (string-length text) 4096) (error "ELIZA: input exceeds 4096 characters"))
  (let ((chars '()) (words '()) (clauses '()) (tokens 0) (clause-count 0))
    (define (word!)
      ;; chars is collected backwards with cons: appending every new character
      ;; would repeatedly copy the prefix. Reverse once when a word is complete.
      (unless (null? chars)
        (let* ((word (%eliza-strip-quotes (list->string (reverse chars))))
                (expanded (assoc word (if (pair? maps) (car maps) (%eliza-active-contractions)))))
          (unless (string=? word "")
            ;; Count AFTER contraction expansion: one "I'm" becomes two words.
            (for-each (lambda (token)
                        (set! tokens (+ tokens 1))
                        (when (> tokens 128) (error "ELIZA: input exceeds 128 words"))
                        (set! words (cons token words)))
                      (if expanded (cdr expanded) (list word)))))
        (set! chars '())))
    (define (clause!)
      ;; Flush any final word first; ignore empty clauses (including CRLF's
      ;; second boundary) instead of filling the clause budget with punctuation.
      (word!)
      (unless (null? words)
        (set! clause-count (+ clause-count 1))
        (when (> clause-count 32) (error "ELIZA: input exceeds 32 clauses"))
        (set! clauses (cons (reverse words) clauses))
        (set! words '())))
    (for-each
      (lambda (c)
        (let* ((n (char->integer c))
               ;; U+2018/U+2019/U+201B share the straight apostrophe treatment.
               (c (if (member n '(8216 8217 8219)) #\' c)))
          (cond ((or (char-alphabetic? c) (char-numeric? c) (char=? c #\'))
                 (set! chars (cons c chars)))
                ((member (char->integer c) '(46 33 63 59 10 13)) (clause!))
                (else (word!)))))
      (string->list (string-downcase text)))
    (clause!)
    (reverse clauses)))

(define (%eliza-reflect-tokens tokens . maps)
  "(%eliza-reflect-tokens tokens) -- return a newly assembled list of reflected words.
Tokens are already normalized. Each decision uses ORIGINAL input neighbors,
never previously reflected output, so substitutions do not cascade back.
Subject/object you and adjacent am/are/was/were use deliberately limited heuristics."
  (let loop ((tokens tokens) (previous "") (out '()))
    (if (null? tokens) (reverse out)
        (let* ((word (car tokens)) (rest (cdr tokens))
                (entry (assoc word (if (pair? maps) (car maps) (%eliza-active-reflections))))
               (reflected
                 (cond
                   ;; An ending/preposition-following you is treated as an
                   ;; object (me); otherwise as a subject (I). Ambiguities remain.
                   ((string=? word "you")
                    (if (or (null? rest)
                            (member previous '("to" "for" "with" "about" "at" "from"
                                                "than" "like" "without" "beside"
                                                "of" "near" "against" "between")))
                        "me" "I"))
                   ((and (string=? word "am") (string=? previous "i")) "are")
                   ((and (string=? word "are") (string=? previous "you")) "am")
                   ((and (string=? word "was") (string=? previous "i")) "were")
                   ((and (string=? word "were") (string=? previous "you")) "was")
                   (entry (cdr entry))
                   (else word))))
          ;; Keep word, not reflected, as the next iteration's previous token.
          (loop rest word (cons reflected out))))))

(define (%eliza-group? atom)
  "(%eliza-group? atom) -- recognize the marker on a trusted (@ name) pattern atom.
This is not a general rule-schema validator; profiles/original.lisp supplies valid shapes."
  (and (pair? atom) (eq? (car atom) '@)))

(define (%eliza-match pattern tokens . groups)
  "(%eliza-match pattern tokens) -- match a trusted decomposition against the entire token list.
Literal strings consume words without capturing; * captures zero or more words;
(@ group) captures one matching word. Return captures in left-to-right order,
or #f on failure. An empty capture list is a SUCCESS, since only #f is false.
No input lists are mutated. Shortest-prefix-first interior wildcards use a
memoized suffix search bounded to 32 atoms and 128 words."
   ;; Memoize suffix answers, not capture-dependent search prefixes. There are
   ;; at most 33*129 states and 129 candidate lengths per wildcard state. This
   ;; prevents exponential search even with adjacent/interior wildcards.
   (let* ((atoms (list->vector pattern)) (words (list->vector tokens))
          (pn (vector-length atoms)) (tn (vector-length words))
          (memo (make-hash-table)) (missing (list 'missing))
          (table (if (pair? groups) (car groups) (%eliza-active-groups))))
     (when (or (> pn 32) (> tn 128)) (error "ELIZA: matcher exceeds 32 atoms or 128 words"))
     (define (slice start end)
       (let loop ((at start) (out '()))
         (if (= at end) (reverse out) (loop (+ at 1) (cons (vector-ref words at) out)))))
     (define (match p t)
       (let* ((key (+ (* p 129) t)) (cached (hash-table-ref/default memo key missing)))
         (if (not (eq? cached missing)) cached
           (let ((answer
             (cond
               ((= p pn) (and (= t tn) '()))
               ((eq? (vector-ref atoms p) '*)
                (let try ((end (if (= (+ p 1) pn) tn t)))
                  (let ((tail (match (+ p 1) end)))
                    (if tail (cons (slice t end) tail)
                        (and (< end tn) (try (+ end 1)))))))
               ((= t tn) #f)
               ((%eliza-group? (vector-ref atoms p))
                (let* ((group (assq (cadr (vector-ref atoms p)) table))
                       (tail (and group (member (vector-ref words t) (cdr group))
                                  (match (+ p 1) (+ t 1)))))
                  (and tail (cons (list (vector-ref words t)) tail))))
               (else (and (string=? (vector-ref atoms p) (vector-ref words t))
                          (match (+ p 1) (+ t 1)))))))
             (hash-table-set! memo key answer)
             answer))))
     (match 0 0)))

(define (%eliza-render template captures)
  "(%eliza-render template captures) -- concatenate literals and numbered captures.
Trusted integer placeholders reflect once; (capture index) inserts normalized
words without reflection. Indices are one-based and in range; strings are literal
output, even if they resemble code. The result is a new string, never evaluated."
  (%eliza-render/observe template captures #f #f))

(define (%eliza-render/observe template captures emit purpose . maps)
  "(%eliza-render/observe template captures emit purpose) -- the same renderer with a private observer.
Reflection runs once per integer placeholder,never for explicit raw insertion.
Only the optional trace library supplies
emit; this is not an API for arbitrary user rendering callbacks."
  (let ((hook (%eliza-render-extension)))
    (if (and hook (hook 'owns))
        (hook 'render template captures emit purpose
              (if (pair? maps) (car maps) (%eliza-active-reflections)))
        (%eliza-render-native template captures emit purpose
              (if (pair? maps) (car maps) (%eliza-active-reflections))))))

(define (%eliza-render-native template captures emit purpose reflections)
  (let ((result
          (if (eliza-choice-template? template) (%eliza-choice-text template)
          (apply string-append
            (map (lambda (part)
                   (if (string? part) part
                        (let* ((raw? (pair? part)) (index (if raw? (cadr part) part))
                               (raw (list-ref captures (- index 1)))
                               (reflected (if raw? raw (%eliza-reflect-tokens raw
                                             reflections))))
                          (when emit (emit (if raw? 'raw-insertion 'insertion)
                                           (list purpose index raw reflected)))
                         (string-join reflected " "))))
                  template)))))
    (when emit (emit 'assembled (list purpose template result)))
    result))
(require "choice.lisp")
