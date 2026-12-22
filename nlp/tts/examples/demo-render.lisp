(require "../init.lisp")
(define (tts-render-demo)
  (for-each
    (lambda (symbol)
      (let ((clip (tts-render-clip symbol 1/100 42)))
        (write (list symbol (audio-clip-sample-rate clip)
                     (audio-clip-sample-count clip) (audio-clip-duration clip))) (newline)))
    (append (tts-phoneme-symbols) '(SIL))))
(when (main-module?) (tts-render-demo))
