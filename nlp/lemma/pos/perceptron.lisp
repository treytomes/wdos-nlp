;;; perceptron.lisp -- sparse model loading and averaged-perceptron inference.
;;; Independent of tokenization, English features and WordNet lemmatization.
;;; Adapted from NLTK 3.9.2 AveragedPerceptron.predict; MIT, MODEL-LICENSE.txt.

(library perceptron
	(export read-perceptron-model perceptron-predict))

(define (%per-read file count parse)
	(unless (and (string? file) (integer? count) (exact? count) (>= count 0))
		(error "perceptron: invalid filename or record count"))
	(call-with-input-file file
		(lambda (port)
			(let ((items (make-vector count #f)))
				(let loop ((i 0))
					(let ((line (read-line port)))
						(cond
							((= i count)
								(unless (eof-object? line) (error "perceptron: extra records" file))
								items)
							((eof-object? line) (error "perceptron: premature end of data" file))
							(else (vector-set! items i (parse line)) (loop (+ i 1))))))))))

(define (%per-sorted! items key)
	(let loop ((i 1))
		(when (< i (vector-length items))
			(unless (string<? (key (vector-ref items (- i 1))) (key (vector-ref items i)))
				(error "perceptron: data keys must be strictly sorted"))
			(loop (+ i 1)))))

(define (%per-id text count)
	(let ((id (string->number text)))
		(unless (and (integer? id) (exact? id) (>= id 0) (< id count))
			(error "perceptron: invalid class index" text))
		id))

(define (%per-fields line)
	(let ((parts (string-split line #\tab)))
		(unless (and (= (length parts) 2) (> (string-length (car parts)) 0))
			(error "perceptron: expected key and tab-separated value"))
		parts))

(define (read-perceptron-model classes-file class-count dict-file dict-count weights-file feature-count)
	"(read-perceptron-model classes-file class-count dict-file dict-count weights-file feature-count)"
	(unless (> class-count 0) (error "perceptron: at least one class is required"))
	(let* ((classes (%per-read classes-file class-count
						(lambda (line)
							(when (= (string-length line) 0) (error "perceptron: empty class"))
							line)))
		   (dictionary (%per-read dict-file dict-count
							(lambda (line)
								(let ((fields (%per-fields line)))
									(cons (car fields) (%per-id (cadr fields) class-count))))))
		   (weights (%per-read weights-file feature-count
						(lambda (line)
							(let* ((fields (%per-fields line))
								   (values
										(apply append
											(map (lambda (value)
													(let ((parts (string-split value ":")))
														(unless (= (length parts) 2)
															(error "perceptron: malformed weight"))
														(let ((id (%per-id (car parts) class-count))
															  (weight (string->number (cadr parts))))
															(unless (and (real? weight) (finite? weight))
																(error "perceptron: invalid weight"))
															(list id (exact->inexact weight)))))
												 (if (string=? (cadr fields) "-") '() (string-split (cadr fields)))))))
								(let ((row (list->vector values)))
									(let check ((i 2))
										(when (< i (vector-length row))
											(unless (< (vector-ref row (- i 2)) (vector-ref row i))
												(error "perceptron: weight class indices must be strictly sorted"))
											(check (+ i 2))))
									(cons (car fields) row)))))))
		(%per-sorted! classes (lambda (value) value))
		(%per-sorted! dictionary car)
		(%per-sorted! weights car)
		(vector classes
			(list->vector (map car (vector->list dictionary)))
			(list->vector (map cdr (vector->list dictionary)))
			(list->vector (map car (vector->list weights)))
			(list->vector (map cdr (vector->list weights))))))

(define (%per-find keys value)
	(let loop ((low 0) (high (vector-length keys)))
		(if (>= low high)
			#f
			(let* ((i (quotient (+ low high) 2)) (key (vector-ref keys i)))
				(cond ((string=? key value) i)
					  ((string<? value key) (loop low i))
					  (else (loop (+ i 1) high)))))))

(define (perceptron-predict model features)
	"(perceptron-predict model features) -- highest score; lexical-largest label wins exact ties."
	(unless (and (vector? model) (= (vector-length model) 5)
				 (list? features) (every string? features))
		(error "perceptron: expected a loaded model and a list of feature strings"))
	(let* ((classes (vector-ref model 0))
		   (keys (vector-ref model 3))
		   (weights (vector-ref model 4))
		   (scores (make-vector (vector-length classes) 0.0)))
		(when (= (vector-length classes) 0) (error "perceptron: model has no classes"))
		; Add each feature in extraction order, preserving NLTK's float summation.
		(for-each
			(lambda (feature)
				(let ((index (%per-find keys feature)))
					(when index
						(let ((row (vector-ref weights index)))
							(let add ((i 0))
								(when (< i (vector-length row))
									(let ((label (vector-ref row i)) (weight (vector-ref row (+ i 1))))
										(vector-set! scores label (+ (vector-ref scores label) weight)))
									(add (+ i 2))))))))
			features)
		(let choose ((i 1) (best 0))
			(if (= i (vector-length classes))
				(vector-ref classes best)
				(choose (+ i 1)
					(if (or (> (vector-ref scores i) (vector-ref scores best))
							(and (= (vector-ref scores i) (vector-ref scores best))
								 (string<? (vector-ref classes best) (vector-ref classes i))))
						i best))))))
