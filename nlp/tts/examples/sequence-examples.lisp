(require "../init.lisp")
(define (tts-sequence-example name)
  "(tts-sequence-example name)
Copied explicitly authored phoneme/timing examples: hello, hello-world, cat, sip, ship, diphthongs. Not spelling-to-phoneme conversion or dictionary lookup; stress is lexical data and pitches are authored."
  (%tts-copy
    (case name
      ((hello) '((HH 0.07 130) ("AH0" 0.11 125) (L 0.08 120) ("OW1" 0.22 110)))
      ((hello-world) '((HH 0.07 130) ("AH0" 0.11 125) (L 0.08 120) ("OW1" 0.22 115)
                       (SIL 0.08 115) (W 0.09 125) ("ER1" 0.20 120) (L 0.07 115) (D 0.10 105)))
      ((cat) '((K 0.08) ("AE1" 0.18) (T 0.08)))
      ((sip) '((S 0.09) ("IH1" 0.15) (P 0.08)))
      ((ship) '((SH 0.09) ("IH1" 0.15) (P 0.08)))
      ((diphthongs) '((AY 0.25) (SIL 0.06) (AW 0.25) (SIL 0.06) (OY 0.25)))
      (else (error "tts-sequence-example: unknown example")))))
(define (tts-sequence-demo)
  (for-each
    (lambda (name)
      (let ((clip (tts-sequence-clip (tts-sequence-example name) 42)))
        (write (list name (audio-clip-sample-rate clip) (audio-clip-sample-count clip)
                     (audio-clip-duration clip))) (newline)))
    '(hello cat sip ship)))
(when (main-module?) (tts-sequence-demo))
