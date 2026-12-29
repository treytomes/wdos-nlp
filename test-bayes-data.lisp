;;; Optional slow regression against the already downloaded pinned dataset.
;;; Run: wdos --timeout 300000 test-bayes-data.lisp
(when (main-module?) (load "nlp/bayes/full-data-tests.lisp"))
