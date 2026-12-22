;;; Synthetic educational rules ONLY: not diagnosis, treatment or medical advice.
(require "../../../nlp/expert/app/init.lisp")
(define (expert-medical-example)
  (display "Educational synthetic medical example: NOT diagnosis or advice.\n")
  (expert-domain-install!
    (expert-domain-stage (expert-domain-read-schema "schema.kb" "symptom(text,text)")
      (expert-domain-read-facts "facts.kb" "symptom(example,fever)")
      (expert-domain-read-rules "rules.kb" "lesson(?x,seek-qualified-help) => symptom(?x,fever)")))
  (display (expert-report-solutions
             (%expert-app-solutions "lesson(example,?action)"
                                   (expert-domain-query "lesson(example,?action)" #f)))))
(when (main-module?) (expert-medical-example))
