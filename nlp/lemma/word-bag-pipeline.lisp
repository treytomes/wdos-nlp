;;; word-bag-pipeline.lisp -- token provenance and three independent word bags.
(require 'vector-math)
;;; From the project root: (require "nlp/lemma/word-bag-pipeline.lisp")
;;;
;;; (bag-annotate sentence pos-tags [lowercase? keep-punctuation? remove-stop-words?])
;;; (bag-annotate-tokens tokens pos-tags [same three policy flags])
;;; Flags default to #t, #t, #f. Supply either none or all three.
;;; One explicit n/v/a/r/s tag (or #f for unsupported/untagged) per Treebank token.
;;; Original spelling, token index and excluded tokens are always retained.
;;; Explicit APIs do not infer POS. bag-auto-annotate uses the pretrained
;;; English tagger on ORIGINAL tokens before lowercasing/filtering.
;;; #f bypasses WordNet morphology, not case normalization.
;;;
;;; (bag-build annotated-sentences mode) -- mode is tokens, stems or lemmas.
;;; Each model owns its vocabulary, vectors and evidence; never mix models'
;;; vector columns. Presence is binary even when several forms share a feature.
;;; (bag-shared model i j) returns feature + original forms from each sentence.
;;;
;;; Punctuation policy: tokens with no letters or digits are punctuation.
;;; Stop-word policy: case-insensitive NLTK English words, their Treebank
;;; fragments, and ca/wo/sha. This intentionally covers "'s" and "n't".
;;; Removing stop words can remove negation; disabled by default.
;;; Snowball always lowercases internally, even if lowercase? is disabled.

(library word-bag-pipeline
	(export bag-annotate bag-annotate-tokens bag-auto-annotate bag-auto-annotate-tokens
			bag-build bag-shared bag-dot-product
			bag-token? bag-token-index bag-token-original bag-token-pos bag-token-tag
			bag-token-normalized bag-token-lemma bag-token-stem
			bag-token-included? bag-token-exclusion
			bag-model? bag-model-mode bag-model-vocab bag-model-vectors
			bag-model-sentences
			bag-match? bag-match-feature bag-match-left-forms bag-match-right-forms))

(require "../treebank-tokenizer.lisp")
(require "../english-stop-words.lisp")
(require "wordnet-lemma.lisp")
(require "../snowball/snowball-english.lisp")
(require "pos/english-pos.lisp")

(define-record-type <bag-token>
	(%make-bag-token index original pos tag normalized lemma stem included exclusion)
	bag-token?
	(index bag-token-index)
	(original bag-token-original)
	(pos bag-token-pos)
	(tag bag-token-tag)
	(normalized bag-token-normalized)
	(lemma bag-token-lemma)
	(stem bag-token-stem)
	(included bag-token-included?)
	(exclusion bag-token-exclusion))

(define-record-type <bag-model>
	(%make-bag-model mode vocab vectors sentences)
	bag-model?
	(mode bag-model-mode)
	(vocab bag-model-vocab)
	(vectors bag-model-vectors)
	(sentences bag-model-sentences))

(define-record-type <bag-match>
	(%make-bag-match feature left right)
	bag-match?
	(feature bag-match-feature)
	(left bag-match-left-forms)
	(right bag-match-right-forms))

(define %bag-stop-words
	(alist->hash-table
		(map (lambda (word) (cons word #t))
			(append *english-stop-words*
				(apply append (map treebank-tokenize *english-stop-words*))
				'("ca" "wo" "sha" "n't" "'s" "'m" "'d" "'ll" "'re" "'ve")))))

(define (%bag-policy options)
	(if (null? options)
		'(#t #t #f)
		(begin
			(unless (and (= (length options) 3) (every boolean? options))
				(error "word bag: supply either no policy flags or three booleans"))
			options)))

(define (%bag-pos value)
	(let ((pos (if (string? value) (string->symbol value) value)))
		(unless (or (eq? pos #f) (and (symbol? pos) (memq pos '(n v a r s))))
			(error "word bag: POS must be n, v, a, r, s or #f"))
		pos))

(define (%bag-punctuation? word)
	(not (any (lambda (c) (or (char-alphabetic? c) (char-numeric? c)))
			  (string->list word))))

(define (%bag-annotate-tokens tokens pos-tags penn-tags options)
	(unless (and (list? tokens) (every string? tokens) (list? pos-tags)
				 (= (length tokens) (length pos-tags)))
		(error "word bag: expected strings and exactly one POS tag per token"))
	(unless (and (list? penn-tags) (= (length tokens) (length penn-tags))
				 (every (lambda (tag) (or (eq? tag #f) (string? tag))) penn-tags))
		(error "word bag: expected aligned Penn tags"))
	(let ((policy (%bag-policy options))
		  (tags (map %bag-pos pos-tags)))
		(let loop ((remaining tokens) (remaining-tags tags) (penn penn-tags) (index 0))
			(if (null? remaining)
				'()
				(let* ((original (car remaining))
					   (pos (car remaining-tags))
					   (normalized (if (car policy) (string-downcase original) original))
					   (exclusion
							(cond
								((and (not (cadr policy)) (%bag-punctuation? original)) 'punctuation)
								((and (caddr policy)
									  (hash-table-ref/default %bag-stop-words (string-downcase original) #f))
									'stop-word)
								(else #f))))
					(cons
						(%make-bag-token index original pos (car penn) normalized
							(if pos (lemmatize normalized pos) normalized)
							(snowball-english-stem normalized)
							(not exclusion) exclusion)
						(loop (cdr remaining) (cdr remaining-tags) (cdr penn) (+ index 1))))))))

(define (bag-annotate-tokens tokens pos-tags . options)
	"(bag-annotate-tokens tokens pos-tags [lowercase? keep-punctuation? remove-stop-words?])"
	(unless (list? tokens) (error "word bag: expected a token list"))
	(%bag-annotate-tokens tokens pos-tags (map (lambda (token) #f) tokens) options))

(define (bag-annotate sentence pos-tags . options)
	"(bag-annotate sentence pos-tags [three policy flags]) -- preserve Treebank tokens and analyses."
	(unless (string? sentence) (error "word bag: sentence must be a string"))
	(apply bag-annotate-tokens (cons (treebank-tokenize sentence) (cons pos-tags options))))

(define (bag-auto-annotate-tokens tokens . options)
	"(bag-auto-annotate-tokens tokens [three policy flags]) -- retain Penn tags and mapped WordNet POS."
	; Validate policies before loading/running the model.
	(%bag-policy options)
	(let ((tags (english-pos-tags tokens)))
		(%bag-annotate-tokens tokens (map penn-to-wordnet tags) tags options)))

(define (bag-auto-annotate sentence . options)
	"(bag-auto-annotate sentence [three policy flags]) -- Treebank tokens, automatic POS, lemmas."
	(unless (string? sentence) (error "word bag: sentence must be a string"))
	(apply bag-auto-annotate-tokens (cons (treebank-tokenize sentence) options)))

(define (%bag-feature mode)
	(case mode
		((tokens) bag-token-normalized)
		((stems) bag-token-stem)
		((lemmas) bag-token-lemma)
		(else (error "word bag: mode must be tokens, stems or lemmas"))))

(define (bag-build sentences mode)
	"(bag-build annotated-sentences mode) -- one shared vocabulary and binary row per sentence."
	(unless (and (list? sentences)
				 (every (lambda (row) (and (list? row) (every bag-token? row))) sentences))
		(error "word bag: expected a list of annotated sentence lists"))
	(let* ((feature (%bag-feature mode))
		   (rows (map (lambda (sentence) (map feature (filter bag-token-included? sentence))) sentences))
		   (vocab (sort (delete-duplicates (apply append rows) string=?) string<?))
		   (vectors
				(map (lambda (row)
						(list->vector (map (lambda (term) (if (member term row) 1 0)) vocab)))
					 rows)))
		(%make-bag-model mode vocab vectors sentences)))

(define (bag-dot-product v0 v1)
	"(bag-dot-product v0 v1) -- corresponding products; binary bags count shared features."
	(vector-dot v0 v1))

(define (%bag-forms sentence feature value)
	(delete-duplicates
		(map bag-token-original
			(filter (lambda (token)
						(and (bag-token-included? token) (string=? (feature token) value)))
					sentence))
		string=?))

(define (bag-shared model i j)
	"(bag-shared model i j) -- sorted shared features with original forms from both sentences."
	(unless (bag-model? model) (error "word bag: expected a model"))
	(let ((count (length (bag-model-sentences model))))
		(unless (and (integer? i) (exact? i) (>= i 0) (< i count)
					 (integer? j) (exact? j) (>= j 0) (< j count))
			(error "word bag: sentence indices must be in range")))
	(let* ((v0 (list-ref (bag-model-vectors model) i))
		   (v1 (list-ref (bag-model-vectors model) j))
		   (left (list-ref (bag-model-sentences model) i))
		   (right (list-ref (bag-model-sentences model) j))
		   (feature (%bag-feature (bag-model-mode model))))
		(map (lambda (column)
				(let ((value (list-ref (bag-model-vocab model) column)))
					(%make-bag-match value
						(%bag-forms left feature value) (%bag-forms right feature value))))
			 (filter (lambda (column) (and (= (vector-ref v0 column) 1) (= (vector-ref v1 column) 1)))
					 (iota (length (bag-model-vocab model)))))))
