;;; refresh-demo.lisp -- explicit interactive download; compiled desktop only.
;;; (load "nlp/delivery/refresh-demo.lisp")
;;; Enter a trusted prepared-release manifest URL. No endpoint is hard-coded.

(require "dataset-delivery.lisp")
(display "Prepared dataset manifest URL: ")
(let ((url (read-line)))
	(newline)
	(unless (or (eof-object? url) (= (string-length url) 0))
		(display "Downloading and validating; existing data remains active until completion.")
		(newline)
		(let ((release (dataset-refresh url)))
			(format #t "Active ~A version ~A at ~A~%"
				(dataset-release-id release) (dataset-release-version release)
				(dataset-release-directory release))
			(display "Start a fresh VM before using this version in already-loaded libraries.")
			(newline))))
