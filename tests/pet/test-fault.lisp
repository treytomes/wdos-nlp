(require 'test)
(require "../../pet/cognition.lisp")

(define-test inference-fault-is-not-no-goal
  ;; A real registered engine extension, not a replacement inference algorithm.
  (expert-register-goal-validator! 'pet-test-fault (lambda (goal bound) '()))
  (expert-register-backward-goal! 'pet-test-fault
    (lambda (goal env depth visited time) (error "injected inference failure")))
  (call-with-pet-cognition
    (lambda (c)
      (expert-session-rule-data! (%pet-cognition-session c)
        '(("pet" failing "true") ((domain-not (pet-test-fault 1 2))) 1/2 0))
      (pet-cognition-observe! c 80 20 "bowl" "bed")
      (check-error (pet-cognition-reconcile! c) "injected inference failure")
      (check-error (pet-cognition-reconcile! c)
                   "pet cognition inference fault; fresh VM required")
      (check-error (pet-cognition-goals c)
                   "pet cognition inference fault; fresh VM required")
      ;; Owned cleanup is permitted; foreign-state cleanup remains refused.
      (check (pet-cognition-cancel! c) #t)))
  (check (expert-base-claims) '())
  (check *expert-domain-document* #f)
  (check (directory-list "/tmp") '()))

(when (main-module?) (run-tests/report))
