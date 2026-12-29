;;; prepare-demo.lisp -- local, pure Lisp release preparation.
;;; (load "nlp/delivery/prepare-demo.lisp")
;;; Edit source/destination/version for your mount; destination must be new.
;;; This prepares files only. It does not publish or upload anything.

(require "dataset-delivery.lisp")
(display "Preparing WordNet; portable SHA-256 can take time on large files.")
(newline)
(dataset-prepare "/home/nlp/lemma" "/home/prepared-wordnet-v1" "wordnet" "wordnet-3.0-v1"
	'#("https://raw.githubusercontent.com/nltk/nltk_data/96f9b3252457a2b97e52aec64c3dfceeb5c312d5/packages/corpora/wordnet.zip"
	   "https://github.com/nltk/nltk/blob/3.9.2/LICENSE.txt"))
(display "Prepared /home/prepared-wordnet-v1/manifest.json; host this folder over HTTPS.")
(newline)
