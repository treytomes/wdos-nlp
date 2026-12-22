;;; Built-in ORIGINAL policy: independently written English, not historical DOCTOR.
;;; Read this file as the base profile example: metadata and all five script tables.
;;; No engine imports, registration, input or UI. Core installs a validated copy.
;;; Rule = #(id priority decomposition required-captures response-templates memory-template).
;;; * captures zero or more words; (@ group) captures one synonym-group word.
;;; Template integers refer to one-based captures, reflected before insertion.
;;;
;;; This file is the script's policy, not the matching algorithm. Quoted vectors
;;; and lists are data: none of the user's words become executable expressions.
;;;
;;; Vector slots (zero-based) and their contracts:
;;;   0 id          unique symbol; the session uses it as a response-counter key
;;;   1 priority    number; larger wins, earlier declaration wins equal priorities
;;;   2 pattern     lowercase literal words, *, and (@ group-name) atoms
;;;   3 required    one-based captures that must have at least one word
;;;   4 replies     nonempty list of templates, selected cyclically per id
;;;   5 memory      #f, or a topic template queued independently of the winner
;;;
;;; Shipped patterns have one leading and one trailing wildcard. Keeping that
;;; shape plus the input bounds makes search manageable. core/validation.lisp checks
;;; this bounded data language, not arbitrary patterns/macros or future delegation.
;;; These globals are staging data. After editing/loading them, validate and call
;;; eliza-install-script!; existing sessions must then reset or be recreated.
;;;
;;; Example: (* "i" "feel" *) matches ("well" "i" "feel" "sad").
;;; Captures are (("well") ("sad")); the literal words do NOT add captures.
;;; ("Why do you feel " 2 "?") therefore inserts the reflected SECOND capture.
;;; A group adds its own capture: (* (@ family) *) has prefix/group/suffix slots.
;;;
;;; See docs/eliza/GUIDE.md for worked examples and safe exercises. These newly written
;;; responses imitate a conversational style; they are not historical DOCTOR
;;; source, mental-health guidance or evidence of language understanding.

;; The reserved ORIGINAL slot uses the installed script revision as its version.
;; Custom profiles instead supply api/id/version and register explicitly; see
;; workshop.lisp. These defaults are data, not registry/session operations.
(define %eliza-original-policy
  '((description . "Original educational ELIZA-inspired script")
    (provenance . "Original wdos Lisp rules; not a reconstruction of historical DOCTOR.")
    (memory-policy . fifo)
    (greeting . "ELIZA-inspired pattern matcher (not a therapist).\nWhat is on your mind? Say bye to leave.")
    (farewell . "Goodbye.")
    (quit-commands ("bye") ("goodbye") ("quit") ("exit") ("bye" "bye"))
    (requires literal wildcard synonym rotation fifo contractions reflection
              decomposition delegation periodic-recall choice)
    (blank-response . "Please say a little more.")
    (recall-policy . immediate)
    (initial-choice . #f)))

;; Names are symbols for assq lookup; each alternative is a whole normalized word.
;; There is no stemming: mother matches this group, motherboard does not.
(define %eliza-groups
  '((machine "computer" "computers" "machine" "machines")
    (greeting "hello" "hi" "hey" "greetings")
    (family "family" "mother" "father" "parent" "parents" "sister" "brother"
            "wife" "husband" "child" "children")
    (dream "dream" "dreams" "dreamed" "dreamt" "dreaming")
    (apology "sorry" "apologize" "apologize")
    (universal "always" "never" "everyone" "everybody" "nobody")
    (yes "yes" "yeah" "yep")
    (no "no" "nope")))

;; Expansion occurs once during normalization. Keep expansion values as complete
;; lowercase words; their resulting length counts against the 128-word budget.
;; Apostrophes within a word are preserved until this table has been consulted.
(define %eliza-contractions
  '(("i'm" "i" "am") ("i've" "i" "have") ("i'd" "i" "would") ("i'll" "i" "will")
    ("you're" "you" "are") ("you've" "you" "have") ("you'd" "you" "would")
    ("you'll" "you" "will") ("we're" "we" "are") ("we've" "we" "have")
    ("we'll" "we" "will") ("can't" "cannot") ("don't" "do" "not")
    ("didn't" "did" "not") ("won't" "will" "not") ("isn't" "is" "not")
    ("aren't" "are" "not") ("wasn't" "was" "not") ("weren't" "were" "not")
    ("it's" "it" "is")))

;; These are one-way replacements for one pass, not repeatedly applied rewrites.
;; Context-dependent you/am/are/was/were live in core/matcher.lisp instead of this table.
(define %eliza-reflections
  '(("i" . "you") ("me" . "you") ("my" . "your") ("mine" . "yours")
    ("myself" . "yourself") ("we" . "you") ("us" . "you")
    ("our" . "your") ("ours" . "yours")
    ("your" . "my") ("yours" . "mine") ("yourself" . "myself")))

;; Table order matters only for ties. Priorities intentionally need not describe
;; word order: a later COMPUTER clause can defeat an earlier I FEEL clause.
;; MY is deliberately low-ranked, but its memory template is collected regardless
;; of which rule answers. That creates the appearance of remembering a topic.
(define %eliza-rules
  '#(
    ;; User-authored fixed preference, not inferred belief or a historical rule.
    #(favorite-bible-verse 110 (* "favorite" "bible" "verse" *) ()
      (("My favorite Bible verse is Deuteronomy 6:4-5: \"Hear, O Israel: YHWH our God, YHWH is one.  Love YHWH your God with all your heart and with all your soul and with all your strength.\""))
      #f)
    #(computer 100 (* (@ machine) *) ()
      (("Do computers worry you?") ("What role do machines play in your life?")) #f)
    #(greeting 90 (* (@ greeting) *) ()
      (("Hello. What would you like to discuss?") ("What is on your mind today?")) #f)
    #(because 80 (* "because" *) (2)
      (("Is that the main reason?") ("What other reasons might there be?")) #f)
    #(apology 75 (* (@ apology) *) ()
      (("Please do not apologize.") ("What makes you feel an apology is needed?")) #f)
    #(family 70 (* (@ family) *) ()
      (("Tell me more about your family.") ("Who else in your family comes to mind?")) #f)
    #(dream 65 (* (@ dream) *) ()
      (("What does that dream suggest to you?") ("How do you feel about dreams?")) #f)
    #(remember 60 (* "i" "remember" *) (2)
      (("What about " 2 " stands out in your memory?") ("Why does " 2 " come to mind now?")) #f)
    #(you-are 58 (* "you" "are" *) (2)
      (("What makes you think I am " 2 "?") ("We were discussing you, not me.")) #f)
    #(want 57 (* "i" "want" *) (2)
      (("What would it mean to you to get " 2 "?") ("Why do you want " 2 "?")) #f)
    #(need 57 (* "i" "need" *) (2)
      (("Why do you need " 2 "?") ("What would getting " 2 " change for you?")) #f)
    #(feel 55 (* "i" "feel" *) (2)
      (("Why do you feel " 2 "?") ("When do you feel " 2 "?")) #f)
    #(am 54 (* "i" "am" *) (2)
      (("How long have you been " 2 "?") ("How do you feel about being " 2 "?")) #f)
    #(cannot 53 (* "i" "cannot" *) (2)
      (("What makes you think you cannot " 2 "?") ("What might help you to " 2 "?")) #f)
    #(do-not 52 (* "i" "do" "not" *) (2)
      (("Why do you not " 2 "?") ("Have you ever wanted to " 2 "?")) #f)
    #(can-you 51 (* "can" "you" *) (2)
      (("What makes you think I can " 2 "?") ("What would it mean if I could " 2 "?")) #f)
    #(why-you 50 (* "why" "do" "you" *) (2)
      (("Why do you think I " 2 "?") ("What answer would be useful to you?")) #f)
    #(universal 45 (* (@ universal) *) ()
      (("Can you think of a specific example?") ("Are there any exceptions?")) #f)
    #(yes 40 (* (@ yes) *) ()
      (("You seem quite certain.") ("What makes you so certain?")) #f)
    #(no 38 (* (@ no) *) ()
      (("You sound doubtful.") ("What would make you feel differently?")) #f)
    #(my 20 (* "my" *) (2)
      (("Tell me more about your " 2 ".") ("Why is your " 2 " important to you?"))
      ("Earlier you mentioned your " 2 ". Can you say more about that?"))))

;; Fallback uses its own counter and only advances when there is neither a rule
;; nor a queued topic. Blank/quit input and topic recall leave this cycle alone.
(define %eliza-fallbacks
  '(("Please go on.") ("Can you say more about that?")
    ("What does that suggest to you?") ("How does that relate to what you said earlier?")))
