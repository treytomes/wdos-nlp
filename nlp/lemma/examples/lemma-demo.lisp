;;; lemma-demo.lisp -- explicit-POS examples, independent of word-bag.
;;; From the project root: (run-file "nlp/lemma/examples/lemma-demo.lisp")

(require "../wordnet-lemma.lisp")

(display "WordNet 3.0 lemmatizer (NLTK 3.9.2; POS is supplied, not inferred)")
(newline)
(for-each
	(lambda (example)
		(let ((word (car example)) (pos (cadr example)))
			(format #t "~A / ~A -> ~A; candidates ~S~%"
				word pos (lemmatize word pos) (lemma-candidates word pos))))
	'(("saw" n) ("saw" v) ("went" v) ("went" n)
	  ("dogs" n) ("children" n) ("aardwolves" n) ("running" v)
	  ("better" a) ("better" r) ("us" n) ("Dogs" n) ("unknownxyz" n)))
(newline)
(display "Capitalization is preserved; shortest-candidate selection can surprise.")
(newline)
