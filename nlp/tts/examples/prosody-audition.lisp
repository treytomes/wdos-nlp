(require "../prosody/prosody.lisp")
(require "sequence-audition.lisp")
(define (tts-say-prosody text . options)
  "(tts-say-prosody text [prosody [pronunciation-options]])
Explicit prosody audition using one complete buffer and the sequence helper's
local tracked cleanup/deadline. No activation, queued replay or global voice.
Neutral tts-say remains unchanged."
  (when (> (length options) 2) (error "tts-say-prosody: too many options"))
  (if (not (audio-ready?)) (list 'not-ready (audio-state))
      (let ((plan (tts-prosody-plan text (if (null? options) '() (car options))
                                  (if (= (length options) 2) (cadr options) '()))))
        (tts-audition-sequence (tts-ref plan 'events) (tts-ref (tts-ref plan 'settings) 'voice)))))
(when (main-module?) (write (tts-say-prosody "Hello world.")) (newline))
