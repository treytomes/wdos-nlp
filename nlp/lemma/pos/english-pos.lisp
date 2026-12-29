;;; english-pos.lisp -- NLTK 3.9.2 pretrained English averaged-perceptron tagger.
;;; (require "nlp/lemma/pos/english-pos.lisp")
;;; (english-pos-tag '("The" "saw" "is" "sharp" "."))
;;;
;;; Inference source: https://github.com/nltk/nltk/blob/3.9.2/nltk/tag/perceptron.py
;;; Matthew Honnibal (2013), Long Duong (NLTK port), NLTK Project (2015).
;;; MIT license and model provenance: MODEL-LICENSE.txt, data/manifest.json.
;;; No training, confidence estimates, tokenization or lemmatization here.
;;; Input tokens and casing are preserved; features normalize words internally.
;;; Greedy sentence-local predictions use the two previous tags and nearby words.
;;; Dictionary lookup is case-sensitive, as in NLTK; exact score ties use the
;;; lexically largest Penn label. Model tables load lazily, once, on first use.
;;; English/ASCII feature normalization matches NLTK. Non-ASCII casing/digits
;;; follow wdos's Unicode primitives, which may differ from a Python release.

(library english-pos
	(export english-pos-tag english-pos-tags pos-normalize pos-features
			penn-to-wordnet pos-predict))

(require "perceptron.lisp")
(require "data/model.lisp")
(require "../../delivery/store.lisp")
(require "../../delivery/manifest.lisp")

(define %pos-model #f)
(define %pos-directory
	(let ((path (current-load-path)))
		(let scan ((i (- (string-length path) 1)))
			(cond ((< i 0) "")
				  ((char=? (string-ref path i) #\/) (substring path 0 (+ i 1)))
				  (else (scan (- i 1)))))))

(define (%pos-ensure-model)
	(unless %pos-model
		(let* ((release (dataset-current (dataset-store-root) "english-pos"))
			   (directory (if release (string-append (dataset-release-directory release) "/")
							  (string-append %pos-directory "data/")))
			   (count (lambda (name fallback)
						(if release
							(hash-table-ref (dataset-file-meta (dataset-release-manifest release) name) "records")
							fallback))))
			(set! %pos-model
				(read-perceptron-model
					(string-append directory "classes.txt") (count "classes.txt" %pos-class-count)
					(string-append directory "tagdict.tsv") (count "tagdict.tsv" %pos-tagdict-count)
					(string-append directory "weights.tsv") (count "weights.tsv" %pos-feature-count)))))
	%pos-model)

(define (pos-normalize word)
	"(pos-normalize word) -- NLTK-style hyphen/year/digit markers or lowercase."
	(unless (string? word) (error "POS: expected a string"))
	(let ((n (string-length word)))
		(cond
			((and (> n 0) (string-index word #\-) (not (char=? (string-ref word 0) #\-))) "!HYPHEN")
			((and (= n 4) (every char-numeric? (string->list word))) "!YEAR")
			((and (> n 0) (char-numeric? (string-ref word 0))) "!DIGITS")
			(else (string-downcase word)))))

(define (%pos-tail word)
	(substring word (max 0 (- (string-length word) 3)) (string-length word)))

(define (%pos-context tokens)
	(list->vector (append '("-START-" "-START2-") (map pos-normalize tokens) '("-END-" "-END2-"))))

(define (%pos-features word index context prev prev2)
	(let ((i (+ index 2)))
		(list
			"bias"
			(string-append "i suffix " (%pos-tail word))
			(string-append "i pref1 " (substring word 0 (min 1 (string-length word))))
			(string-append "i-1 tag " prev)
			(string-append "i-2 tag " prev2)
			(string-append "i tag+i-2 tag " prev " " prev2)
			(string-append "i word " (vector-ref context i))
			(string-append "i-1 tag+i word " prev " " (vector-ref context i))
			(string-append "i-1 word " (vector-ref context (- i 1)))
			(string-append "i-1 suffix " (%pos-tail (vector-ref context (- i 1))))
			(string-append "i-2 word " (vector-ref context (- i 2)))
			(string-append "i+1 word " (vector-ref context (+ i 1)))
			(string-append "i+1 suffix " (%pos-tail (vector-ref context (+ i 1))))
			(string-append "i+2 word " (vector-ref context (+ i 2))))))

(define (%pos-tokens! tokens)
	(unless (and (list? tokens) (every string? tokens))
		(error "POS: expected a list of token strings")))

(define (pos-features tokens index prev prev2)
	"(pos-features tokens index prev prev2) -- inspect the fourteen ordered feature strings."
	(%pos-tokens! tokens)
	(unless (and (integer? index) (exact? index) (>= index 0) (< index (length tokens))
				 (string? prev) (string? prev2))
		(error "POS: invalid feature index or previous tags"))
	(%pos-features (list-ref tokens index) index (%pos-context tokens) prev prev2))

(define (pos-predict features)
	"(pos-predict features) -- pretrained prediction from unit-valued feature strings."
	(unless (and (list? features) (every string? features))
		(error "POS: expected a list of feature strings"))
	(string-copy (perceptron-predict (%pos-ensure-model) features)))

(define (%pos-dictionary model word)
	(let ((keys (vector-ref model 1)))
		(let loop ((low 0) (high (vector-length keys)))
			(if (>= low high)
				#f
				(let* ((i (quotient (+ low high) 2)) (key (vector-ref keys i)))
					(cond
						((string=? word key)
							(vector-ref (vector-ref model 0) (vector-ref (vector-ref model 2) i)))
						((string<? word key) (loop low i))
						(else (loop (+ i 1) high))))))))

(define (english-pos-tag tokens . options)
	"(english-pos-tag tokens [use-tagdict?]) -- pairs of original token and Penn tag."
	(%pos-tokens! tokens)
	(unless (and (<= (length options) 1) (or (null? options) (boolean? (car options))))
		(error "POS: optional dictionary flag must be boolean"))
	(if (null? tokens)
		'()
		(let ((model (%pos-ensure-model)) (context (%pos-context tokens))
			  (dictionary? (if (null? options) #t (car options))))
			(let loop ((words tokens) (i 0) (prev "-START-") (prev2 "-START2-") (out '()))
				(if (null? words)
					(reverse out)
					(let* ((word (car words))
						   (tag (or (and dictionary? (%pos-dictionary model word))
									(perceptron-predict model (%pos-features word i context prev prev2)))))
						(loop (cdr words) (+ i 1) tag prev (cons (list word (string-copy tag)) out))))))))

(define (english-pos-tags tokens . options)
	"(english-pos-tags tokens [use-tagdict?]) -- Penn labels only, retaining token order."
	(map cadr (apply english-pos-tag (cons tokens options))))

(define (penn-to-wordnet tag)
	"(penn-to-wordnet tag) -- n/v/a/r or #f; proper nouns and unsupported tags bypass morphology."
	(unless (string? tag) (error "POS: Penn tag must be a string"))
	(cond
		((member tag '("NN" "NNS")) 'n)
		((member tag '("VB" "VBD" "VBG" "VBN" "VBP" "VBZ")) 'v)
		((member tag '("JJ" "JJR" "JJS")) 'a)
		((member tag '("RB" "RBR" "RBS")) 'r)
		(else #f)))
