;;; Explicit optional directory entry; never required by the chatbot.
(require "../app/author.lisp")
(when (main-module?)
  (let ((stage (make-eliza-author (eliza-profile 'original))))
    (eliza-author-set! stage 'id 'study)
    (eliza-author-set! stage 'version 1)
    (eliza-author-run stage)))
