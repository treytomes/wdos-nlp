;;; pos-demo.lisp -- pretrained tagging, independent of WordNet.
;;; From project root: (run-file "nlp/lemma/pos/examples/pos-demo.lisp")

(require "../english-pos.lisp")
(require "../../../treebank-tokenizer.lisp")

(for-each
	(lambda (sentence)
		(format #t "~A~%" sentence)
		(for-each
			(lambda (pair)
				(format #t "  ~A / ~A -> WordNet ~A~%"
					(car pair) (cadr pair) (penn-to-wordnet (cadr pair))))
			(english-pos-tag (treebank-tokenize sentence)))
		(newline))
	'("I saw a dog." "The saw is sharp." "They build houses." "He built a house."))
