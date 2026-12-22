;;; Pure one-tick physiology; callers/M2 own duration, world legality and completion.
(require "generation.lisp")
(define (%pet-clamp level) (max 0 (min 1000 level)))
(define (pet-physiology-step model next-tick mode completed-eat?)
  "Return a new model after exactly one integer tick. Order: completed eat benefit,
hunger increase, mode energy cost/recovery, starvation/sleep health, age/death.
Never acquires cognition or draws randomness. Mode/completion are controlled inputs,
not an action executor or autonomous survival proof."
  (%pet-model-live model)
  (let* ((s (%pet-model-data model)) (traits (%pet-get s 'traits)))
    (unless (and (%pet-integer-range? next-tick 1 2147483647)
                 (= next-tick (+ 1 (%pet-get s 'tick)))
                 (memq mode '(move eat sleep wait)) (boolean? completed-eat?)
                 (or (not completed-eat?) (eq? mode 'eat)))
      (error "pet: invalid tick/mode/completion"))
    (let* ((after-food (if completed-eat? (max 0 (- (%pet-get s 'hunger) 400))
                                        (%pet-get s 'hunger)))
           (hunger (%pet-clamp (+ after-food (%pet-get traits 'metabolism))))
           (energy (%pet-clamp (+ (%pet-get s 'energy)
             (case mode ((move) -12) ((eat wait) -4)
                        ((sleep) (%pet-get traits 'sleep-recovery))))))
           (health (%pet-clamp (+ (%pet-get s 'health)
             (cond ((= hunger 1000) -10)
               ((and (eq? mode 'sleep) (< hunger (- (%pet-get traits 'hunger-entry) 100))) 2)
               (else 0))))))
      (%pet-model-with model (list (cons 'hunger hunger) (cons 'energy energy)
        (cons 'health health) (cons 'alive (> health 0))
        (cons 'tick next-tick) (cons 'age next-tick))))))
(define (pet-level-hysteresis hunger energy prior-hungry? prior-exhausted? hunger-entry energy-entry)
  "Return diagnostic #(hungry? exhausted?) from exact milli-levels and boolean priors.
Enter inclusively; retain only strictly beyond release thresholds. This helper
never publishes a claim or substitutes for Expert's rule-derived needs."
  (unless (and (%pet-integer-range? hunger 0 1000) (%pet-integer-range? energy 0 1000)
               (boolean? prior-hungry?) (boolean? prior-exhausted?)
               (%pet-integer-range? hunger-entry 550 650)
               (%pet-integer-range? energy-entry 250 350))
    (error "pet: invalid hysteresis inputs"))
  (vector (or (>= hunger hunger-entry) (and prior-hungry? (> hunger (- hunger-entry 100))))
          (or (<= energy energy-entry) (and prior-exhausted? (< energy (+ energy-entry 100))))))
