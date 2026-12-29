;;; Fresh-data setup for the compiled wdos desktop.
;;; load/require only define the command; run-file explicitly starts setup.
;;; No Python/JavaScript NLP tooling, existing large model tables or pickle needed.
(require "../delivery/upstream.lisp")

(define (nlp-bootstrap . options)
  "(nlp-bootstrap [refresh?]) -- install missing/invalid pinned WordNet and POS data.
Valid existing releases are fully audited and reused. #t explicitly imports new
versions. Returns the two release records; does not load or replace model tables.
Requires desktop /dev/net only when a download is needed. Commits are per dataset,
not an atomic pair; failures preserve earlier valid activations."
  (when (> (length options) 1) (error "nlp-bootstrap: expected at most one refresh flag"))
  (unless (or (null? options) (boolean? (car options)))
    (error "nlp-bootstrap: refresh flag must be boolean"))
  (let ((refresh? (if (null? options) #f (car options)))
        (root (dataset-store-root)))
    (let ((releases
           (map
             (lambda (id)
               (display "Checking ") (display id) (display "...") (newline)
               (let ((current (if refresh? #f (dataset-current root id))))
                 (if (and current
                          (guard (e ((error-object? e) #f)) (dataset-verify current)))
                     (begin
                       (display "Using verified installed ") (display id) (newline)
                       current)
                     (begin
                       (unless (member "net" (directory-list "/dev"))
                         (error "nlp-bootstrap: download requires the compiled desktop /dev/net; use dataset-import-archive for local ZIPs" id))
                       (display "Downloading and preparing ") (display id) (newline)
                       (dataset-import-upstream id root)))))
             '("wordnet" "english-pos"))))
      (display "NLP data ready. Load nlp/lemma/word-bag-pipeline.lisp in a fresh model session.")
      (newline)
      releases)))

(when (main-module?) (nlp-bootstrap))
