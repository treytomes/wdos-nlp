;;; Root finite-example entry; loading only defines/imports examples quietly.
;;; CLI: node ../wdos/bin/wdos.mjs nlp/eliza/example.lisp [conversation|trace|sentiment|chat|panel|policies|historical-memory|failures|traditions|personality|personality-studies|personality-chat|learning|teacher]
(define (eliza-run-example name)
  "(eliza-run-example name) -- explicitly run one known finite example."
  (cond
    ((string=? name "conversation") (require "examples/conversation.lisp") (eliza-example))
    ((string=? name "trace") (require "examples/trace.lisp") (eliza-trace-example))
    ((string=? name "sentiment") (require "examples/sentiment.lisp") (eliza-sentiment-example))
    ((string=? name "chat") (require "examples/chat.lisp") (eliza-chat-example))
     ((string=? name "panel") (require "examples/panel.lisp") (eliza-panel-example))
      ((string=? name "policies") (require "examples/policies.lisp") (eliza-policy-example))
     ((string=? name "historical-memory") (require "examples/historical-memory.lisp") (eliza-historical-memory-example))
      ((string=? name "response-policy") (require "examples/response-policy.lisp") (eliza-response-policy-example))
      ((string=? name "failures") (require "examples/failures.lisp") (eliza-failures-example))
      ((string=? name "traditions") (require "examples/traditions.lisp") (eliza-tradition-example))
       ((string=? name "personality") (require "examples/personality.lisp") (eliza-personality-example))
       ((string=? name "personality-studies") (require "examples/personality-studies.lisp") (eliza-personality-studies-example))
      ((string=? name "personality-chat") (run-file "examples/personality-chat.lisp"))
     ((string=? name "learning") (require "examples/learning.lisp") (eliza-learning-example))
     ((string=? name "teacher") (require "examples/teacher.lisp") (eliza-teacher-example))
    (else (error "ELIZA examples: unknown example"))))
;; Preserve the original example procedure's quiet availability on load.
(require "examples/conversation.lisp")
(when (main-module?)
  (let ((arguments (cdr (command-line))))
    (when (> (length arguments) 1) (error "ELIZA examples: expected at most one name"))
    (eliza-run-example (if (null? arguments) "conversation" (car arguments)))))
