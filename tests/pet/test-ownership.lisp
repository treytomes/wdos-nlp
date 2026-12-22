(require 'test)
(require "../../pet/cognition.lisp")

(define-test owned-cognition-observation-and-cleanup
  (check (with-output-to-string
           (lambda () (require "../../pet/cognition.lisp"))) "")
  (call-with-pet-cognition
    (lambda (c)
      (check-error (pet-cognition-open) "session requires an unowned empty KB")
      (check (pet-cognition-observe! c 80 20 "bowl" "bed") #t)
      (check (pet-cognition-observe! c 80 20 "bowl" "bed") #f)
      (check-error (pet-cognition-goals c) "pet cognition requires reconciliation")
      (pet-cognition-reconcile! c)
      (check (pet-cognition-goals c) '("feed" "rest"))
      (check (pair? (pet-cognition-reasons c 'hungry "true")) #t)
      (check (cdr (assq 'history (pet-cognition-statistics c))) 0)
      (check-error (pet-cognition-observe! c 101 20 "bowl" "bed")
                   "invalid pet observation snapshot")
      (check (pet-cognition-goals c) '("feed" "rest"))
      (pet-cognition-observe! c 10 90 "bowl" "bed")
      (pet-cognition-reconcile! c)
      (check (pet-cognition-goals c) '())))
  (check (expert-base-claims) '())
  (check *expert-rules* '())
  (check *expert-domain-document* #f)
  (check-error
    (call-with-pet-cognition (lambda (c) (error "injected pet failure")))
    "injected pet failure")
  (check (expert-base-claims) '())
  (check *expert-domain-document* #f)
  (let ((c (pet-cognition-open)))
    (pet-cognition-close! c)
    (check-error (pet-cognition-reconcile! c) "pet cognition is not live"))
  ;; Admission refusal never erases caller facts. The fixture owns its cleanup.
  (expert-assert-spo "caller" 'owns "state")
  (check-error (pet-cognition-open) "session requires an unowned empty KB")
  (check (map car (expert-base-claims)) '(("caller" owns "state")))
  (expert-retract-fact "caller" 'owns "state"))

(define-test snapshots-retain-one-lease-without-undo
  (call-with-pet-cognition
    (lambda (c)
      (do ((n 0 (+ n 1))) ((= n 5))
        (pet-cognition-observe! c (+ 70 n) 20 "bowl" "bed")
        (pet-cognition-reconcile! c))
      (check (pet-cognition-goals c) '("feed" "rest"))
      (let ((stats (pet-cognition-statistics c)))
        (check (cdr (assq 'epochs stats)) 1)
        (check (cdr (assq 'history stats)) 0)))))

(define-test foreign-mutation-refuses-destructive-cleanup
  ;; Deliberately corrupted ownership ends in a disposable VM, never a forced
  ;; reset or a claim that arbitrary-effect rollback has been implemented.
  (let ((c (pet-cognition-open)))
    (expert-assert-spo "caller" 'owns "foreign")
    (check-error (pet-cognition-close! c) "KB changed outside session")
    (check (any (lambda (claim) (equal? (car claim) '("caller" owns "foreign")))
                (expert-base-claims)) #t)
    (check-error (pet-cognition-reconcile! c) "KB changed outside session")
    (check-error (pet-cognition-goals c) "KB changed outside session")
    (check-error (pet-cognition-open) "session requires an unowned empty KB")))

(when (main-module?) (run-tests/report))
