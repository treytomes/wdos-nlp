;;; data-reader.lisp -- bounded, validated WordNet record loading.
;;; Kept separate so loader behavior can be tested without the large corpus.
;;; Relative paths follow the currently loading file, as normal file I/O does.

(library wordnet-data
	(export read-wordnet-vector))

(define (read-wordnet-vector filename count rows?)
	"(read-wordnet-vector filename count rows?) -- exact-count vector of words or exception rows."
	(unless (and (string? filename) (integer? count) (exact? count)
				 (>= count 0) (boolean? rows?))
		(error "WordNet reader: expected filename, nonnegative count and boolean row mode"))
	(call-with-input-file filename
		(lambda (port)
			(let ((entries (make-vector count #f)))
				(let loop ((i 0))
					(let ((line (read-line port)))
						(cond
							((= i count)
								(unless (eof-object? line)
									(error "WordNet reader: extra records" filename))
								entries)
							((eof-object? line)
								(error "WordNet reader: premature end of data" filename))
							((string=? line "")
								(error "WordNet reader: empty record" filename))
							(else
								(let ((fields (string-split line)))
									(unless (if rows? (>= (length fields) 2) (= (length fields) 1))
										(error "WordNet reader: invalid record" filename))
									(vector-set! entries i (if rows? fields line)))
								(loop (+ i 1))))))))))
