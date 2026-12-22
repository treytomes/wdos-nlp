;;; store.lisp -- append-only activation receipts; never overwrite an active file.
;;; A new receipt is considered only when its complete JSON and manifest hash
;;; validate. Truncated/failed receipts are ignored, preserving older versions.
;;; Activation needs no unavailable rename syscall. Version directories are
;;; immutable after installation; dataset-current audits metadata/existence,
;;; not all data bytes on every startup.

(library dataset-store
	(export dataset-current dataset-release? dataset-release-id dataset-release-version
			dataset-release-directory dataset-release-manifest dataset-release-sha
			dataset-store-root dataset-mkdirs dataset-reserve dataset-save-text))
(require "manifest.lisp")
(require "sha256.lisp")

(define-record-type <dataset-release>
	(%make-release id version directory manifest sha)
	dataset-release?
	(id dataset-release-id)
	(version dataset-release-version)
	(directory dataset-release-directory)
	(manifest dataset-release-manifest)
	(sha dataset-release-sha))

(define (dataset-store-root)
	(let ((root (hash-table-ref/default *env* 'dataset-root "/home/.wdos-datasets")))
		(unless (dataset-safe-root? root) (error "dataset: invalid configured store root"))
		root))
(define (dataset-mkdirs root)
	(unless (dataset-safe-root? root) (error "dataset: unsafe absolute root"))
	(let loop ((parts (cdr (string-split root "/"))) (prefix ""))
		(unless (null? parts)
			(let ((next (string-append prefix "/" (car parts))))
				(unless (directory? next) (make-directory next))
				(loop (cdr parts) next)))))
(define (dataset-save-text path text)
	(call-with-output-file path (lambda (port) (write-string text port))))
(define (%ds-sequence? name)
	(and (string? name) (= (string-length name) 10)
		 (every (lambda (c) (and (<= 48 (char->integer c) 57))) (string->list name))))
(define (%ds-pad number)
	(let ((text (number->string number)))
		(when (> (string-length text) 10) (error "dataset: activation sequence exhausted"))
		(string-append (make-string (- 10 (string-length text)) #\0) text)))
(define (dataset-reserve root id)
	(dataset-layout id)
	(let ((parent (string-append root "/activations/" id)))
		(dataset-mkdirs parent)
		(let ((number (+ 1 (fold max 0
							(map string->number (filter %ds-sequence? (directory-list parent)))))))
			(let ((name (%ds-pad number)))
				; mkdir reserves the generation; concurrent collisions fail safely.
				(make-directory (string-append parent "/" name))
				name))))
(define (%ds-load root id generation)
	(guard (e (#t #f))
		(let* ((receipt (json-read (dataset-read-text
						(string-append root "/activations/" id "/" generation "/receipt.json") 65536)))
			   (version (and (hash-table? receipt) (hash-table-ref/default receipt "version" #f)))
			   (sha (and (hash-table? receipt) (hash-table-ref/default receipt "sha256" #f))))
			(unless (and (dataset-safe-name? version) (dataset-sha? sha)
						 (equal? (hash-table-ref/default receipt "dataset" #f) id)
						 (equal? (hash-table-ref/default receipt "generation" #f) generation))
				(error "dataset: invalid receipt"))
			(let* ((leaf (string-append version "-" sha "-" generation))
				   (directory (string-append root "/versions/" id "/" leaf))
				   (text (dataset-read-text (string-append directory "/.dataset-manifest.json") 65536))
				   (manifest (dataset-check-manifest text)))
				(unless (and (string=? (sha256-ascii text) sha)
							 (equal? (hash-table-ref manifest "dataset") id)
							 (equal? (hash-table-ref manifest "version") version)
							 (every (lambda (entry)
										(file-exists? (string-append directory "/" (hash-table-ref entry "name"))))
									(vector->list (hash-table-ref manifest "files"))))
					(error "dataset: incomplete installed version"))
				(%make-release id version directory manifest sha)))))
(define (dataset-current root id)
	"(dataset-current root id) -- newest complete activation, or #f; no filesystem mutation."
	(unless (dataset-safe-root? root) (error "dataset: unsafe store root"))
	(dataset-layout id)
	(let ((parent (string-append root "/activations/" id)))
		(if (not (directory? parent))
			#f
			(let loop ((names (sort (filter %ds-sequence? (directory-list parent)) string>?)))
				(if (null? names) #f
					(or (%ds-load root id (car names)) (loop (cdr names))))))))
