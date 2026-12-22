;;; Pure versioned generation. No file discovery, clocks or hidden random stream.
(require "model.lisp")
(require 'random)
(define (pet-generate seed)
  "Generate a fresh Pet format1 model from exact seed0..2147483646.
Canonical endpoints alias. Five inclusive traits draw in frozen order; runtime
PRNG starts one transition after normalized seed, independent of generation draws."
  (let* ((canonical (prng-seed seed)) (state canonical) (traits '()))
    (for-each (lambda (range)
      (let ((draw (prng-integer state (+ 1 (- (caddr range) (cadr range))))))
        (set! state (vector-ref draw 1))
        (set! traits (append traits
          (list (cons (car range) (+ (cadr range) (vector-ref draw 0))))))))
      %pet-trait-ranges)
    (%pet-model-new
      (list (cons 'format-version 1) (cons 'template-version 1)
        (cons 'supplied-seed seed) (cons 'canonical-seed canonical)
        (cons 'identity (string-append "pet-v1-" (number->string canonical)))
        (cons 'traits traits) (cons 'configuration (%pet-copy %pet-configuration))
        (cons 'hunger 200) (cons 'energy 800) (cons 'health 1000) (cons 'alive #t)
        (cons 'tick 0) (cons 'age 0) (cons 'generation-state state)
        (cons 'runtime-state (prng-next canonical))))))
(define (pet-exploration-choice model)
  "Return #(explore-or-wait copied-next-model), never a legal world action.
One uniform0..99 preference draw advances only runtime state. Input is unchanged."
  (%pet-model-live model)
  (let* ((s (%pet-model-data model))
         (draw (prng-integer (%pet-get s 'runtime-state) 100))
         (choice (if (< (vector-ref draw 0) (%pet-get (%pet-get s 'traits) 'exploration))
                     'explore 'wait)))
    (vector choice (%pet-model-with model (list (cons 'runtime-state (vector-ref draw 1)))))))
