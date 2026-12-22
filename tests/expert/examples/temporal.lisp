(require "../../../nlp/expert/app/init.lisp")
(define (expert-temporal-example)
  (expert-domain-install!
    (expert-domain-stage (expert-domain-read-schema "s" "")
      (expert-domain-read-facts "f" "reading(example,12) @ [9:30,10:00]")
      (expert-domain-read-rules "r" "")))
  (display "Authored inclusive clock span: endpoint 10:00 included; 10:00:01 excluded.\n")
  (for-each
    (lambda (question)
      (display (expert-report-solutions
                 (%expert-app-solutions question (expert-domain-query question #f)))))
    '("reading(example,?n) @ 10:00" "reading(example,?n) @ 10:00:01")))
(when (main-module?) (expert-temporal-example))
