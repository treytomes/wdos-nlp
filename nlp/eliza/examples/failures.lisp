;;; Quiet import; explicit finite educational study, never an autonomous chat.
(require "../experiments/failures.lisp")
(require "../profiles/workshop.lisp")
(define (eliza-failures-example)
  (for-each
    (lambda (report) (for-each (lambda (line) (display line) (newline)) (eliza-study-lines report)))
    (list (eliza-coverage-report 'original '("I feel" "I feel sad" "I need rest. I want help." "table"))
          (eliza-repetition-study 'original '("I feel sad" "I feel sad" "I feel calm"))
          (eliza-two-session-study 'original 'workshop "Hello" 6 2048 4096))))
(when (main-module?) (eliza-failures-example))
