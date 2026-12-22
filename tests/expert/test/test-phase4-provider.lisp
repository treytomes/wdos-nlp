;;; The runner mounts an actual disposable refusing MemoryProvider at /home/g3-provider.
(require 'test)
(require "../../../nlp/expert/domain/writer.lisp")
(define (%expert-test-provider-refused thunk)
  (guard (e (#t #t)) (thunk) #f))
(define-test real-provider-write-failure
  (expert-domain-install!
    (expert-domain-stage (expert-domain-read-schema "s" "p(text,number)")
                         (expert-domain-read-facts "f" "p(a,1)") (expert-domain-read-rules "r" "")))
  (let ((facts *expert-spo-kb*) (claims *expert-domain-claims*))
    (check (%expert-test-provider-refused (lambda () (expert-domain-save! "/home/g3-provider/out"))) #t)
    (check (directory? "/home/g3-provider/out") #f)
    (check (file-exists? "/home/g3-provider/out/schema.kb") #f)
    (check (file-exists? "/home/g3-provider/out/facts.kb") #f)
    (check (eq? facts *expert-spo-kb*) #t)
    (check (eq? claims *expert-domain-claims*) #t)
    ;; Direct new-component writes are not transactionally replaced/cleaned.
    (check (%expert-test-provider-refused (lambda () (expert-domain-save-component! 'facts "/home/g3-provider/facts.kb"))) #t)
    (check (file-exists? "/home/g3-provider/facts.kb") #t)
    (check (expert-domain-read-file "/home/g3-provider/facts.kb") "")))
(when (main-module?) (run-tests/report))
