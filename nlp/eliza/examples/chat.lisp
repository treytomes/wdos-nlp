;;; Finite compiled-console-only presentation demo. Quiet on load/require.
(require "../app/chat.lisp")
(define (eliza-chat-example)
  "(eliza-chat-example) -- render three original-script turns without input or VADER.
Use the compiled console; the screen scope restores prior REPL content on exit."
  (let ((chat (make-eliza-chat)))
    (with-console-screen
      (lambda ()
        (eliza-chat-render! chat #f)
        (wait-frame)
        (for-each
          (lambda (text)
            (for-each (lambda (c) (eliza-chat-edit! chat 'insert c)) (string->list text))
            (eliza-chat-submit! chat)
            (eliza-chat-render! chat #f)
            (wait-frame))
          '("Hello" "I feel worried" "My mother worries me")))))
  (if #f #f))
(when (main-module?) (eliza-chat-example))
