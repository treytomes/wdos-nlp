(require "kb.lisp")
(define (%expert-forward-probe-helper x y) (+ x y))
(define (expert-probe-shared-read) *expert-probe-state*)
(define (expert-probe-shared-write! x) (set! *expert-probe-state* x))
