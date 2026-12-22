(require 'test)
(require "../../../nlp/expert/domain/forward.lisp")

(define (%expert-test-forward-family-values subject predicate)
  "(%expert-test-forward-family-values subject predicate) Actual retained fact objects, sorted as strings."
  (sort (delete-duplicates
          (map caddr (filter (lambda (t) (and (equal? (car t) subject) (eq? (cadr t) predicate)))
                            (expert-all-spo-facts)))) string<?))
(define (%expert-test-forward-family-subjects predicate object)
  "(%expert-test-forward-family-subjects predicate object) Actual retained fact subjects, not fresh rule proofs."
  (sort (delete-duplicates
          (map car (filter (lambda (t) (and (eq? (cadr t) predicate) (equal? (caddr t) object)))
                           (expert-all-spo-facts)))) string<?))
(define-test frozen-family-explicit-forward-and-backward-witnesses
  (expert-domain-load! "/home/nlp/expert/domains/family")
  (check (length *expert-spo-kb*) 54)
  (check (length *expert-rules*) 18)
  (check *expert-working-memory* '())
  (expert-domain-run-inference! "2026-12-16")
  ;; Hand-derived Phase 1 frozen answers, checked against WM rather than calling
  ;; backward queries to stand in for forward inference.
  (check (%expert-test-forward-family-values "bill" 'is-sibling-of) '("george" "henry"))
  (check (%expert-test-forward-family-values "anna" 'is-sibling-of) '("mark"))
  (check (%expert-test-forward-family-values "oliver" 'is-sibling-of) '("clara" "jack" "nina"))
  (check (%expert-test-forward-family-values "tim" 'is-sibling-of) '())
  (check (%expert-test-forward-family-subjects 'is-uncle-of "tim") '("george" "henry"))
  (check (%expert-test-forward-family-subjects 'is-aunt-of "tim") '())
  (check (%expert-test-forward-family-subjects 'is-grandpa-of "tim") '("walter"))
  (check (%expert-test-forward-family-subjects 'is-grandma-of "tim") '("doris"))
  (check (%expert-test-forward-family-values "tim" 'is-only-child-of) '("bill" "susan"))
  (check (%expert-test-forward-family-values "anna" 'is-only-child-of) '())
  (check (%expert-test-forward-family-values "doris" 'married-to) '("walter"))
  (check (%expert-test-forward-family-subjects 'belongs-to-age-group "child") '("clara" "jack" "mark" "nina" "oliver"))
  (check (%expert-test-forward-family-subjects 'belongs-to-age-group "adult")
         '("anna" "bill" "diane" "doris" "george" "henry" "rachel" "susan" "tim" "walter"))
  (check (%expert-test-forward-family-values "oliver" 'shares-age-group-with) '("clara" "jack" "mark" "nina"))
  (for-each
    (lambda (person)
      (check (expert-working-memory-contains? (car person) 'has-age (cadr person)) #t))
    '(("walter" 78) ("doris" 76) ("bill" 54) ("george" 51) ("henry" 47) ("susan" 52)
      ("diane" 49) ("rachel" 45) ("tim" 24) ("anna" 21) ("mark" 18) ("clara" 15) ("jack" 13) ("nina" 10) ("oliver" 7)))
  (check (pair? (expert-justifications-for-fact '("tim" is-only-child-of "bill"))) #t)
  (check (pair? (expert-justifications-for-fact '("oliver" shares-age-group-with "clara"))) #t)
  (check (length *expert-spo-kb*) 54)
  (let ((memory *expert-working-memory*) (records %expert-forward-state-activation-records))
    (expert-domain-run-inference! "2026-12-16")
    (check (eq? memory *expert-working-memory*) #t)
    (check (%expert-forward-internal-state-equal? records %expert-forward-state-activation-records) #t)))

(when (main-module?) (run-tests/report))
