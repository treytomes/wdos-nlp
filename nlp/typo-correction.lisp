;;; typo-correction.lisp -- keyboard-weighted Levenshtein distance.
;;; Run with (load "nlp/typo-correction.lisp") from the project root.
;;;
;;; Words are lowercased, but character order and multiplicity are retained.
;;; Insertions/deletions cost 1. Identical characters cost 0; substitutions
;;; cost min(1, 1/4 + keyboard-distance/4). Nearby keys are cheaper mistakes,
;;; but distinct keys never cost zero. Unknown characters substitute at cost 1.
;;; This is a tunable typo heuristic, not a cosine score or a probability.
;;; Transpositions require ordinary edits; there is no special swap operation.

(define-record-type <keyboard-point>
	(make-keyboard-point x y)
	keyboard-point?
	(x keyboard-point-x)
	(y keyboard-point-y))

; Approximate US QWERTY key centers, in key-width units, with staggered rows.
; Row strings avoid gaps between m, comma, period and slash.
(define *typo-key-pos* (make-hash-table))

(define (add-keyboard-row keys x0 y)
	(let loop ((i 0))
		(when (< i (string-length keys))
			(hash-table-set! *typo-key-pos* (string (string-ref keys i))
				(make-keyboard-point (+ x0 i) y))
			(loop (+ i 1)))))

(add-keyboard-row "`1234567890-=" 0 0)
(add-keyboard-row "qwertyuiop[]\\" 3/2 1)
(add-keyboard-row "asdfghjkl;'" 7/4 2)
(add-keyboard-row "zxcvbnm,./" 9/4 3)
(hash-table-set! *typo-key-pos* "\t" (make-keyboard-point 1/4 1))
(hash-table-set! *typo-key-pos* " " (make-keyboard-point 6 4))

; Shifted punctuation shares a physical position, not character identity.
(define *typo-base-key-map*
	(alist->hash-table
		'(("!" . "1") ("@" . "2") ("#" . "3") ("$" . "4")
		  ("%" . "5") ("^" . "6") ("&" . "7") ("*" . "8")
		  ("(" . "9") (")" . "0") ("_" . "-") ("+" . "=")
		  ("{" . "[") ("}" . "]") (":" . ";") ("\"" . "'")
		  ("<" . ",") (">" . ".") ("?" . "/") ("~" . "`")
		  ("|" . "\\"))))

(define (typo-key-position c)
	(let* ((key (string-downcase c))
		   (base (hash-table-ref/default *typo-base-key-map* key key)))
		(hash-table-ref/default *typo-key-pos* base #f)))

(define (key-substitution-cost c1 c2)
	"Zero for identical lowercased characters; positive for every substitution."
	(let ((a (string-downcase c1)) (b (string-downcase c2)))
		(if (string=? a b)
			0
			(let ((p1 (typo-key-position a)) (p2 (typo-key-position b)))
				(if (and p1 p2)
					(let ((dx (- (keyboard-point-x p1) (keyboard-point-x p2)))
						  (dy (- (keyboard-point-y p1) (keyboard-point-y p2))))
						(min 1 (+ 1/4 (/ (sqrt (+ (* dx dx) (* dy dy))) 4))))
					1)))))

(define (typo-distance w1 w2)
	"Minimum weighted insertion/deletion/substitution cost; O(n*m) time, O(m) space."
	(let* ((a (string-downcase w1))
		   (b (string-downcase w2))
		   (n (string-length a))
		   (m (string-length b))
		   (previous (make-vector (+ m 1) 0))
		   (current (make-vector (+ m 1) 0)))
		; Empty source to each target prefix: insert every character.
		(let init ((j 0))
			(when (<= j m)
				(vector-set! previous j j)
				(init (+ j 1))))
		(let rows ((i 1))
			(if (> i n)
				(vector-ref previous m)
				(begin
					(vector-set! current 0 i)
					(let columns ((j 1))
						(when (<= j m)
							(vector-set! current j
								(min
									(+ (vector-ref previous j) 1)
									(+ (vector-ref current (- j 1)) 1)
									(+ (vector-ref previous (- j 1))
										(key-substitution-cost
											(string (string-ref a (- i 1)))
											(string (string-ref b (- j 1)))))))
							(columns (+ j 1))))
					(let ((old previous))
						(set! previous current)
						(set! current old))
					(rows (+ i 1)))))))

(define *typo-corpus*
	'("flour" "sugar" "salt" "pepper" "water" "oil" "butter" "egg"
	  "milk" "yeast" "baking" "soda" "vanilla" "cinnamon" "nutmeg"
	  "garlic" "onion" "tomato" "potato" "carrot" "celery" "spinach"
	  "lettuce" "rice" "pasta" "bread" "cheese" "chicken" "beef" "pork"
	  "fish" "shrimp" "tofu" "beans" "lentils" "oats" "honey" "cocoa"
	  "almond" "peanut" "cashew" "sesame" "cumin" "paprika" "thyme"
	  "rosemary" "oregano" "basil" "sage" "dill" "chives" "ginger"
	  "turmeric" "coriander" "fennel" "anise" "cardamom" "cloves"
	  "allspice" "chili" "salsa" "gravy" "broth" "stock"))

(define-record-type <typo-match>
	(make-typo-match distance word)
	typo-match?
	(distance typo-match-distance)
	(word typo-match-word))

(define (typo-matches word corpus)
	"Rank candidates by weighted edit distance, breaking ties alphabetically."
	(sort
		(map (lambda (candidate)
				(make-typo-match (typo-distance word candidate) candidate))
			 corpus)
		(lambda (a b)
			(if (= (typo-match-distance a) (typo-match-distance b))
				(string<? (typo-match-word a) (typo-match-word b))
				(< (typo-match-distance a) (typo-match-distance b))))))

(define (run-typo-demo)
	(display "Keyboard-weighted edit distance: smaller is better.")
	(newline)
	(display "Enter a word to correct: ")
	(let ((word (read-line)))
		(newline)
		(cond
			((eof-object? word) #f)
			((= (string-length word) 0)
				(display "Please enter a nonempty word.") (newline))
			(else
				(let loop ((remaining (typo-matches word *typo-corpus*)) (n 0))
					(unless (or (null? remaining) (= n 5))
						(let ((m (car remaining)))
							(format #t "~A <-> ~A: weighted edit distance ~A~%"
								word (typo-match-word m) (typo-match-distance m)))
						(loop (cdr remaining) (+ n 1))))))))

(run-typo-demo)
