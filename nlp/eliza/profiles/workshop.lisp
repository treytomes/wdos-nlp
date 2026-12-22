;;; Original, non-DOCTOR profile: a small planning/learning toy, not an advisor.
;;; Quiet/cached require registers data only; no input, files, network or VADER.
;;; AIML-inspired category/pattern/template organization; native Lisp,not AIML.
;;; Inline categories lower once to the unchanged native word rules.
(library eliza-workshop
  (export eliza-workshop-profile eliza-workshop-category-source))
(require "../core/categories.lisp")
(define eliza-workshop-category-source
  '((api . 1)
    (id . workshop)
    (version . 2)
    (description . "Rule-based workshop: choose a small next step")
    (provenance . "Original wdos learning example; no historical script text.")
    (rules . (
        ;; Existing choices are templates,not a new input loop or dialog engine.
        (category options
          (priority 100)
          (pattern (words "options"))
          (templates
            (choice "Choose a Workshop tool"
              (("Describe a goal" "goal")
               ("Try a small experiment" "experiment")
               ("Make a step smaller" "smaller"))
              "Workshop tools: choose a prompt or Cancel to keep talking. Your goals remain your own; this is not advice.")))
        (category goal-tool
          (priority 100)
          (pattern (words "goal"))
          (templates
            ("Name a goal in your own words, for example: I want to organize my notes.")))
        (category experiment-tool
          (priority 100)
          (pattern (words "experiment"))
          (templates
            ("Pick one small reversible experiment. What could you observe, and what would make you stop? You choose the plan.")))
        (category smaller-tool
          (priority 100)
          (pattern (words "smaller"))
          (templates
            ("Describe a step you could make smaller. What is one version you could try without committing to the whole project?")))
        (category greeting
          (priority 90)
          (pattern (words (* word) (group greeting) (* word)))
          (templates
            ("Choose a project you would like to move forward.")
            ("What small goal is on your mind?")))
        ;; Required captures name reported goals/obstacles,not inferred intent.
        (category goal
          (priority 60)
          (pattern (words (* word) "i" "want" (capture goal (+ word))))
          (templates
            ("What is one small step towards " (reflect goal) "?")
            ("What would help you begin " (reflect goal) "?")))
        (category stuck
          (priority 50)
          (pattern (words (* word) "i" "cannot" (capture obstacle (+ word))))
          (templates
            ("Could you try a smaller version of " (reflect obstacle) "?")
            ("What part of " (reflect obstacle) " could you test first?")))))
    (groups . ((greeting "hello" "hi")))
    (fallbacks . (("Name one small step you could try.") ("What could you learn from a short experiment?")))
    (contractions . (("can't" "cannot") ("i'm" "i" "am")))
    (reflections . (("i" . "you") ("me" . "you") ("my" . "your")))
    (memory-policy . none)
    (greeting . "ELIZA / workshop - rule-based planning toy, not advice.\nDescribe a goal; say done to return.")
    (farewell . "Good luck with your next small step.")
    (quit-commands . ("done" "bye" "quit" "exit"))
    (requires . (literal wildcard synonym rotation contractions reflection choice))
    (blank-response . "Name a small project or a next step.")))
(define eliza-workshop-profile
  (eliza-register-profile!
    (eliza-categories-profile-data eliza-workshop-category-source)))
