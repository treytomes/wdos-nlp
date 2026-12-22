;;; Pinned source expectations; only imports/binding names/entry adapted.
;;; Persistence tests for base facts, rules, and their metadata.

(require 'test)
(require "../../../nlp/expert/knowledge-base.lisp")
(require "../../../nlp/expert/inference-core.lisp")
(require "../../../nlp/expert/forward-chaining.lisp")
(require "../../../nlp/expert/persistence.lisp")

(define %expert-test-persistence-test-path "/tmp/cog-lisp-persistence-test.sexp")
(define %expert-test-persistence-invalid-path "/tmp/cog-lisp-persistence-invalid.sexp")

(define (%expert-test-reset-persistence-test)
  "(reset-persistence-test)
Empties the knowledge base and the rules: a fresh start for a test."
  (expert-reset-kb)
  (expert-reset-rules))

(define-test persistence-round-trip-restores-base-state-only
  (%expert-test-reset-persistence-test)
  (expert-assert-spo 'alice 'likes 'lisp 0.7)
  (expert-assert-temporal 'event 'occurs 'now 100 200 0.6)
  (expert-defrule (alice knows lisp) (alice likes lisp) :cf 0.8 :salience 7)
  (expert-assert-derived 'runtime 'temporary 'yes 'should-not-persist)
  (let ((clock *expert-assertion-clock*)
        (fact-time (expert-fact-recency '(alice likes lisp))))
    (expert-legacy-save-kb %expert-test-persistence-test-path)
    (expert-reset-kb)
    (expert-reset-rules)
    (expert-assert-spo 'discard 'this 'fact)
    (expert-legacy-load-kb %expert-test-persistence-test-path)
    (check *expert-spo-kb* '((event occurs now) (alice likes lisp)))
    (check *expert-rules* '(((alice knows lisp) ((alice likes lisp)) 0.8 7)))
    (check (length *expert-working-memory*) 0)
    (check (expert-fact-cf 'alice 'likes 'lisp) 0.7)
    (check (expert-fact-cf 'event 'occurs 'now) 0.6)
    (check (expert-fact-interval 'event 'occurs 'now) '(100 . 200))
    (check (expert-fact-recency '(alice likes lisp)) fact-time)
    (check *expert-assertion-clock* clock)
    (check-false (member '(runtime temporary yes) (expert-all-spo-facts)))
    (check-false (member '(discard this fact) (expert-all-spo-facts)))
    ;; Loading restores rules without firing them; forward inference remains explicit.
    (check-false (member '(alice knows lisp) (expert-all-spo-facts)))
    (expert-run-inference)
    (check-true (member '(alice knows lisp) (expert-all-spo-facts))))
  (delete-file %expert-test-persistence-test-path))

(define-test persistence-rejects-unsupported-version-without-changing-kb
  (%expert-test-reset-persistence-test)
  (expert-assert-spo 'keep 'this 'fact)
  (call-with-output-file %expert-test-persistence-invalid-path
    (lambda (port)
      (write '(cog-lisp-kb 99 (facts ()) (rules ()) (assertion-clock 0)) port)
      (newline port)))
  (check-error (expert-legacy-load-kb %expert-test-persistence-invalid-path) "unsupported persistence version")
  (check *expert-spo-kb* '((keep this fact)))
  (delete-file %expert-test-persistence-invalid-path))

;;; --- specs/00-libraries-and-tests.md R-9: every way a file can be wrong ------

(define (%expert-test-file-with text)
  "(file-with text)
A file holding the given text"
  (call-with-output-file %expert-test-persistence-invalid-path (lambda (port) (display text port)))
  %expert-test-persistence-invalid-path)

(define (%expert-test-payload-file facts rules clock)
  "(payload-file facts rules clock)
A file holding a payload with the given facts, rules and clock (the parts replaced as given, so each can be malformed)"
  (%expert-test-file-with (with-output-to-string
               (lambda () (write (list 'cog-lisp-kb 1 facts rules clock))))))

(define %expert-test-good-facts '(facts (((a p b) 1.0 #f 1))))
(define %expert-test-good-rules '(rules ()))
(define %expert-test-good-clock '(assertion-clock 1))

(define-test load-refuses-a-file-that-is-not-one-datum
  (check-error (expert-legacy-load-kb (%expert-test-file-with "")) "load-kb: empty knowledge-base file")
  (check-error (expert-legacy-load-kb (%expert-test-file-with "(cog-lisp-kb) (more)")) "load-kb: expected exactly one data expression"))

(define-test load-refuses-a-wrong-header
  (check-error (expert-legacy-load-kb (%expert-test-file-with "#(not a list)")) "load-kb: not a Cog-Lisp knowledge-base file")
  (check-error (expert-legacy-load-kb (%expert-test-file-with "(cog-lisp-kb 1)")) "load-kb: not a Cog-Lisp knowledge-base file")
  (check-error (expert-legacy-load-kb (%expert-test-file-with "(other-kb 1 a b c)")) "load-kb: not a Cog-Lisp knowledge-base file"))

(define-test load-refuses-malformed-sections
  (check-error (expert-legacy-load-kb (%expert-test-payload-file 'facts %expert-test-good-rules %expert-test-good-clock)) "load-kb: malformed facts section")
  (check-error (expert-legacy-load-kb (%expert-test-payload-file '(facts) %expert-test-good-rules %expert-test-good-clock)) "load-kb: malformed facts section")
  (check-error (expert-legacy-load-kb (%expert-test-payload-file '(fakts ()) %expert-test-good-rules %expert-test-good-clock)) "load-kb: malformed facts section")
  (check-error (expert-legacy-load-kb (%expert-test-payload-file %expert-test-good-facts 'rules %expert-test-good-clock)) "load-kb: malformed rules section")
  (check-error (expert-legacy-load-kb (%expert-test-payload-file %expert-test-good-facts '(rules) %expert-test-good-clock)) "load-kb: malformed rules section")
  (check-error (expert-legacy-load-kb (%expert-test-payload-file %expert-test-good-facts '(rulez ()) %expert-test-good-clock)) "load-kb: malformed rules section")
  (check-error (expert-legacy-load-kb (%expert-test-payload-file %expert-test-good-facts %expert-test-good-rules 'clock)) "load-kb: malformed assertion clock")
  (check-error (expert-legacy-load-kb (%expert-test-payload-file %expert-test-good-facts %expert-test-good-rules '(assertion-clock))) "load-kb: malformed assertion clock")
  (check-error (expert-legacy-load-kb (%expert-test-payload-file %expert-test-good-facts %expert-test-good-rules '(clock 1))) "load-kb: malformed assertion clock")
  (check-error (expert-legacy-load-kb (%expert-test-payload-file %expert-test-good-facts %expert-test-good-rules '(assertion-clock 1.5))) "load-kb: malformed assertion clock")
  (check-error (expert-legacy-load-kb (%expert-test-payload-file %expert-test-good-facts %expert-test-good-rules '(assertion-clock -1))) "load-kb: malformed assertion clock"))

(define-test load-refuses-malformed-fact-records
  (define (with-fact record) (%expert-test-payload-file (list 'facts (list record)) %expert-test-good-rules %expert-test-good-clock))
  (check-error (expert-legacy-load-kb (with-fact 'a-symbol)) "load-kb: malformed fact record")
  (check-error (expert-legacy-load-kb (with-fact '((a p b) 1.0 #f))) "load-kb: malformed fact record")
  (check-error (expert-legacy-load-kb (with-fact '(not-a-triple 1.0 #f 1))) "load-kb: fact must be an SPO triple")
  (check-error (expert-legacy-load-kb (with-fact '((a p) 1.0 #f 1))) "load-kb: fact must be an SPO triple")
  (check-error (expert-legacy-load-kb (with-fact '((a p b) "high" #f 1))) "load-kb: certainty factor must be in [-1, 1]")
  (check-error (expert-legacy-load-kb (with-fact '((a p b) -2 #f 1))) "load-kb: certainty factor must be in [-1, 1]")
  (check-error (expert-legacy-load-kb (with-fact '((a p b) 1.0 (1 2 3) 1))) "load-kb: malformed temporal interval")
  (check-error (expert-legacy-load-kb (with-fact '((a p b) 1.0 some-interval 1))) "load-kb: malformed temporal interval")
  (check-error (expert-legacy-load-kb (with-fact '((a p b) 1.0 (late 2) 1))) "load-kb: malformed temporal interval")
  (check-error (expert-legacy-load-kb (with-fact '((a p b) 1.0 (5 two) 1))) "load-kb: malformed temporal interval")
  (check-error (expert-legacy-load-kb (with-fact '((a p b) 1.0 (9 2) 1))) "load-kb: malformed temporal interval")
  (check-error (expert-legacy-load-kb (with-fact '((a p b) 1.0 #f 1.5))) "load-kb: invalid fact assertion timestamp")
  (check-error (expert-legacy-load-kb (with-fact '((a p b) 1.0 #f -1))) "load-kb: invalid fact assertion timestamp")
  (check-error (expert-legacy-load-kb (with-fact '((a p b) 1.0 #f 2))) "load-kb: invalid fact assertion timestamp")
  (check-error (expert-legacy-load-kb (%expert-test-payload-file '(facts (((a p b) 1.0 #f 1) ((a p b) 0.5 #f 1))) %expert-test-good-rules %expert-test-good-clock))
               "load-kb: duplicate base fact"))

(define-test load-takes-intervals-open-at-either-end
  (%expert-test-reset-persistence-test)
  (expert-legacy-load-kb (%expert-test-payload-file '(facts (((a p b) 1.0 (#f 9) 1) ((c q d) 1.0 (3 #f) 1))) %expert-test-good-rules %expert-test-good-clock))
  (check (expert-fact-interval 'a 'p 'b) '(#f . 9))
  (check (expert-fact-interval 'c 'q 'd) '(3 . #f)))

(define-test load-refuses-malformed-rules
  (check-error (expert-legacy-load-kb (%expert-test-payload-file %expert-test-good-facts '(rules (a-symbol)) %expert-test-good-clock)) "load-kb: malformed rule record")
  (check-error (expert-legacy-load-kb (%expert-test-payload-file %expert-test-good-facts '(rules (((a p b) () 1.0))) %expert-test-good-clock)) "load-kb: malformed rule record")
  (check-error (expert-legacy-load-kb (%expert-test-payload-file %expert-test-good-facts '(rules (((?x p b) () 1.0 0))) %expert-test-good-clock))
               "rule head contains an unbound variable"))

(when (main-module?) (run-tests/report))
