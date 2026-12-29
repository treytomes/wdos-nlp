;;; snowball-english-demo.lisp -- isolated Porter2 example.
;;; From the project root: (load "nlp/snowball/snowball-english-demo.lisp")
;;; No tokenizer, corpus, stop-word data or table library is needed.

(require "snowball-english.lisp")

(define *stemming-example-words*
	'("build" "builds" "building" "built"
	  "connect" "connected" "connecting" "connection" "connections"
	  "study" "studies" "studying"
	  "skies" "dying" "news" "herring"
	  "generously" "communism" "arsenal" "children's"))

(display "Snowball English / Porter2 (NLTK 3.9.2 compatibility)")
(newline)
(for-each
	(lambda (word)
		(format #t "~A -> ~A~%" word (snowball-english-stem word)))
	*stemming-example-words*)
(newline)
(display "Stems are matching keys, not necessarily dictionary words.")
(newline)
(display "Irregular forms need not merge: building -> build, but built -> built.")
(newline)
