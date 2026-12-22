;;; Not run in Phase 2; Phase 4's isolated test-deferred-explanation runs this.
;;; Original backward suite test, three checks, no replacement stub.
(define-test run-and-display-query-multi-var
  ;; Proves the gap: current implementation dedups by a single var and prints
  ;; only one binding, so a two-variable query loses answers and detail.
  (%expert-test-reset-all)
  (expert-assert-spo 'parent1 'has-child 'child1)
  (expert-assert-spo 'parent1 'has-child 'child2)
  (let ((out (with-output-to-string
               (lambda () (expert-run-and-display-query '(?p has-child ?c))))))
    (check-true (string-search out "child1"))
    (check-true (string-search out "child2"))
    (check-true (string-search out "?c"))))
