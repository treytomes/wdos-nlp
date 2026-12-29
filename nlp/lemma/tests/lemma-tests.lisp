;;; lemma-tests.lisp -- unit and NLTK parity tests, no Python needed at runtime.
;;; From project root: (run-file "nlp/lemma/tests/lemma-tests.lisp")

(require "../wordnet-lemma.lisp")
(require "../data-reader.lisp")
(require "nltk-fixtures.lisp")

(define *lemma-test-count* 0)
(define (lemma-check condition label)
	(unless condition (error (string-append "Lemma test failed: " label)))
	(set! *lemma-test-count* (+ *lemma-test-count* 1)))

; Real WordNet fixtures exercise every rule, all exception keys, dictionary
; validation, candidate deduplication/order, shortest selection and POS paths.
(for-each
	(lambda (fixture)
		(let ((word (car fixture)) (pos (cadr fixture))
			  (expected-candidates (caddr fixture)) (expected-lemma (cadddr fixture)))
			(lemma-check (equal? (lemma-candidates word pos) expected-candidates)
				(format #f "candidates for ~S/~A" word pos))
			(lemma-check (string=? (lemmatize word pos) expected-lemma)
				(format #f "lemma for ~S/~A" word pos))))
	*lemma-fixtures*)

(lemma-check (string=? (lemmatize "dogs") "dog") "default noun")
(lemma-check (equal? (lemma-candidates "us") '("us" "u")) "original candidate first")
(lemma-check (string=? (lemmatize "us" 'n) "u") "shortest need not be original")
(lemma-check (equal? (lemma-candidates "better" 'a) '("better" "good" "well")) "exception candidate order")
(lemma-check (string=? (lemmatize "better" 'a) "good") "first equal-length shortest wins")
(lemma-check (string=? (lemmatize "Dogs" 'n) "Dogs") "no implicit lowercasing")
(lemma-check (string=? (lemmatize "dogs." 'n) "dogs.") "no implicit punctuation removal")
(lemma-check (null? (lemma-candidates "")) "empty input candidates")
(lemma-check (string=? (lemmatize "") "") "empty input fallback")
(lemma-check (string=? (lemmatize "went" "v") "go") "string POS accepted")
(lemma-check (equal? (lemma-candidates "better" "s") (lemma-candidates "better" 'a)) "satellite morphology compatibility")
(lemma-check (equal? (lemmatize-list '("went" "saw" "eaten") 'v) '("go" "saw" "eat")) "batch order")
(lemma-check (equal? (lemmatize-list '("dogs" "children")) '("dog" "child")) "batch default noun")
(lemma-check (null? (lemmatize-list '() 'v)) "empty batch")

(let* ((unknown (string-copy "UnknownXYZ"))
	   (words (list (string-copy "dogs") unknown)))
	(lemma-check (eq? (lemmatize unknown 'n) unknown) "unknown fallback is original object")
	(lemmatize-list words)
	(lemma-check (equal? words '("dogs" "UnknownXYZ")) "caller strings and list not mutated"))

; Each public entry point validates type, POS value and optional arity.
(for-each
	(lambda (call)
		(lemma-check (guard (e (#t #t)) (call) #f) "invalid arguments rejected"))
	(list
		(lambda () (lemmatize 1))
		(lambda () (lemma-candidates #f))
		(lambda () (lemmatize-list "dogs"))
		(lambda () (lemmatize-list '("dogs" 1)))
		(lambda () (lemmatize "dogs" 'x))
		(lambda () (lemma-candidates "dogs" "noun"))
		(lambda () (lemmatize-list '() 'N))
		(lambda () (lemmatize "dogs" #f))
		(lambda () (lemma-candidates "dogs" 1))
		(lambda () (lemmatize-list '() #\n))
		(lambda () (lemmatize "dogs" 'n 'v))
		(lambda () (lemma-candidates "dogs" 'n 'v))
		(lambda () (lemmatize-list '() 'n 'v))))

(let ((unicode (string (integer->char 233))))
	(lemma-check (string=? (lemmatize unicode 'n) unicode) "Unicode unknown preserved"))

(lemma-check (equal? (read-wordnet-vector "one.words" 1 #f) '#("a")) "word loader")
(lemma-check (equal? (read-wordnet-vector "one.exceptions" 1 #t) '#(("axes" "ax" "axis"))) "exception loader")
(lemma-check (= (vector-length (read-wordnet-vector "empty.words" 0 #f)) 0) "empty loader")
(for-each
	(lambda (call)
		(lemma-check (guard (e (#t #t)) (call) #f) "loader errors rejected"))
	(list
		(lambda () (read-wordnet-vector "one.words" 0 #f))
		(lambda () (read-wordnet-vector "one.words" 2 #f))
		(lambda () (read-wordnet-vector "blank.words" 1 #f))
		(lambda () (read-wordnet-vector "bad.words" 1 #f))
		(lambda () (read-wordnet-vector "bad.exceptions" 1 #t))
		(lambda () (read-wordnet-vector "missing.words" 1 #f))
		(lambda () (read-wordnet-vector 1 1 #f))
		(lambda () (read-wordnet-vector "one.words" -1 #f))
		(lambda () (read-wordnet-vector "one.words" 1.0 #f))
		(lambda () (read-wordnet-vector "one.words" 1 0))))

(format #t "WordNet lemma: ~D checks passed.~%" *lemma-test-count*)
