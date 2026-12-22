;;; Finite copied query; no graphical/input scope or automatic export.
(require "../integrations/sentiment.lisp")
(require "../app/chat-model.lisp")
(when (main-module?)
  (let ((chat (make-eliza-chat)))
    (eliza-chat-set-sentiment-detail! chat #t)
    (for-each
      (lambda (text)
        (for-each (lambda (c) (eliza-chat-edit! chat 'insert c)) (string->list text))
        (eliza-chat-submit! chat))
      '("The book was very GOOD!!!" "Today SUX!"))
    ;; Query the older positive message, not the latest negative measurement.
    (for-each (lambda (line) (display line) (newline)) (eliza-chat-analysis-lines chat 0))))
