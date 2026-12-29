;;; Root-level test entry keeps the shared table dependency inside CLI /home.
(when (main-module?) (load "nlp/bayes/tests.lisp"))
