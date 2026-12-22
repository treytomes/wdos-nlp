;;; Explicit optional scoring adapter. No activation or scoring on import.
(library eliza-memory-study-sentiment
  (export eliza-memory-study-enable-sentiment! eliza-memory-study-disable-sentiment!
          eliza-memory-study-sentiment-stats))
(require "../experiments/memory-study.lisp")
(require "sentiment.lisp")
(define (eliza-memory-study-enable-sentiment! study)
  (%eliza-study-check study) (eliza-enable-sentiment! (%eliza-study-session study)))
(define (eliza-memory-study-disable-sentiment! study)
  (%eliza-study-check study) (eliza-disable-sentiment! (%eliza-study-session study)))
(define (eliza-memory-study-sentiment-stats study)
  (%eliza-study-check study) (eliza-sentiment-stats (%eliza-study-session study)))
