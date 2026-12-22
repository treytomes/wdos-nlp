;;; A finite, deterministic conversation; loading only defines the example.
;;; Useful before trying interactive input: it uses the SAME library API, not
;;; a special fake response path. One session retains rotation and MY memory.
(require "../core/eliza.lisp")
(define (eliza-example)
  "(eliza-example) -- print five scripted turns using one fresh session; no input or network.
The FAMILY answer wins on the third turn, but MY still queues a topic. The next
unmatched turn recalls it. This illustrates script state, not understanding."
  (let ((session (make-eliza)))
    (for-each
      (lambda (line)
        (display "YOU> ") (display line) (newline)
        (display "ELIZA> ") (display (eliza-reply session line)) (newline))
      '("Hello" "I feel worried" "My mother worries me" "unrelated" "Bye"))))
;; run-file makes this file the active main module; load/require do not.
(when (main-module?) (eliza-example))
