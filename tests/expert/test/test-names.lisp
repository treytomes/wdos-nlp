;;; Pinned source expectations; only imports/binding names/entry adapted.
;;; Unit tests for expert/names.lisp (specs/00-libraries-and-tests.md R-7)
;;;
;;; Run with:  cog-lisp.sh expert/test/test-names.lisp

(require 'test)
(require "../../../nlp/expert/names.lisp")

(define-test capitalize-the-first-character
  (check (expert-capitalize "lisp") "Lisp")
  (check (expert-capitalize "Lisp") "Lisp")
  (check (expert-capitalize "x") "X")
  (check (expert-capitalize "") ""))

(define-test display-names-of-symbols
  (check (expert-symbol->display-name 'sample-person) "Sample Person")
  (check (expert-symbol->display-name 'child-b1) "Child B1")
  (check (expert-symbol->display-name 'alice) "Alice"))

(when (main-module?) (run-tests/report))
