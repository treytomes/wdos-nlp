;;; wordnet-lemma.lisp -- explicit-POS English WordNet lemmatization.
;;; From the project root: (require "nlp/lemma/wordnet-lemma.lisp")
;;;
;;; Public API:
;;;   (lemmatize "dogs")                ; => "dog" (noun by default)
;;;   (lemmatize "went" 'v)             ; => "go"
;;;   (lemma-candidates "saw" 'v)       ; => ("saw" "see")
;;;   (lemma-candidates "us" 'n)        ; => ("us" "u")
;;;   (lemmatize-list '("went" "saw") 'v)
;;;
;;; Compatibility: NLTK 3.9.2 WordNetLemmatizer + WordNet 3.0.
;;; https://github.com/nltk/nltk/blob/3.9.2/nltk/stem/wordnet.py
;;; https://github.com/nltk/nltk/blob/3.9.2/nltk/corpus/reader/wordnet.py
;;; Adapted from WordNetLemmatizer.lemmatize and WordNetCorpusReader._morphy.
;;; Copyright 2001-2025 NLTK Project. Authors include Steven Bird,
;;; Edward Loper, Eric Kafe and the WordNet reader's contributors.
;;; Python's implementation is translated to wdos Lisp; see NLTK-LICENSE.txt.
;;; Lexical data: WordNet 3.0, copyright 2006 Princeton University.
;;; See WORDNET-LICENSE.txt and data/manifest.json for licenses and provenance.
;;;
;;; Tags may be symbols n/v/a/r/s or the equivalent one-character strings.
;;; POS is supplied, NOT inferred. Input case is preserved, matching NLTK:
;;; lowercase explicitly before calling if that is the application's policy.
;;; Unknown words return unchanged; candidate enumeration returns an empty list.
;;; Rules are applied ONCE to the original word, not iteratively to candidates.
;;; Exceptions suppress suffix-rule generation, but the original word is still
;;; checked first. Candidates must occur in the POS-specific lexical index.
;;; Deduplication and equal-length ties preserve first-candidate order.
;;; The selected lemma is the SHORTEST candidate, not necessarily the original.
;;; As in NLTK's morphology lookup, s shares the a index and exception rules.
;;; No tokenization, stop-word filtering, POS tagging or stemming is performed.
;;; Strings and input lists are never mutated. Data is eagerly loaded once into
;;; sorted vectors; binary searches avoid large runtime hash-table overhead.

(library wordnet-lemma
	(export lemmatize lemma-candidates lemmatize-list))

(require "data-reader.lisp")
(require "../delivery/store.lisp")
(require "../delivery/manifest.lisp")

(define %wn-release (dataset-current (dataset-store-root) "wordnet"))
(define %wn-directory
	(let ((path (current-load-path)))
		(let scan ((i (- (string-length path) 1)))
			(if (char=? (string-ref path i) #\/) (substring path 0 (+ i 1)) (scan (- i 1))))))
(define (%wn-read name count rows?)
	(if %wn-release
		(read-wordnet-vector (string-append (dataset-release-directory %wn-release) "/" name)
			(hash-table-ref (dataset-file-meta (dataset-release-manifest %wn-release) name) "records") rows?)
		(read-wordnet-vector (string-append %wn-directory "data/" name) count rows?)))
(define %wn-n-words (%wn-read "wordnet-noun.words" 117798 #f))
(define %wn-n-exceptions (%wn-read "wordnet-noun.exceptions" 2050 #t))
(define %wn-v-words (%wn-read "wordnet-verb.words" 11529 #f))
(define %wn-v-exceptions (%wn-read "wordnet-verb.exceptions" 2401 #t))
(define %wn-a-words (%wn-read "wordnet-adj.words" 21479 #f))
(define %wn-a-exceptions (%wn-read "wordnet-adj.exceptions" 1489 #t))
(define %wn-r-words (%wn-read "wordnet-adv.words" 4481 #f))
(define %wn-r-exceptions (%wn-read "wordnet-adv.exceptions" 7 #t))

; Exact substitution order from NLTK 3.9.2, including alternative verb endings.
(define %wn-n-rules
	'(("s" "") ("ses" "s") ("ves" "f") ("xes" "x") ("zes" "z")
	  ("ches" "ch") ("shes" "sh") ("men" "man") ("ies" "y")))
(define %wn-v-rules
	'(("s" "") ("ies" "y") ("es" "e") ("es" "")
	  ("ed" "e") ("ed" "") ("ing" "e") ("ing" "")))
(define %wn-a-rules '(("er" "") ("est" "") ("er" "e") ("est" "e")))

(define (%wn-pos options)
	(when (> (length options) 1)
		(error "lemmatizer: expected at most one POS tag"))
	(let* ((value (if (null? options) 'n (car options)))
		   (pos (if (string? value) (string->symbol value) value)))
		(unless (and (symbol? pos) (memq pos '(n v a r s)))
			(error "lemmatizer: POS must be n, v, a, r or s"))
		pos))

(define (%wn-resources pos)
	(case pos
		((n) (list %wn-n-words %wn-n-exceptions %wn-n-rules))
		((v) (list %wn-v-words %wn-v-exceptions %wn-v-rules))
		((a s) (list %wn-a-words %wn-a-exceptions %wn-a-rules))
		((r) (list %wn-r-words %wn-r-exceptions '()))))

(define (%wn-search key entries key-of)
	; Return an index or #f. Index zero is true in Scheme.
	(let loop ((low 0) (high (vector-length entries)))
		(if (>= low high)
			#f
			(let* ((middle (quotient (+ low high) 2))
				   (candidate (key-of (vector-ref entries middle))))
				(cond
					((string=? key candidate) middle)
					((string<? key candidate) (loop low middle))
					(else (loop (+ middle 1) high)))))))

(define (%wn-substitutions word rules)
	(filter-map
		(lambda (rule)
			(let ((old (car rule)) (new (cadr rule)))
				(and (string-suffix? old word)
					 (string-append
						(substring word 0 (- (string-length word) (string-length old)))
						new))))
		rules))

(define (%wn-candidates word pos)
	(let* ((resources (%wn-resources pos))
		   (words (car resources))
		   (exceptions (cadr resources))
		   (exception-index (%wn-search word exceptions car))
		   (forms (if exception-index
					  (cdr (vector-ref exceptions exception-index))
					  (%wn-substitutions word (caddr resources)))))
		(delete-duplicates
			(filter (lambda (form) (%wn-search form words (lambda (entry) entry)))
					(cons word forms))
			string=?)))

(define (lemma-candidates word . options)
	"(lemma-candidates word [pos]) -- ordered, distinct WordNet candidates; noun by default."
	(unless (string? word) (error "lemma-candidates: expected a string"))
	(%wn-candidates word (%wn-pos options)))

(define (%wn-shortest candidates original)
	(if (null? candidates)
		original
		(let loop ((remaining (cdr candidates)) (best (car candidates)))
			(if (null? remaining)
				best
				(loop (cdr remaining)
					(if (< (string-length (car remaining)) (string-length best))
						(car remaining)
						best))))))

(define (lemmatize word . options)
	"(lemmatize word [pos]) -- shortest WordNet lemma, or unchanged input; noun by default."
	(unless (string? word) (error "lemmatize: expected a string"))
	(%wn-shortest (%wn-candidates word (%wn-pos options)) word))

(define (lemmatize-list words . options)
	"(lemmatize-list words [pos]) -- new list of lemmas for one explicit POS, preserving order."
	(unless (and (list? words) (every string? words))
		(error "lemmatize-list: expected a list of strings"))
	(let ((pos (%wn-pos options)))
		(map (lambda (word) (%wn-shortest (%wn-candidates word pos) word)) words)))
