;;; Explicit research policy for the Phase14 wrapper; NOT a registered chat profile.
;;; Recovered script100 rules/conditions, independently encoded under its CC0 release.
(library eliza-doctor-memory
  (export eliza-doctor-memory-policy))
(require "doctor.lisp")
(require "../experiments/memory-study.lisp")
(define eliza-doctor-memory-policy
  (eliza-memory-study-policy
    '((api . 1) (id . doctor-memory-1965) (version . 1) (kind . slip-1965)
      ;; Original keyword rank/placement, not the modern DOCTOR adaptation's ranks.
      ;; #f topic means substitution or DLIST-only: it cannot select a response.
      (routes
        ("IF" #f 3 if) ("HOW" #f 0 how) ("WHEN" #f 0 when)
        ("PERHAPS" #f 0 perhaps) ("MAYBE" #f 0 maybe)
        ("AM" "ARE" 0 am) ("ARE" "AM" 0 are) ("YOUR" "MY" 0 your)
        ("WAS" "WERE" 0 #f) ("WERE" "WAS" 0 #f) ("ME" "YOU" 0 #f)
        ("YOU'RE" "I'M" 0 #f) ("I'M" "YOU'RE" 0 #f)
        ("MYSELF" "YOURSELF" 0 #f) ("YOURSELF" "MYSELF" 0 #f)
        ("MOTHER" #f 0 #f) ("FATHER" #f 0 #f) ("SISTER" #f 0 #f)
        ("BROTHER" #f 0 #f) ("WIFE" #f 0 #f) ("CHILDREN" #f 0 #f)
        ("I" "YOU" 0 i) ("YOU" "I" 0 you) ("YES" #f 0 yes) ("NO" #f 0 no)
        ("MY" "YOUR" 0 my) ("CAN" #f 0 can) ("WHAT" #f 0 what)
        ("BECAUSE" #f 0 because) ("WHY" #f 0 why)
        ("EVERYONE" #f 2 everyone) ("EVERYBODY" #f 2 everyone)
        ("NOBODY" #f 2 everyone) ("NOONE" #f 2 everyone) ("ALWAYS" #f 1 always))
      (trigger . "MY")
      (templates
        "LETS DISCUSS FURTHER WHY YOUR"
        "EARLIER YOU SAID YOUR"
        "BUT YOUR"
        "DOES THAT HAVE ANYTHING TO DO WITH THE FACT THAT YOUR")
      (miss-replies "PLEASE CONTINUE" "HMMM" "GO ON , PLEASE" "I SEE")
      (storage . rendered) (deduplicate? . #f))))
