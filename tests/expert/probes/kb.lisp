;; Phase 1 compatibility witness only; not a knowledge-base implementation.
(define %expert-probe-imports (+ %expert-probe-imports 1))
(define *expert-probe-state* 0)
(define %expert-probe-hooks '())
(define (%expert-kb-probe-helper x) (+ x *expert-probe-state*))
(define (expert-probe-set! x)
  (set! *expert-probe-state* x)
  (for-each (lambda (hook) (hook x)) %expert-probe-hooks))
(define (expert-probe-register! hook)
  (set! %expert-probe-hooks (append %expert-probe-hooks (list hook))))
(define-syntax expert-probe-rule
  (syntax-rules ()
    ((_ x) (%expert-kb-probe-helper x))))
