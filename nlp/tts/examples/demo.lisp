(require "../init.lisp")
(define (tts-phase1-demo)
  ;; Device-free and finite. These summaries do not certify vowel intelligibility.
  (for-each
    (lambda (symbol)
      (let ((clip (tts-probe-clip symbol 1/5 42)))
        (write (list symbol (audio-clip-sample-rate clip) (audio-clip-sample-count clip)
                     (audio-clip-duration clip))) (newline)))
    '(AA IY UW SIL)))
(when (main-module?) (tts-phase1-demo))
