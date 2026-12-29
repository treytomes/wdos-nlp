;;; word-bag.lisp -- compare token, stem and automatically tagged lemma word bags.
;;; Run with (load "nlp/word-bag.lisp") from the project root.
;;; Treebank tokenization preserves case and retains punctuation as tokens.
;;; Row indices are zero-based sentence indices. Repeated words still mark 1.
;;; Each nonblank line of *sentences* is one sentence.
;;; Set *word-bag-pos-source* to manual to use the retained explicit annotations.

(require "../data-table.lisp")
(require "treebank-tokenizer.lisp")
(require 'pretty)
(require "lemma/word-bag-pipeline.lisp")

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

; #f means punctuation, number, proper name, or other unsupported/untagged POS.
; These are explicit example annotations, NOT a tagger or inferred defaults.
(define *manual-sentence-pos-tags*
	'((#f #f v v #f #f #f n #f #f #f)
	  (n v v r #f a n #f n #f)
	  (#f v #f #f #f #f #f #f #f)
	  (v #f #f #f a n v #f #f n #f)))

; Independent policies shared by all three pipelines.
(define *word-bag-lowercase?* #t)
(define *word-bag-keep-punctuation?* #t)
(define *word-bag-remove-stop-words?* #f)
(define *word-bag-pos-source* 'automatic)

(when (eq? *word-bag-pos-source* 'automatic)
	(display "Tagging original tokens with the pretrained English model (loaded once)...")
	(newline))

(define *annotated-sentences*
	(case *word-bag-pos-source*
		((automatic)
			(map (lambda (sentence)
					(bag-auto-annotate sentence
						*word-bag-lowercase?* *word-bag-keep-punctuation?* *word-bag-remove-stop-words?*))
				 *sentence-list*))
		((manual)
			(let loop ((sentences *sentence-list*) (tags *manual-sentence-pos-tags*))
				(unless (= (length sentences) (length tags))
					(error "word-bag: supply one POS-tag list per sentence"))
				(if (null? sentences)
					'()
					(cons (bag-annotate (car sentences) (car tags)
							*word-bag-lowercase?* *word-bag-keep-punctuation?* *word-bag-remove-stop-words?*)
						  (loop (cdr sentences) (cdr tags))))))
		(else (error "word-bag: POS source must be automatic or manual"))))

(define *sentence-pos-tags* (map (lambda (row) (map bag-token-pos row)) *annotated-sentences*))
(define *sentence-penn-tags* (map (lambda (row) (map bag-token-tag row)) *annotated-sentences*))

(define *token-model* (bag-build *annotated-sentences* 'tokens))
(define *stem-model* (bag-build *annotated-sentences* 'stems))
(define *lemma-model* (bag-build *annotated-sentences* 'lemmas))

; Legacy interactive names now select the lemmatized view.
(define *vocab* (bag-model-vocab *lemma-model*))

(define (sentence-vector tokens vocab)
	"One entry per shared vocabulary term: 1 if present, otherwise 0."
	(list->vector
		(map (lambda (term) (if (member term tokens) 1 0)) vocab)))

(define *sentence-vectors*
	(bag-model-vectors *lemma-model*))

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
	(report-model-comparison *lemma-model* i j))

(define (report-model-comparison model i j)
	(let* ((vectors (bag-model-vectors model))
		   (matches (bag-shared model i j)))
		(format #t "~A: sentences ~D-->~D: ~D" (bag-model-mode model) i j
			(dot-product (list-ref vectors i) (list-ref vectors j)))
		(unless (null? matches)
			(display "; feature, left forms, right forms: ")
			(display
				(pretty-string
					(map (lambda (match)
							(list (bag-match-feature match) (bag-match-left-forms match)
								  (bag-match-right-forms match)))
						 matches))))
		(newline)))

(let sentences ((remaining *sentence-list*) (index 0))
	(unless (null? remaining)
		(format #t "~D: ~A~%" index (car remaining))
		(sentences (cdr remaining) (+ index 1))))
(format #t "Sentences: ~D~%Original Treebank tokens: ~D~%" (length *sentence-list*) (length *tokens*))
(format #t "POS source ~A; lowercase ~A, keep punctuation ~A, remove stop words ~A~%"
	*word-bag-pos-source* *word-bag-lowercase?* *word-bag-keep-punctuation?* *word-bag-remove-stop-words?*)
(for-each
	(lambda (model)
		(format #t "~%Pipeline ~A: vocabulary size ~D~%" (bag-model-mode model) (length (bag-model-vocab model)))
		(print-word-bag-table (bag-model-vocab model) (bag-model-vectors model))
		(let compare ((j 1))
			(when (< j (length *sentence-list*))
				(report-model-comparison model 0 j)
				(compare (+ j 1)))))
	(list *token-model* *stem-model* *lemma-model*))
