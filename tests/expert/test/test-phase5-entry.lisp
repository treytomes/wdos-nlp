(require 'test)
(define-test quiet-backward-entry
  (check (with-output-to-string (lambda () (require "../../../nlp/expert/init.lisp"))) "")
  (check *expert-spo-kb* '())
  (check *expert-rules* '())
  (check (guard (e (#t 'unloaded)) expert-app-run) 'unloaded)
  (check (guard (e (#t 'unloaded)) expert-run-inference) 'unloaded)
  (check (with-output-to-string (lambda () (require "../../../nlp/expert/app/init.lisp"))) "")
  (check (guard (e (#t 'unloaded)) expert-run-inference) 'unloaded)
  (check *expert-domain-document* #f))
(define-test exact-directory-entry-repeat-and-cleanup
  (call-with-output-file "/tmp/p5-entry-input" (lambda (p) (display "/summary\n/quit\n" p)))
  (let ((out (with-output-to-string
               (lambda () (with-input-from-file "/tmp/p5-entry-input"
                            (lambda () (run-file "/home/nlp/expert")))))))
    (check-true (string-search out "base=0 derived=0 rules=0 claims=0"))
    (check-true (string-search out "Bye.")))
  (let ((out (with-output-to-string
               (lambda () (with-input-from-file "/tmp/p5-entry-input"
                            (lambda () (run-file "/home/nlp/expert/app")))))))
    (check-true (string-search out "Bye.")))
  (check (main-module?) #t))
(when (main-module?) (run-tests/report))
