;;; dataset-delivery.lisp -- ASCII prepared datasets over desktop /dev/net.
;;; (require "nlp/delivery/dataset-delivery.lisp")
;;; (dataset-refresh "https://trusted-host/releases/wordnet/manifest.json")
;;; (dataset-prepare "/home/nlp/lemma" "/home/release-wordnet-v1" "wordnet" "v1" sources)
;;;
;;; No network access on require. Downloads never contain executable Lisp.
;;; Limits: 64 KiB manifest, 4 MiB/file, 16 MiB/package, fixed flat layouts.
;;; SHA-256 checks exact ASCII bytes, then structural validators check records.
;;; Versions and activation receipts are new paths; old versions are retained.
;;; Failed/cancelled work may leave inactive staging directories, never overwrite
;;; active data. Start a fresh VM to use a new version in already-loaded libraries.

(library dataset-delivery
	(export dataset-refresh dataset-refresh-with-fetch dataset-prepare dataset-verify
			dataset-install-prepared dataset-current dataset-release? dataset-release-id dataset-release-version
			dataset-release-directory dataset-release-manifest))
(require "store.lisp")
(require "manifest.lisp")
(require "sha256.lisp")
(require 'net)

(define (%dd-object pairs) (alist->hash-table pairs))
(define (%dd-copy port path limit)
	(call-with-output-file path
		(lambda (out)
			(call-with-sha256 (lambda (sha)
				(let loop ((bytes 0))
					(let ((text (read-string 4096 port)))
						(if (eof-object? text)
							(list bytes (sha256-finish! sha))
							(begin
								(when (> (+ bytes (string-length text)) limit) (error "dataset: body exceeds declared size"))
								(sha256-update! sha text)
								(write-string text out)
								(loop (+ bytes (string-length text))))))))))))
(define (%dd-text port limit)
	(let loop ((out '()) (bytes 0))
		(let ((text (read-string 4096 port)))
			(if (eof-object? text) (string-join (reverse out) "")
				(begin
					(unless (and (<= (+ bytes (string-length text)) limit)
								 (every (lambda (c) (< (char->integer c) 128)) (string->list text)))
						(error "dataset: non-ASCII or oversized manifest"))
					(loop (cons text out) (+ bytes (string-length text))))))))
(define (%dd-fetch url)
	; Explicit connection requests respect the URL scheme and expose status.
	; Live requests require the compiled desktop evaluator; tests can inject
	; streams through dataset-refresh-with-fetch in either evaluator.
	(dataset-url-base url)
	(let ((response (net-request "GET" url)))
		(unless (= (net-response-status response) 200)
			(close-port (net-response-body response))
			(error "dataset: HTTP request did not return 200" url))
		(net-response-body response)))
(define (%dd-with-fetch fetch url consume)
	(let ((port (fetch url)))
		(dynamic-wind (lambda () #f) (lambda () (consume port)) (lambda () (close-port port)))))
(define (%dd-class-count manifest)
	(if (equal? (hash-table-ref manifest "dataset") "english-pos")
		(hash-table-ref (dataset-file-meta manifest "classes.txt") "records") 0))
(define (%dd-verify directory manifest)
	(for-each
		(lambda (entry)
			(let* ((name (hash-table-ref entry "name")) (path (string-append directory "/" name))
				   (text (dataset-read-text path (hash-table-ref entry "bytes"))))
				(unless (and (= (string-length text) (hash-table-ref entry "bytes"))
							 (string=? (sha256-ascii text) (hash-table-ref entry "sha256")))
					(error "dataset: installed checksum/size mismatch" name))
				(dataset-validate-file path (hash-table-ref entry "kind")
					(hash-table-ref/default entry "records" #f) (%dd-class-count manifest))))
		(vector->list (hash-table-ref manifest "files"))))
(define (dataset-verify release)
	"(dataset-verify release) -- explicit full data audit, with scoped SHA-256 acceleration when available."
	(unless (dataset-release? release) (error "dataset: expected installed release"))
	(%dd-verify (dataset-release-directory release) (dataset-release-manifest release))
	#t)
(define (dataset-refresh-with-fetch url root fetch)
	"(dataset-refresh-with-fetch url root fetch) -- injectable fetch returns an input port, for tests."
	(unless (dataset-safe-root? root) (error "dataset: unsafe store root"))
	(let* ((base (dataset-url-base url))
		   (text (%dd-with-fetch fetch url (lambda (port) (%dd-text port 65536))))
		   (manifest (dataset-check-manifest text))
		   (id (hash-table-ref manifest "dataset"))
		   (version (hash-table-ref manifest "version"))
		   (sha (sha256-ascii text)))
		(let* ((generation (dataset-reserve root id))
			   (directory (string-append root "/versions/" id "/" version "-" sha "-" generation)))
			(dataset-mkdirs (string-append root "/versions/" id))
			(make-directory directory)
			(for-each
				(lambda (entry)
					(let* ((name (hash-table-ref entry "name"))
						   (result (%dd-with-fetch fetch (string-append base name)
										(lambda (port) (%dd-copy port (string-append directory "/" name)
											(hash-table-ref entry "bytes"))))))
						(unless (and (= (car result) (hash-table-ref entry "bytes"))
									 (string=? (cadr result) (hash-table-ref entry "sha256")))
							(error "dataset: downloaded checksum/size mismatch" name))))
				(vector->list (hash-table-ref manifest "files")))
			; All files are already hashed; validation does not hash them a second time.
			(for-each (lambda (entry)
						(dataset-validate-file (string-append directory "/" (hash-table-ref entry "name"))
							(hash-table-ref entry "kind") (hash-table-ref/default entry "records" #f)
							(%dd-class-count manifest)))
				(vector->list (hash-table-ref manifest "files")))
			(dataset-save-text (string-append directory "/.dataset-manifest.json") text)
			(dataset-save-text (string-append root "/activations/" id "/" generation "/receipt.json")
				(dataset-json-string (%dd-object
					(list (cons "dataset" id) (cons "version" version)
						  (cons "generation" generation) (cons "sha256" sha)))))
			(or (dataset-current root id) (error "dataset: activation could not be read back")))))
(define (dataset-refresh url . roots)
	"(dataset-refresh manifest-url [store-root]) -- install only after complete validation."
	(when (> (length roots) 1) (error "dataset: expected at most one store root"))
	(dataset-refresh-with-fetch url (if (null? roots) (dataset-store-root) (car roots)) %dd-fetch))

(define (dataset-install-prepared source . roots)
	"(dataset-install-prepared source [store-root]) -- validate/install a local prepared release, no network."
	(when (> (length roots) 1) (error "dataset: too many store roots"))
	(unless (and (dataset-safe-root? source) (directory? source))
		(error "dataset: invalid local prepared source"))
	(let* ((root (if (null? roots) (dataset-store-root) (car roots)))
		   (text (dataset-read-text (string-append source "/manifest.json") 65536))
		   (manifest (dataset-check-manifest text))
		   (id (hash-table-ref manifest "dataset")) (version (hash-table-ref manifest "version"))
		   (sha (sha256-ascii text)))
		(unless (dataset-safe-root? root) (error "dataset: unsafe store root"))
		; Check the source completely before reserving even an inactive version.
		(%dd-verify source manifest)
		(let* ((generation (dataset-reserve root id))
			   (directory (string-append root "/versions/" id "/" version "-" sha "-" generation)))
			(dataset-mkdirs (string-append root "/versions/" id))
			(make-directory directory)
			(for-each
				(lambda (entry)
					(let ((name (hash-table-ref entry "name")))
						(call-with-input-file (string-append source "/" name)
							(lambda (port) (%dd-copy port (string-append directory "/" name)
											(hash-table-ref entry "bytes"))))))
				(vector->list (hash-table-ref manifest "files")))
			(%dd-verify directory manifest)
			(dataset-save-text (string-append directory "/.dataset-manifest.json") text)
			(let ((release (%make-release id version directory manifest sha))
				  (receipt (dataset-json-string (%dd-object
					(list (cons "dataset" id) (cons "version" version) (cons "generation" generation)
						  (cons "sha256" sha))))))
				; Final receipt is the commit point. No readback/cleanup I/O after it.
				(dataset-save-text (string-append root "/activations/" id "/" generation "/receipt.json") receipt)
				release))))

(define (dataset-prepare source destination id version sources)
	"(dataset-prepare source destination id version sources) -- fresh static release directory, manifest last."
	(unless (and (dataset-safe-root? source) (dataset-safe-root? destination) (dataset-safe-name? version)
				 (dataset-sources? sources))
		(error "dataset: invalid preparation arguments"))
	(when (file-exists? destination) (error "dataset: destination already exists"))
	(let* ((layout (dataset-layout id)) (entries '()) (class-count 0))
		; Do not silently create a missing source directory.
		(unless (directory? source) (error "dataset: source directory missing"))
		(let* ((parts (string-split destination "/"))
			   (parent (string-join (reverse (cdr (reverse parts))) "/")))
			(dataset-mkdirs parent))
		(make-directory destination)
		(for-each
			(lambda (spec)
				(let* ((name (car spec)) (kind (cadr spec))
					   (input (string-append source "/" (if (equal? kind "text") "" "data/") name))
					   (output (string-append destination "/" name))
					   (result (call-with-input-file input (lambda (port) (%dd-copy port output 4194304))))
					   (count (dataset-validate-file output kind #f class-count))
					   (entry (%dd-object (list (cons "name" name) (cons "kind" kind)
											   (cons "bytes" (car result)) (cons "sha256" (cadr result))))))
					(when (equal? kind "classes") (set! class-count count))
					(unless (equal? kind "text") (hash-table-set! entry "records" count))
					(set! entries (cons entry entries))))
			layout)
		(let* ((manifest (%dd-object (list (cons "schema" 1) (cons "dataset" id)
								(cons "version" version) (cons "format" (dataset-format id))
								(cons "sources" sources) (cons "files" (list->vector (reverse entries))))))
			   (text (string-append (dataset-json-string manifest) "\n")))
			(dataset-check-manifest text)
			(dataset-save-text (string-append destination "/manifest.json") text)
			text)))
