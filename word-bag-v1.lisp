;;; word-bag.lisp -- one shared vocabulary and a multi-hot row per sentence.
;;; Run with (load "word-bag-v1.lisp").
;;; Treebank tokenization preserves case and retains punctuation as tokens.
;;; Row indices are zero-based sentence indices. Repeated words still mark 1.
;;; Each nonblank line of *sentences* is one sentence.

(require "data-table.lisp")
(require "nlp/treebank-tokenizer.lisp")
(require 'pretty)

(define *sentences* (string-append
		"Thomas Jefferson began building Monticello at the age of 26.\n"
		"Construction was done mostly by local masons and carpenters.\n"
		"He moved into the South Pavilion in 1770.\n"
		"Turning Monticello into a neoclassical masterpiece was Jefferson's obsession."
	)
)

; Retain sentence boundaries, then apply Treebank rules to each sentence.
(define *sentence-list*
	(filter (lambda (line) (> (string-length (string-trim line)) 0))
		(string-split *sentences* #\newline)))
(define *sentence-tokens*
	(map treebank-tokenize *sentence-list*))
(define *tokens* (apply append *sentence-tokens*))
(define *vocab* (sort (delete-duplicates *tokens* string=?) string<?))

(define (sentence-vector tokens vocab)
	"One entry per shared vocabulary term: 1 if present, otherwise 0."
	(list->vector
		(map (lambda (term) (if (member term tokens) 1 0)) vocab)))

(define *sentence-vectors*
	(map (lambda (tokens) (sentence-vector tokens *vocab*)) *sentence-tokens*))

(require 'vector-math)
(define (dot-product v0 v1)
	"Sum of corresponding products; for multi-hot vectors, counts shared tokens."
	(vector-dot v0 v1))

(define *word-bag-table-width* 80)

(define (print-word-bag-block terms vectors first-column)
	(let ((rows
				(let indexed ((remaining vectors) (index 0))
					(if (null? remaining)
						'()
						(cons (cons index
									(let columns ((names terms) (column first-column))
										(if (null? names)
											'()
											(cons (vector-ref (car remaining) column)
												  (columns (cdr names) (+ column 1))))))
							  (indexed (cdr remaining) (+ index 1)))))))
		(print-table (cons "sentence" terms) rows)))

(define (print-word-bag-table vocab vectors)
	; Repeat row indices across blocks; the vectors themselves are never split.
	(let ((index-width (max 8 (string-length (number->string (max 0 (- (length vectors) 1)))))))
		(if (null? vocab)
			(print-word-bag-block '() vectors 0)
			(let blocks ((remaining vocab) (first-column 0))
				(unless (null? remaining)
					(let collect ((names remaining) (chosen '()) (width (+ index-width 3)))
						(if (or (null? names)
								(and (not (null? chosen))
									 (> (+ width (string-length (car names)) 2) *word-bag-table-width*)))
							(let* ((terms (reverse chosen))
								   (next-column (+ first-column (length terms))))
								(format #t "Vocabulary columns ~D-~D:~%" first-column (- next-column 1))
								(print-word-bag-block terms vectors first-column)
								(blocks names next-column))
							; A single oversized header is printed intact, not truncated.
							(collect (cdr names) (cons (car names) chosen)
								(+ width (string-length (car names)) 2)))))))))

(define (shared-words v0 v1)
  (map
    (lambda (i) (list-ref *vocab* i))
    (filter
      (lambda (i)
        (and (= (vector-ref v0 i) 1)
             (= (vector-ref v1 i) 1)))
      (iota (length *vocab*)))))

(define (report-sentence-comparison i j)
	(let* ((v0 (list-ref *sentence-vectors* i))
		   (v1 (list-ref *sentence-vectors* j))
		   (words (shared-words v0 v1)))
		(format #t "Sentences ~D-->~D: ~D" i j (dot-product v0 v1))
		(unless (null? words)
			(display "; shared tokens: ")
			(display (pretty-string words)))
		(newline)))

(let sentences ((remaining *sentence-list*) (index 0))
	(unless (null? remaining)
		(format #t "~D: ~A~%" index (car remaining))
		(sentences (cdr remaining) (+ index 1))))
(format #t "Sentences: ~D~%Tokens: ~D~%Vocabulary size: ~D~%"
	(length *sentence-list*) (length *tokens*) (length *vocab*))
(display "Multi-hot vectors (zero-based sentence index; 1 means present):")
(newline)
(print-word-bag-table *vocab* *sentence-vectors*)

(display "Comparing sentences:")(newline)
(report-sentence-comparison 0 1)
(report-sentence-comparison 0 2)
(report-sentence-comparison 0 3)
