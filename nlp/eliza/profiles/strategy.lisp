;;; Original finite task conversation, not a PARRY script or clinical model.
(require "../core/profile.lisp")
(define eliza-strategy-profile
  (eliza-register-profile!
    '((api . 1) (id . strategy) (version . 1)
      (description . "Original finite task-strategy experiment")
      (provenance . "Independently authored wdos experiment; no historical code or replies.")
      (rules . #(
        #(strategy 1 (*) () (("Describe a small task.") ("What task would you like to discuss?")) #f)))
      (groups . ()) (fallbacks . (("I do not have an authored answer for that.")))
      (contractions . ()) (reflections . ()) (memory-policy . none)
      (greeting . "Strategy workshop: a finite rule-based toy, not a therapist.\nTry: What is ELIZA? / I want to organize notes / next / cancel.")
      (farewell . "Strategy workshop closed.")
      (quit-commands . ("bye" "quit" "exit")) (requires . (wildcard rotation))
      (blank-response . "Describe a small task."))))
