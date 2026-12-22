(require "../api.lisp")
;;; Guarded finite workbench, not startup speech or another input loop.
(define (tts-application text . options)
  (let ((prepared (tts-prepare text (if (null? options) '() (car options)))))
    (write (list (tts-ref prepared 'mode) (audio-clip-sample-count (tts-ref prepared 'clip))
                 (audio-clip-duration (tts-ref prepared 'clip)))) (newline)
    (write (tts-play-prepared prepared)) (newline)))
(when (main-module?) (tts-application "Hello world."))
