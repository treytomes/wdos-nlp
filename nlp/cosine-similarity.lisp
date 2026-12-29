;;; cosine-similarity.lisp -- cosine similarity in one character-count space.
(require 'vector-math)
;;; Run with (load "nlp/cosine-similarity.lisp") from the project root.
;;;
;;; Each lowercased character is a separate dimension; its count is the value.
;;; All words use the same representation, regardless of length. Keyboard
;;; positions play no role. Anagrams and proportional counts can score 1:
;;; "coat" / "taco" and "a" / "aa". This is not a spelling-correction model.
;;; Unicode characters and punctuation count too; shifted punctuation is distinct.
;;; Empty words have zero vectors, for which cosine similarity is undefined.

(define (word-vec w)
	"Returns a case-insensitive character-count vector as a hash table."
	(let ((bag (make-hash-table)))
		(for-each
			(lambda (c)
				(let ((k (string c)))
					(hash-table-set! bag k
						(+ 1 (hash-table-ref/default bag k 0))
					)
				)
			)
			(string->list (string-downcase w)))

		bag
	)
)

(define (bag-dot bag1 bag2)
	"Dot product of two character-count vectors."
	(sparse-vector-dot bag1 bag2))

(define (bag-norm bag)
	"Euclidean norm of a character-count vector."
	(sparse-vector-norm bag))

(define (bag-cosine v1 v2)
	"Cosine between nonzero count vectors; zero vectors are an error."
	(max 0 (sparse-vector-cosine v1 v2)))

(define (cos-word w1 w2)
	"Cosine similarity of the two words' character-count vectors."
	(bag-cosine (word-vec w1) (word-vec w2)))

(define (cosine-distance w1 w2)
	"Euclidean distance between normalized count vectors, not spelling distance."
	(sqrt (max 0 (- 2 (* 2 (cos-word w1 w2))))))

; The "corpus" is a list of items you might find in a kitchen.
; You could put anything in here; the matcher simply compares the input word to the list and sorts it by distance.
;

(define *corpus* `(
	"flour"
	"sugar"
	"salt"
	"pepper"
	"water"
	"oil"
	"butter"
	"egg"
	"milk"
	"yeast"
	"baking"
	"soda"
	"vanilla"
	"cinnamon"
	"nutmeg"
	"garlic"
	"onion"
	"tomato"
	"potato"
	"carrot"
	"celery"
	"spinach"
	"lettuce"
	"rice"
	"pasta"
	"bread"
	"cheese"
	"chicken"
	"beef"
	"pork"
	"fish"
	"shrimp"
	"tofu"
	"beans"
	"lentils"
	"oats"
	"honey"
	"cocoa"
	"almond"
	"peanut"
	"cashew"
	"sesame"
	"cumin"
	"paprika"
	"thyme"
	"rosemary"
	"oregano"
	"basil"
	"sage"
	"dill"
	"chives"
	"ginger"
	"turmeric"
	"coriander"
	"fennel"
	"anise"
	"cardamom"
	"cloves"
	"allspice"
	"chili"
	"salsa"
	"gravy"
	"broth"
	"stock"
))

(define-record-type <cosine-match>
	(make-cosine-match score distance word)
	cosine-match?
	(score cosine-match-score)
	(distance cosine-match-distance)
	(word cosine-match-word)
)

(define (cosine-matches word corpus)
	"Rank nonempty corpus words in the same normalized count-vector space."
	(let ((query (word-vec word)))
		; Validate even when the corpus is empty.
		(bag-cosine query query)
		(sort
			(map (lambda (candidate)
					(let* ((score (bag-cosine query (word-vec candidate)))
						   (distance (sqrt (max 0 (- 2 (* 2 score))))))
						(make-cosine-match score distance candidate)))
				 corpus)
			(lambda (a b)
				(if (= (cosine-match-distance a) (cosine-match-distance b))
					(string<? (cosine-match-word a) (cosine-match-word b))
					(< (cosine-match-distance a) (cosine-match-distance b)))))))

(define (run-cosine-demo)
	(display "Character-count cosine ignores order: anagrams can score 1.")
	(newline)
	(display "Enter a word: ")
	(let ((word (read-line)))
		(newline)
		(cond
			((eof-object? word) #f)
			((= (string-length word) 0)
				(display "Cosine similarity is undefined for an empty word.")
				(newline))
			(else
				(let loop ((remaining (cosine-matches word *corpus*)) (n 0))
					(unless (or (null? remaining) (= n 5))
						(let ((m (car remaining)))
							(format #t "~A <-> ~A: cosine ~A, normalized-vector distance ~A~%"
								word (cosine-match-word m)
								(cosine-match-score m) (cosine-match-distance m)))
						(loop (cdr remaining) (+ n 1))))))))

(run-cosine-demo)
