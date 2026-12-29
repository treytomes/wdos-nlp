;;; Root-level CLI entry: mount the whole repository, including data-table.lisp.
(require "nlp/bayes/init.lisp")
(when (main-module?) (bayes-data-main (cdr (command-line))))
