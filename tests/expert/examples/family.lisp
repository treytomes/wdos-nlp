;;; Primary walkthrough: frozen micro-expert .kb domain, fixed calendar, offline.
(require "../../../nlp/expert/app/init.lisp")
(define (expert-family-example)
  "Replaces the singleton KB explicitly; proofs precede full forward closure (G2)."
  (expert-domain-load! "/home/nlp/expert/domains/family")
  (display "Family .kb: explicit load; as-of 2026-12-16\n")
  (let* ((question "is-uncle-of(?x,tim)")
         (selected (expert-domain-query question "2026-12-16")))
    (unless (equal? (sort (map (lambda (e) (expert-walk '?x e)) selected) string<?)
                    '("george" "henry")) (error "family answer mismatch"))
    (display (expert-report-solutions (%expert-app-solutions question selected)))
    (display (expert-report-proofs
               (expert-plain-term (expert-domain-prove question "2026-12-16" selected)))))
  (display "Next explicit step: run-file /home/tests/expert/examples/family-forward.lisp\n")
  (display (%expert-app-summary)))
(when (main-module?) (expert-family-example))
