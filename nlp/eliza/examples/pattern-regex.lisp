;;; Original, explicit Pattern Lab extension. Quiet load; no install or input loop.
(require "../integrations/regex.lisp")
(require "../profiles/patterns.lisp")

(define eliza-pattern-regex-categories
  '((category code (priority 90)
      (pattern (regex "code (?<letters>[a-z]+)(?<digits>[0-9]+)?"))
      (templates ("Letters: " (capture letters) "; optional digits: " (capture digits) ".")))
    (category greedy (priority 80)
      (pattern (regex "greedy (?<left>.+) (?<right>.+)"))
      (templates ("Greedy left: " (capture left) "; right: " (capture right) ".")))
    (category lazy (priority 80)
      (pattern (regex "lazy (?<left>.+?) (?<right>.+)"))
      (templates ("Lazy left: " (capture left) "; right: " (capture right) ".")))))

(define (demo-eliza-pattern-regex)
  "(demo-eliza-pattern-regex) -- finite character-class,optional-capture and greedy/lazy lesson.
Uses a fresh uninstalled teaching context; does not change the registered Pattern Lab."
  (let ((context (make-eliza-regex 'patterns eliza-pattern-regex-categories)))
    (dynamic-wind (lambda () #f)
      (lambda ()
        (for-each (lambda (input)
                    (display input) (display " -> ")
                    (display (eliza-regex-reply context input)) (newline))
          '("code ab12" "code ab" "greedy red green blue" "lazy red green blue")))
      (lambda () (eliza-regex-release! context)))))
(when (main-module?) (demo-eliza-pattern-regex))
