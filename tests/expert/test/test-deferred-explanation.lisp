;;; Isolated registration of the three original backward report assertions.
(require 'test)
(require "../../../nlp/expert/explanation.lisp")
(define (%expert-test-reset-all)
  (expert-reset-kb)
  (expert-reset-rules))
(require "deferred-explanation.lisp")
(when (main-module?) (run-tests/report))
