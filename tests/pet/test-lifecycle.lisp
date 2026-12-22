(require 'test)
(require "../../pet/cognition.lisp")

(define-test private-snapshot-files-and-explicit-cancellation
  ;; Reserve a name before opening; the adapter must never truncate/remove it.
  (make-directory "/tmp/pet-cognition-1")
  (call-with-output-file "/tmp/pet-cognition-1/sentinel"
    (lambda (port) (display "caller-owned" port)))
  (let ((before (directory-list "/tmp")))
    (call-with-pet-cognition
      (lambda (c)
        (let ((created (filter (lambda (name) (not (member name before)))
                               (directory-list "/tmp"))))
          (check (length created) 1)
          (check (directory-list (string-append "/tmp/" (car created)))
                 '("current-facts.kb"))
          (check (pet-cognition-observe! c 80 20 "123" "bed") #t)
          (pet-cognition-reconcile! c)
          (check (pet-cognition-goals c) '("feed" "rest"))
          (check (<= (string-length
                       (expert-domain-read-file
                         (string-append "/tmp/" (car created) "/current-facts.kb")))
                     2048) #t)
          (check-error (pet-cognition-observe! c 80 20 "bad\"id" "bed")
                       "invalid pet observation snapshot")
          (check (pet-cognition-goals c) '("feed" "rest"))
          (check (pet-cognition-cancel! c) #t)
          (check (pet-cognition-cancel! c) #f)
          (check-error (pet-cognition-goals c) "pet cognition is not live"))))
    (check (sort (directory-list "/tmp") string<?) (sort before string<?))
    (check-error
      (call-with-pet-cognition
        (lambda (c)
          (pet-cognition-observe! c 80 20 "bowl" "bed")
          (error "injected snapshot owner failure")))
      "injected snapshot owner failure")
    (check (sort (directory-list "/tmp") string<?) (sort before string<?)))
  (check (expert-base-claims) '())
  (check *expert-domain-document* #f)
  (check (expert-domain-read-file "/tmp/pet-cognition-1/sentinel") "caller-owned")
  (delete-file "/tmp/pet-cognition-1/sentinel")
  (delete-file "/tmp/pet-cognition-1"))

(define-test deterministic-tick-receipts-without-calendar-facts
  (call-with-pet-cognition
    (lambda (c)
      (let ((receipt (pet-cognition-step! c 0 80 20 "bowl" "bed")))
        (check (cdr (assq 'tick receipt)) 0)
        (check (cdr (assq 'status receipt)) 'complete)
        (check (cdr (assq 'goals receipt)) '("feed" "rest"))
        (set-cdr! (assq 'tick receipt) 100)
        (let ((again (pet-cognition-step! c 1 80 20 "bowl" "bed")))
          (check (cdr (assq 'tick again)) 1)
          (check (cdr (assq 'changed again)) #f)))
      (check-error (pet-cognition-step! c 1 10 90 "bowl" "bed")
                   "pet tick must strictly advance within 0..2147483647")
      (check (pet-cognition-goals c) '("feed" "rest"))
      (let ((satisfied (pet-cognition-step! c 2 10 90 "bowl" "bed")))
        (check (cdr (assq 'goals satisfied)) '())
        (check (cdr (assq 'changed satisfied)) #t))
      (check (cdr (assq 'history (pet-cognition-statistics c))) 0))))

(when (main-module?) (run-tests/report))
