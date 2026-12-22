;;; Second explicit walkthrough step: a separate datum keeps runtime budgets intact.
(require "../../../nlp/expert/app/init.lisp")
(require "../../../nlp/expert/domain/forward.lisp")
(define (expert-family-forward-example)
  "Run after family.lisp; use the existing singleton KB, no implicit domain load."
  (if (not *expert-domain-document*) (error "load the family domain explicitly first"))
  (expert-domain-run-inference! "2026-12-16")
  (display "Explicit forward inference completed; no post-closure re-proving.\n")
  (display (%expert-app-summary)))
(when (main-module?) (expert-family-forward-example))
