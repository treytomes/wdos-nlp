;;; treebank-tokenizer.lisp -- Penn Treebank word-tokenization rules.
;;; (require "nlp/treebank-tokenizer.lisp") ; from the project root
;;; (treebank-tokenize text [convert-parentheses])
;;;
;;; Ports the ordered rules of NLTK's TreebankWordTokenizer (3.9.2):
;;; https://www.nltk.org/_modules/nltk/tokenize/treebank.html
;;; NLTK copyright 2001-2025 NLTK Project; Apache License 2.0.
;;; Original tokenizer by Robert MacIntyre; NLTK port by Edward Loper,
;;; Michael Heilman and Tom Aarsen.
;;;
;;; Punctuation is retained; case is unchanged. Only the final period of
;;; the input is separated, not every internal sentence-ending period.
;;; Call once per already-segmented sentence for sentence-level vectors.
;;; Parentheses stay literal unless convert-parentheses is #t.
;;; This library does not implement sentence segmentation or token spans.

(library treebank-tokenizer
	(export treebank-tokenize))

(require 'regex)

(define (treebank-compile-rules specs)
	(map (lambda (spec) (cons (regexp (car spec)) (cadr spec))) specs))

(define treebank-starting-quotes
	(treebank-compile-rules
		'(("^\"" "``")
		  ("(``)" " \\1 ")
		  ("([ \\(\\[{<])(\"|'{2})" "\\1 `` "))))

(define treebank-punctuation
	(treebank-compile-rules
		'(("([:,])([^\\d])" " \\1 \\2")
		  ("([:,])$" " \\1 ")
		  ("\\.\\.\\." " ... ")
		  ("[;@#$%&]" " & ")
		  ("([^\\.])(\\.)([\\]\\)}>\"']*)\\s*$" "\\1 \\2\\3 ")
		  ("[?!]" " & ")
		  ("([^'])' " "\\1 ' "))))

(define treebank-parentheses
	(treebank-compile-rules
		'(("[\\]\\[\\(\\)\\{\\}<>]" " & "))))

(define treebank-parentheses-conversion
	(treebank-compile-rules
		'(("\\(" "-LRB-") ("\\)" "-RRB-")
		  ("\\[" "-LSB-") ("\\]" "-RSB-")
		  ("\\{" "-LCB-") ("\\}" "-RCB-"))))

(define treebank-double-dashes
	(treebank-compile-rules '(("--" " -- "))))

(define treebank-ending-quotes
	(treebank-compile-rules
		'(("''" " '' ")
		  ("\"" " '' ")
		  ("([^' ])('[sS]|'[mM]|'[dD]|') " "\\1 \\2 ")
		  ("([^' ])('ll|'LL|'re|'RE|'ve|'VE|n't|N'T) " "\\1 \\2 "))))

; NLTK's (?#X) comments mark split points but do not affect matching.
(define treebank-contractions
	(treebank-compile-rules
		'(("(?i)\\b(can)(not)\\b" " \\1 \\2 ")
		  ("(?i)\\b(d)('ye)\\b" " \\1 \\2 ")
		  ("(?i)\\b(gim)(me)\\b" " \\1 \\2 ")
		  ("(?i)\\b(gon)(na)\\b" " \\1 \\2 ")
		  ("(?i)\\b(got)(ta)\\b" " \\1 \\2 ")
		  ("(?i)\\b(lem)(me)\\b" " \\1 \\2 ")
		  ("(?i)\\b(more)('n)\\b" " \\1 \\2 ")
		  ; Preserve the following whitespace instead of requiring lookahead.
		  ("(?i)\\b(wan)(na)(\\s)" " \\1 \\2 \\3")
		  ("(?i) ('t)(is)\\b" " \\1 \\2 ")
		  ("(?i) ('t)(was)\\b" " \\1 \\2 "))))

(define (treebank-apply-rules text rules)
	(let loop ((remaining rules) (result text))
		(if (null? remaining)
			result
			(loop (cdr remaining)
				(regexp-replace-all (caar remaining) (cdar remaining) result)))))

(define (treebank-tokenize text . options)
	"(treebank-tokenize text [convert-parentheses]) -- Treebank word tokens, including punctuation."
	(unless (string? text)
		(error "treebank-tokenize: expected a string"))
	(unless (and (<= (length options) 1)
				 (or (null? options) (boolean? (car options))))
		(error "treebank-tokenize: optional convert-parentheses must be a boolean"))
	(let* ((start (treebank-apply-rules text treebank-starting-quotes))
		   (punctuation (treebank-apply-rules start treebank-punctuation))
		   (parens (treebank-apply-rules punctuation treebank-parentheses))
		   (converted (if (and (pair? options) (car options))
						  (treebank-apply-rules parens treebank-parentheses-conversion)
						  parens))
		   (dashes (treebank-apply-rules converted treebank-double-dashes))
		   (padded (string-append " " dashes " "))
		   (ending (treebank-apply-rules padded treebank-ending-quotes))
		   (contractions (treebank-apply-rules ending treebank-contractions)))
		(string-split contractions)))
