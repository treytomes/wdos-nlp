;;; Explicit offline integration. Ordinary eliza.lisp never requires this file.
;;; VADER's data/provenance remain in ../vader, unchanged.
(library eliza-sentiment
  (export eliza-enable-sentiment! eliza-disable-sentiment!
          eliza-enable-sentiment-trace!
          eliza-sentiment-stats eliza-sentiment-summary))
(require "../core/eliza.lisp")
(require "../../vader/vader.lisp")

(define (%eliza-vader-provenance)
  ;; Compact provenance for BOTH collection modes, independent of detail limits.
  ;; The scorer computes all tokens even when diagnostic events are truncated.
  (list (cons 'scorer "wdos-vader/1")
        (cons 'revision "44fc044cd877310ee8278a0eadf34bcd50d41d06")
        (cons 'lexicon-sha256 "ec636f884f36b5de6a4d681b2f61c08c2ec90eeb440472033f3307d0d6fa8bc9")
        (cons 'emoji-sha256 "25b217601fb59d4ed8f89360b719ddb4f352a40df0743f1cfb6f8150d02eb83a")))
(define (%eliza-score-stage text old)
  "(%eliza-score-stage text old) -- stage one original-text score without changing session state."
  (%eliza-score-accumulate (vader-polarity-scores text) old #f))

(define (%eliza-score-stage/trace text old)
  "Stage scores and owned analysis in the same pass, before conversation effects."
  (let ((analysis (vader-polarity-scores/trace text)))
    (%eliza-score-accumulate (cdr (assq 'scores analysis)) old analysis)))

(define (%eliza-score-accumulate scores old analysis)
  (let ((compound (cdr (assq 'compound scores))))
    (vector (+ 1 (vector-ref old 0))
            ;; VADER compounds are rounded to four decimal places. Accumulate
            ;; exact decimal units, avoiding drift and unstable half-way display.
            (+ (/ (inexact->exact (round (* compound 10000))) 10000) (vector-ref old 1))
            (+ (vector-ref old 2) (if (>= compound 0.05) 1 0))
            (+ (vector-ref old 3) (if (and (> compound -0.05) (< compound 0.05)) 1 0))
            (+ (vector-ref old 4) (if (<= compound -0.05) 1 0))
            scores analysis (%eliza-vader-provenance))))

(define (eliza-enable-sentiment-trace! session)
  "(eliza-enable-sentiment-trace! session) -- opt into bounded future scoring evidence.
Preserve accumulated statistics. Disable/re-enable plain tracking stops future
detail; no retroactive scoring. Chat copies evidence only after accepted turns."
  (eliza-enable-sentiment! session)
  (%eliza-set-scorer! session %eliza-score-stage/trace)
  (if #f #f))

(define (eliza-enable-sentiment! session)
  "(eliza-enable-sentiment! session) -- enable original-input tracking; preserve accumulated statistics.
Requires this optional library explicitly. Repeated enabling does not reset."
  (%eliza-session-check session)
  (unless (%eliza-stats session)
    (%eliza-set-stats! session (%eliza-empty-stats)))
  (when (> (vector-length (%eliza-stats session)) 6)
    (vector-set! (%eliza-stats session) 6 #f))
  (%eliza-set-scorer! session %eliza-score-stage)
  (if #f #f))

(define (eliza-disable-sentiment! session)
  "(eliza-disable-sentiment! session) -- stop scoring future turns, retaining statistics for queries.
Disabled turns are not scored retroactively on re-enable. No reply policy changes."
  (%eliza-session-check session)
  (%eliza-set-scorer! session #f)
  (when (and (%eliza-stats session) (> (vector-length (%eliza-stats session)) 6))
    (vector-set! (%eliza-stats session) 6 #f))
  (if #f #f))

(define (eliza-sentiment-stats session)
  "(eliza-sentiment-stats session) -- return a fresh symbol-keyed alist of optional statistics.
Keys: enabled?, turns, compound-sum, mean-compound, positive, neutral, negative,
latest. Mean/latest are #f before any analyzed turn, not measured neutrality.
Latest is a copied neg/neu/pos/compound alist. This query returns no transcript or
handles. Optional traced scoring retains one bounded staged analysis privately."
  (%eliza-session-check session)
  (let* ((stats (or (%eliza-stats session) (%eliza-empty-stats)))
         (count (vector-ref stats 0))
         (latest (vector-ref stats 5)))
    (list (cons 'enabled? (if (%eliza-scorer session) #t #f))
          (cons 'turns count)
          (cons 'compound-sum (vector-ref stats 1))
          (cons 'mean-compound (if (= count 0) #f (/ (vector-ref stats 1) count)))
          (cons 'positive (vector-ref stats 2))
          (cons 'neutral (vector-ref stats 3))
          (cons 'negative (vector-ref stats 4))
          (cons 'latest (and latest (map (lambda (entry) (cons (car entry) (cdr entry))) latest))))))

(define (%eliza-signed-four value)
  "(%eliza-signed-four value) -- deterministic signed four-place display; round halves away from zero."
  (if (not value) "n/a"
      (let* ((n (inexact->exact (floor (+ (* (abs value) 10000) 1/2))))
             (digits (number->string (modulo n 10000))))
        (string-append (if (and (< value 0) (> n 0)) "-" "+")
                       (number->string (quotient n 10000)) "."
                       (make-string (- 4 (string-length digits)) #\0) digits))))

(define (eliza-sentiment-summary session)
  "(eliza-sentiment-summary session) -- return a plain summary string, safe on non-graphics CLI hosts."
  (let ((stats (eliza-sentiment-stats session)))
    (string-append "Mean compound: " (%eliza-signed-four (cdr (assq 'mean-compound stats)))
                   " | Turns: " (number->string (cdr (assq 'turns stats))))))
