;;; From the project root: (run-file "nlp/vader/demo.lisp")
(require "vader.lisp")
(define (vader-demo)
  (for-each
    (lambda (text)
      (let ((scores (vader-polarity-scores text)))
        (display text) (newline)
        (write scores) (newline)
        (display (%vader-classify (cdr (assq 'compound scores))))
        (newline) (newline)))
    '("Absolutely perfect! Love it! :-) :-) :-)"
      "The book was good."
      "The book was very GOOD!!!"
      "The book was not good."
      "The service was GREAT, but the food was awful."
      "Make sure you :) or :D today!"
      "Catch utf-8 emoji such as 💘 and 💋 and 😁")))

(when (main-module?) (vader-demo))
