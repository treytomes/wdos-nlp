;;; word-bag.lisp -- whitespace tokens, a sorted vocabulary, and one-hot rows.
;;; Run with (load "word-bag-v0.lisp").
;;; Case and punctuation are preserved: "26." is one token.
;;; Row indices are zero-based positions in the original token list.

(require 'data-table)

(define *sentence*
	"Thomas Jefferson began building Monticello at the age of 26."
)

; With no delimiter, string-split splits on whitespace and skips empty parts.
(define *tokens* (string-split *sentence*))
(define *vocab* (sort (delete-duplicates *tokens* string=?) string<?))

(define (one-hot token vocab)
	"One vector entry per vocabulary term, with 1 only at the token's column."
	(list->vector
		(map (lambda (term) (if (string=? token term) 1 0)) vocab)
	)
)

(define *one-hot-vectors*
	(map (lambda (token) (one-hot token *vocab*)) *tokens*)
)

(define (print-word-bag-table vocab vectors)
	(let ((rows
				(let indexed ((remaining vectors) (index 0))
					(if (null? remaining)
						'()
						(cons (cons index (vector->list (car remaining)))
							  (indexed (cdr remaining) (+ index 1)))))))
		(print-table (cons "" vocab) rows
			(cons 5 (map (lambda (term) 0) vocab)))))

(display *sentence*)
(newline)
(format #t "Tokens: ~D~%Vocabulary size: ~D~%" (length *tokens*) (length *vocab*))
(display "One-hot vectors (zero-based token index):")
(newline)
(print-word-bag-table *vocab* *one-hot-vectors*)
