(require 'test)
(require "../../../nlp/expert/init.lisp")

(define-test actual-peers-quiet-import-and-expert-lifecycle
  (expert-reset-kb)
  (expert-reset-rules)
  (expert-assert-spo 'alice 'likes 'lisp)
  (expert-defrule (?x knows ?y) (?x likes ?y))
  (let ((facts *expert-spo-kb*) (rules *expert-rules*))
    (check (with-output-to-string
             (lambda () (require "../../../nlp/eliza/init.lisp"))) "")
    (check (with-output-to-string
             (lambda () (require "../../../nlp/vader/vader.lisp"))) "")
    ;; Actual committed full WordNet data, no tiny fake indexes or downloads.
    (check (with-output-to-string
             (lambda () (require "../../../nlp/lemma/wordnet-lemma.lisp"))) "")
    (check (eq? facts *expert-spo-kb*) #t)
    (check (eq? rules *expert-rules*) #t))
  (check (lemmatize "dogs") "dog")
  (check (lemmatize "went" 'v) "go")
  (check (vader-sentiment "This is good!") 'positive)
  (check (procedure? make-eliza) #t)
  (check (map (lambda (e) (expert-walk '?y e))
              (expert-eval-query '(alice knows ?y) '())) '(lisp))
  (expert-reset-kb)
  (check (lemmatize "went" 'v) "go")
  (check (vader-sentiment "This is good!") 'positive))

(when (main-module?) (run-tests/report))
