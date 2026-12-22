(require "prosody/prosody.lisp")
(define %tts-api-voice-state audio-voice-state)
(define (tts-prepare text . options)
  "(tts-prepare text [options])
Prepare copied diagnostic data plus immutable PCM without audio acquisition.
Options: pronunciation alist, voice alist, seed exact0..2147483646, prosody#f
(neutral default) or a prosody alist (including empty to enable defaults).
Explicit disk pronunciation may read VFS; no downloads, activation or writes."
  (when (> (length options) 1) (error "tts-prepare: too many options"))
  (let ((given (if (null? options) '() (car options))) (seen '())
        (pronunciation '()) (voice '()) (seed 42) (prosody #f))
    (unless (and (list? given) (<= (length given) 4)) (error "tts-prepare: options must be a bounded alist"))
    (for-each
      (lambda (entry)
        (unless (and (pair? entry) (memq (car entry) '(pronunciation voice seed prosody))
                     (not (memq (car entry) seen))) (error "tts-prepare: unknown/duplicate option"))
        (set! seen (cons (car entry) seen))
        (case (car entry) ((pronunciation) (set! pronunciation (cdr entry)))
                         ((voice) (set! voice (cdr entry))) ((seed) (set! seed (cdr entry)))
                         ((prosody) (set! prosody (cdr entry))))) given)
    (set! voice (tts-voice voice)) (tts-source-state seed)
    (unless (or (eq? prosody #f) (list? prosody)) (error "tts-prepare: prosody must be#f or an alist"))
    (let* ((settings (and prosody (tts-prosody-options prosody)))
           (voice (if (and settings (not (memq 'voice seen))) (tts-ref settings 'voice) voice))
           (settings (and settings (map (lambda (entry) (if (eq? (car entry) 'voice) (cons 'voice voice) entry)) settings)))
           (trace (if settings (tts-prosody-plan text settings pronunciation) (tts-pronounce text pronunciation)))
           (clip (tts-sequence-clip (tts-ref trace 'events) seed voice)))
      (list (cons 'version 1) (cons 'mode (if settings 'prosody 'neutral))
            (cons 'trace trace) (cons 'voice voice) (cons 'seed seed) (cons 'clip clip)))))
(define (tts-play-prepared prepared . gains)
  "(tts-play-prepared prepared [gain])
Explicit one-buffer playback with one local tracked voice, cleanup and observed
duration+3s deadline. Gain0..1, default0.15. No activation, queue, input reader,
global token or unrelated voice stop. Returns ordinary state data, not a token."
  (%tts-alist "tts-play-prepared" prepared '(version mode trace voice seed clip))
  (unless (and (eqv? (tts-ref prepared 'version) 1) (memq (tts-ref prepared 'mode) '(neutral prosody))
               (audio-clip? (tts-ref prepared 'clip))) (error "tts-play-prepared: invalid prepared data"))
  (when (> (length gains) 1) (error "tts-play-prepared: too many gains"))
  (let ((gain (if (null? gains) 0.15 (car gains))) (clip (tts-ref prepared 'clip)) (voice #f))
    (unless (%tts-real-between? gain 0 1) (error "tts-play-prepared: gain must be finite0..1"))
    (if (not (audio-ready?)) (list 'not-ready (audio-state))
        (dynamic-wind
          (lambda () #f)
          (lambda ()
            (set! voice (audio-play-voice! clip gain))
            (let ((started (get-internal-real-time)) (deadline (+ 3000 (* 1000 (audio-clip-duration clip)))))
              (let poll ()
                (let ((state (audio-voice-state voice)))
                  (cond ((not (eq? state 'playing)) (list 'observed state))
                        ((>= (- (get-internal-real-time) started) deadline)
                         (audio-stop! voice) (list 'deadline (audio-voice-state voice)))
                        (else (wait-frame) (poll)))))))
          (lambda ()
            ;; Stop the accepted canonical token directly: a failing user state
            ;; getter must not prevent cleanup. Stale/refused stop remains visible;
            ;; only an independently confirmed stale token is already disposed.
            (when voice
              (guard (e (#t (unless (eq? (%tts-api-voice-state voice) 'stale) (raise e))))
                (audio-stop! voice))))))))
(define (tts-speak text . options)
  "(tts-speak text [options [gain]])
Explicit prepare/play convenience API. Neutral default; prosody is opt-in.
Prepared diagnostics/PCM can instead be reused via tts-play-prepared."
  (when (> (length options) 2) (error "tts-speak: too many options"))
  (let ((prepared (tts-prepare text (if (null? options) '() (car options)))))
    (tts-play-prepared prepared (if (= (length options) 2) (cadr options) 0.15))))
