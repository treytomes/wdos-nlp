(require "../../../nlp/expert/app/init.lisp")
(define (expert-persistence-example destination)
  "Explicit NEW ephemeral destination only; repeated runs refuse rather than overwrite."
  (expert-domain-install!
    (expert-domain-stage (expert-domain-read-schema "s" "reading(text,number)")
      (expert-domain-read-facts "f" "reading(example,12) @ 9:30 ~ 80%")
      (expert-domain-read-rules "r" "")))
  (expert-domain-save! destination)
  (expert-domain-load! destination)
  (display "Fresh domain save/load: not atomic or durable publication; /tmp is ephemeral.\n")
  (display (expert-report-facts (%expert-domain-live-claims))))
(when (main-module?) (expert-persistence-example "/tmp/expert-example-copy"))
