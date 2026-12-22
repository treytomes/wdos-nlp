;;; KB/data before backward import; independent fresh VM from migration suite.
(require 'test)
(require "../../../nlp/expert/knowledge-base.lisp")
(require "../../../nlp/expert/data.lisp")
(expert-assert-spo 'before 'p 'import)
(require "../../../nlp/expert/backward-chaining.lisp")
(require "../../../nlp/expert/names.lisp")

(define-test preexisting-facts-and-rules-survive-later-import
  (check *expert-spo-kb* '((before p import)))
  (check *expert-rules* '())
  (check (length (expert-eval-query '(before p import) '())) 1)
  (check (eq? %expert-kb-fact-source expert-query-facts) #t))

(define-test late-import-hooks-observe-reset-and-reassertion
  (expert-reset-kb)
  (check (hash-table-count %expert-backward-state-memo-table) 0)
  (check (expert-eval-query '(before p import) '()) '())
  (expert-assert-spo 'before 'p 'import)
  (check (length (expert-eval-query '(before p import) '())) 1)
  (expert-reset-rules)
  (check (hash-table-count %expert-backward-state-memo-table) 0))

(define-test multiple-import-orders-cache-one-registration
  (let ((listeners %expert-kb-listeners)
        (rules-listeners %expert-core-rules-listeners)
        (facts *expert-spo-kb*))
    (require "../../../nlp/expert/data.lisp")
    (require "../../../nlp/expert/init.lisp")
    (require "../../../nlp/expert/inference-core.lisp")
    (check (eq? listeners %expert-kb-listeners) #t)
    (check (eq? rules-listeners %expert-core-rules-listeners) #t)
    (check (eq? facts *expert-spo-kb*) #t))
  (check (guard (e (#t 'unloaded)) expert-run-inference) 'unloaded))

(when (main-module?) (run-tests/report))
