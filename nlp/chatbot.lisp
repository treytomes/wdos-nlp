;;; chatbot.lisp -- return greetings in kind, and echo other input.
;;; Run with: (load "nlp/chatbot.lisp") from the project root.
;;; Press Ctrl+C to interrupt the loop.

(require 'regex)

(define chatbot-greeting-pattern
	(regexp "(?i)^good (morning|evening|day)\\b"))

;; Return a matching greeting, or leave the user's input unchanged.
(define (chatbot-greeting input)
	(let ((match (regexp-search chatbot-greeting-pattern input)))
		(if match
			(string-append "Good " (string-downcase (rx-match-string match 1)) "!")
			input)))

(define (chatbot)
	(let loop ()
		(display "chatbot> ")
		(let ((line (read-line)))
			(newline)
			(unless (eof-object? line)
				(display (chatbot-greeting line))
				(newline)
				(loop)
			)
		)
	)
)

(chatbot)
