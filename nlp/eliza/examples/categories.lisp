;;; Finite independent category authoring example. Quiet load; no install or I/O except explicit run.
(require "../authoring/categories.lisp")

(define (eliza-category-example)
  (let* ((base
           '((api . 1) (id . category-lesson) (version . 1)
             (description . "Native category teaching example")
             (provenance . "Independently authored; not AIML categories.")
             (rules . #(#(unused 0 ("unused") () (("Unused.")) #f)))
             (groups . ()) (fallbacks . (("Please say a little more.")))
             (contractions . (("i'm" "i" "am"))) (reflections . (("my" . "your")))
             (memory-policy . none) (greeting . "Hello.") (farewell . "Goodbye.")
             (quit-commands . ("bye")) (requires . (literal wildcard synonym rotation reflection))))
         (categories
           '((category greeting
               (priority 50)
               (pattern (words (alt "hi" "hello" "howdy")))
               (templates ("Hello.") ("Howdy!")))
             (category describe-feeling
               (priority 40)
               (pattern (words "i" "feel" (capture feeling (+ word))))
               (templates
                 ("You said " (capture feeling) ".")
                 ("What makes you feel " (reflect feeling) "?")))))
         (stage (make-eliza-author (eliza-categories->profile base categories))))
    (for-each
      (lambda (result) (display (cdr (assq 'reply result))) (newline))
      (eliza-author-preview stage '("hello" "howdy" "I feel my worry" "I feel my worry")))))

(when (main-module?) (eliza-category-example))
