;;; Finite original strategy studies, not historical PARRY transcripts.
(library eliza-personality-study
  (export eliza-personality-two-session-study eliza-personality-sequence-study))
(require "failures.lisp")
(require "../integrations/personality.lisp")

(define (%eliza-personality-study-session traits)
  (let ((s (%eliza-study-session (%eliza-profile-resolve 'strategy))))
    (eliza-personality-enable! s)
    (eliza-personality-set! s traits)
    s))

(define (eliza-personality-two-session-study left right start turns input-limit output-limit)
  "Two fresh unscored strategy/1 owners with explicit numeric traits.
Uses the Phase16 driver:1..16 exchanges,<=4096 input/8192 retained output scalars.
Generated replies are inert next input. Recurrence is an observed exchange,
not a proof of a state cycle. No live owner, historical text, network or VADER."
  (let ((a (%eliza-personality-traits left)) (b (%eliza-personality-traits right)))
    (%eliza-study-limit turns 16 "turn limit")
    (%eliza-study-limit input-limit 4096 "input limit")
    (%eliza-study-limit output-limit 8192 "output limit")
    (let* ((sa (%eliza-personality-study-session a))
           (sb (%eliza-personality-study-session b))
           (report (%eliza-two-session-study sa sb start turns input-limit output-limit)))
      (append report (list (cons 'policy 'personality/1)
        (cons 'traits (list a b))
        (cons 'final-settings (list (eliza-personality-settings sa)
                                   (eliza-personality-settings sb))))))))

(define (eliza-personality-sequence-study traits inputs)
  "1..16 independently authored inputs in one fresh unscored strategy/1 session.
Each<=256 scalars/32 words/4 clauses; total full replies<=8192 scalars.
Retains actual decisions and exact repeated-output witnesses, without rejecting
repetition or changing live policy. Validates all inputs before any turn."
  (let* ((settings (%eliza-personality-traits traits))
         (profile (%eliza-profile-resolve 'strategy)) (rows '()) (total 0))
    (%eliza-script-list "personality sequence" inputs 16)
    (when (null? inputs) (error "ELIZA personality study: needs1..16 inputs"))
    (for-each (lambda (text) (%eliza-study-input text profile)) inputs)
    (let ((s (%eliza-personality-study-session settings)))
      (for-each (lambda (text)
        (let* ((result (%eliza-study-pass s text))
               (reply (%eliza-study-field result 'reply))
               (previous (find (lambda (row)
                 (string=? reply (%eliza-study-field row 'reply))) rows))
               (row (list (cons 'turn (+ 1 (length rows)))
                 (cons 'input (string-copy text)) (cons 'reply reply)
                 (cons 'decision (eliza-personality-decision s))
                 (cons 'trace (%eliza-study-field result 'trace))
                 (cons 'repeated-output-turn (and previous (%eliza-study-field previous 'turn))))))
          (set! total (+ total (string-length reply)))
          (when (> total 8192) (error "ELIZA personality study: output budget"))
          (set! rows (cons row rows)))) inputs)
      (list (cons 'version 1) (cons 'kind 'personality-sequence)
            (cons 'traits settings) (cons 'turns (reverse rows))
            (cons 'full-output-scalars total)
            (cons 'final-settings (eliza-personality-settings s))))))
