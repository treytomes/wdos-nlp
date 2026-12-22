;;; Standard compiled Chat with scoped numeric commands; no new UI loop.
(require "personality-controls.lisp")
(unless (guard (e ((error-object? e) #f)) (procedure? eliza-chat-resume!))
  (require "../app/chat.lisp"))
(define (eliza-personality-chat-resume! chat)
  "Attach numeric controls to the ordinary compiled Chat loop. No implicit enable,
scoring or reset. Ctrl+E explains actual strategy; Ctrl+D remains separate VADER.
Commands use labeled composer fields with detached Begin/Apply/Cancel/defaults."
  (%eliza-chat-check chat)
  (let ((controls (make-eliza-personality-controls (eliza-chat-session chat))))
    (parameterize
      ((%eliza-chat-command-handler
        (lambda (target)
          (and (eq? target chat)
            (guard (e ((error-object? e)
                       (%eliza-chat-set-notice! chat (error-object-message e)) 'error))
              (let ((status (eliza-personality-control! controls (eliza-chat-draft chat))))
                (and status (begin (%eliza-chat-set-notice! chat status)
                    (eliza-chat-edit! chat 'clear-draft) 'command)))))))
       (%eliza-chat-lifecycle-observer
        (lambda (target action)
          (when (eq? target chat)
            (vector-set! controls 1 #f) (vector-set! controls 2 #f)
            ;; Clear history drops transient dialogue, never traits/counters.
            (when (and (eq? action 'clear)
                       (eq? (eliza-profile-id (eliza-session-profile (eliza-chat-session chat))) 'strategy))
              (eliza-personality-cancel! (eliza-chat-session chat)))))))
      (eliza-chat-resume! chat #f)))
  (if #f #f))
