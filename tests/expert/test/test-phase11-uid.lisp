;;; Independent pinned UID vectors; no core mutation or services discovery.
(require 'test)
(require "../../../nlp/expert/services/uid.lisp")

(define-test pinned-entity-identity
  (check (expert-service-uid "place" '("Fort Worth" "Texas" "United States"))
    "place-f1d6b283a52a28dc")
  (check (expert-service-uid "place" '("  FORT   WORTH " "texas" "United States  "))
    "place-f1d6b283a52a28dc")
  (check (expert-service-uid "city" '("Fort Worth" "Texas" "United States"))
    "city-f1d6b283a52a28dc")
  (check (expert-service-uid "place" (list (make-hash-table) "Fort Worth" '() "Texas" #f "United States"))
    "place-f1d6b283a52a28dc")
  (check (expert-service-uid "place" '()) "")
  (check (expert-service-uid "place" '("  ")) "")
  (check (expert-service-uid "" '("Fort Worth")) "")
  (check (expert-service-identity '("Fort Worth" "Texas" "United States")) "fort worth|texas|united states"))

(define-test numeric-reference-stringification
  (check (expert-service-uid "place" '(42)) "place-c2df23cacf143ccd")
  (check (expert-service-uid "place" '(3.141592653589793)) "place-0783507ee4dc0a85")
  (check (expert-service-uid "place" '(0.0000001)) "place-4741cc7048f46a81")
  (check (expert-service-uid "place" '(-0.0000001)) "place-f4c22acda6364af2")
  (check (expert-service-uid "place" '(0.000001)) "place-89ada3bd2db8e562")
  (check (expert-service-uid "place" '(-1.2345678)) "place-b273e2ded3382d13")
  (check (expert-service-identity '(3.141592653589793)) "3.141593")
  (check (expert-service-identity '(0.0000001)) "1e-07"))

(define-test subnormal-and-small-finite-inputs
  (check (expert-service-uid "place" '(1e-300)) "place-f53d47ca6c7a88ed")
  (check (expert-service-uid "place" '(-1e-300)) "place-fd4c6d492eb79638")
  (check (expert-service-uid "place" '(5e-324)) "place-2b6ea080d00438cf")
  (check (expert-service-uid "place" '(-5e-324)) "place-1384ddabf16cc90a"))

(define-test unsigned-utf8-and-normalization-limits
  ;; The fixed source loader is byte-oriented: construct actual scalars, not
  ;; UTF-8 file bytes misread as Latin-1. Expected hashes remain reference data.
  (check (expert-service-uid "place" (list (string (integer->char 233)))) "place-43e154d0cd6732e3")
  (check (expert-service-uid "place" (list (string (integer->char 201)))) "place-43e154d0cd6732e3")
  (check (expert-service-uid "place" (list (string (integer->char 26481) (integer->char 20140))))
    "place-4e317a06d5ba586d")
  (check (expert-service-uid "place" (list (string-append "Fort" (string #\tab) "Worth")))
    "place-8db7a740020b1a7f")
  (check (expert-service-uid "Place Type" '("x")) "place-type-27b4be8873539609")
  ;; Delimiter ambiguity is a preserved reference limitation, not uniqueness.
  (check (expert-service-uid "place" '("a|b" "c")) "place-9a08c2c02096eea9")
  (check (expert-service-uid "place" '("a" "b|c")) "place-9a08c2c02096eea9")
  (check (expert-service-identity '("Fort" "Worth")) "fort|worth"))

(define-test recognition-and-bounded-refusal
  (check-true (expert-service-generated-uid? "place-f1d6b283a52a28dc"))
  (check-true (expert-service-generated-uid? "place-type-27b4be8873539609"))
  (check-false (expert-service-generated-uid? "paris"))
  (check-false (expert-service-generated-uid? "-f1d6b283a52a28dc"))
  (check-false (expert-service-generated-uid? "place-f1d6b283a52a28dz"))
  (check-false (expert-service-generated-uid? 42))
  (check-false (expert-service-generated-uid? #f))
  (check-error (expert-service-uid 42 '("x")) "kind")
  (check-error (expert-service-identity 42) "parts")
  (check-error (expert-service-identity (map (lambda (n) "x") (iota 65))) "parts")
  (check-error (expert-service-uid "place" (list (make-string 4097 #\x))) "scalar limit")
  (check-error (expert-service-uid (make-string 65 #\x) '("x")) "kind"))

(when (main-module?) (run-tests))
