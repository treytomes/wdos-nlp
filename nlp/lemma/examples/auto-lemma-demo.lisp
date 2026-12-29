;;; auto-lemma-demo.lisp -- no hand-supplied POS tags.
;;; (run-file "nlp/lemma/examples/auto-lemma-demo.lisp")

(require "../word-bag-pipeline.lisp")
(require "../pos/english-pos.lisp")
(require "../wordnet-lemma.lisp")

(for-each
	(lambda (sentence)
		(format #t "~A~%" sentence)
		(for-each
			(lambda (token)
				(format #t "  ~A / ~A -> POS ~A, lemma ~A~%"
					(bag-token-original token) (bag-token-tag token)
					(bag-token-pos token) (bag-token-lemma token)))
			(bag-auto-annotate sentence))
		(newline))
	'("I saw a dog." "The saw is sharp." "They went." "She goes."))
(display "POS can distinguish saw/VBD from saw/NN, but WordNet's shortest-candidate")
(newline)
(display "policy still chooses saw from (saw see); contextual sense selection is not added.")
(newline)

(let* ((rows (list (bag-auto-annotate "They went." #t #f #t)
				  (bag-auto-annotate "She goes." #t #f #t)))
	   (model (bag-build rows 'lemmas)))
	(format #t "~%Filtered shared lemmas: ~S~%"
		(map bag-match-feature (bag-shared model 0 1))))
