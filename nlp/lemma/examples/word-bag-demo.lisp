;;; word-bag-demo.lisp -- inspect morphology without the full word-bag table.
;;; From project root: (run-file "nlp/lemma/examples/word-bag-demo.lisp")

(require "../word-bag-pipeline.lisp")
(require 'pretty)

(define *comparison-sentences*
	(list (bag-annotate "They build houses." '(#f v n #f))
		  (bag-annotate "He built a house." '(#f v #f n #f))))

(display "Explicit POS; lowercase on, punctuation kept, stop-word removal off.")
(newline)
(display "Sentence 0: They build houses.")
(newline)
(display "Sentence 1: He built a house.")
(newline)
(for-each
	(lambda (mode)
		(let* ((model (bag-build *comparison-sentences* mode))
			   (matches (bag-shared model 0 1)))
			(format #t "~%~A: ~D shared features~%" mode (length matches))
			(display (pretty-string
				(map (lambda (match)
						(list (bag-match-feature match)
							  (bag-match-left-forms match) (bag-match-right-forms match)))
					 matches)))
			(newline)))
	'(tokens stems lemmas))
