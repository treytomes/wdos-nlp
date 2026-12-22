;;; Lisp-only maintenance for the retained, independently scored VADER corpus.
;;; Default execution verifies local artifacts offline; it never downloads.
;;; Refresh downloads pinned raw assets to a fresh directory, preserving the
;;; committed constants, fixtures and manifest byte-for-byte. No source is run.
;;; Uses the scoped /dev/hash/sha256 protocol documented in wdos/docs/hash.md.

(define %vader-maintenance-root
  (let ((parts (reverse (string-split (current-load-path) #\/))))
    (string-join (reverse (cdr parts)) "/")))
(define %vader-maintenance-revision "44fc044cd877310ee8278a0eadf34bcd50d41d06")
(define %vader-maintenance-base
  (string-append "https://raw.githubusercontent.com/cjhutto/vaderSentiment/"
                 %vader-maintenance-revision "/"))
(define %vader-maintenance-limit (* 2 1024 1024))
(define %vader-maintenance-upstream
  '("LICENSE.txt" "vaderSentiment/vaderSentiment.py"
    "vaderSentiment/vader_lexicon.txt" "vaderSentiment/emoji_utf8_lexicon.txt"))
(define %vader-maintenance-downloads
  '(("LICENSE.txt" . "LICENSE.txt")
    ("vaderSentiment/vader_lexicon.txt" . "vader_lexicon.txt")
    ("vaderSentiment/emoji_utf8_lexicon.txt" . "emoji_utf8_lexicon.txt")))
(define %vader-maintenance-generated '("constants.lisp" "fixtures.lisp"))
(define %vader-maintenance-coverage
  '(("boosters" . 84) ("negations" . 59) ("idioms" . 10)
    ("random_cases" . 256) ("random_seed" . 20261215) ("rounding_cases" . 20)))

(define (%vader-maintenance-root-path root)
  ; Absolute canonical local paths only: never let normalization conceal "../".
  (unless (and (string? root) (> (string-length root) 1)
               (char=? (string-ref root 0) #\/)
               (not (char=? (string-ref root (- (string-length root) 1)) #\/))
               (every (lambda (c)
                        (and (>= (char->integer c) 32)
                             (not (memv c '(#\\ #\:)))))
                      (string->list root))
               (every (lambda (part)
                        (not (member part '("" "." ".."))))
                      (cdr (string-split root #\/))))
    (error "VADER maintenance: root must be a canonical absolute directory path" root))
  root)

(define (%vader-maintenance-path root name)
  (string-append (%vader-maintenance-root-path root) "/" name))

(define (%vader-maintenance-text path limit)
  (call-with-input-file path
    (lambda (in)
      (let loop ((size 0) (parts '()))
        (let ((part (read-string 4096 in)))
          (if (eof-object? part) (string-join (reverse parts) "")
              (let ((next (+ size (string-length part))))
                (when (> next limit) (error "VADER maintenance: text limit exceeded" path))
                (loop next (cons part parts)))))))))

(define (%vader-maintenance-hex? digest)
  (and (string? digest) (= (string-length digest) 64)
       (every (lambda (c) (memv c (string->list "0123456789abcdef")))
              (string->list digest))))

(define (%vader-maintenance-session-id clone)
  (let loop ((size 0) (parts '()))
    (let ((bytes (read-bytevector 32 clone)))
      (if (eof-object? bytes)
          (let ((id (string-join (reverse parts) "")))
            (unless (and (> size 0)
                         (every char-numeric? (string->list id)))
              (error "VADER maintenance: invalid hash session ID"))
            id)
          (let ((next (+ size (bytevector-length bytes))))
            (when (> next 32) (error "VADER maintenance: oversized hash session ID"))
            (loop next
              (cons (list->string
                      (map (lambda (i) (integer->char (bytevector-u8-ref bytes i)))
                           (iota (bytevector-length bytes))))
                    parts)))))))

(define (%vader-maintenance-sha256 path)
  ; All handles are local and close on unwind. No fallback after acquisition.
  (call-with-binary-input-file "/dev/hash/sha256/clone"
    (lambda (clone)
      (let ((session (string-append "/dev/hash/sha256/"
                                    (%vader-maintenance-session-id clone))))
        (call-with-binary-output-file (string-append session "/data")
          (lambda (out)
            (call-with-binary-input-file path
              (lambda (in)
                (let loop ((size 0))
                  (let ((bytes (read-bytevector 4096 in)))
                    (unless (eof-object? bytes)
                      (let ((next (+ size (bytevector-length bytes))))
                        (when (> next %vader-maintenance-limit)
                          (error "VADER maintenance: file limit exceeded" path))
                        (write-bytevector bytes out)
                        (loop next)))))))
            (let ((digest (%vader-maintenance-text (string-append session "/digest") 64)))
              (unless (%vader-maintenance-hex? digest)
                (error "VADER maintenance: invalid hash device digest"))
              digest)))))))

(define (%vader-maintenance-copy source target)
  (when (or (file-exists? target) (directory? target))
    (error "VADER maintenance: copy target already exists" target))
  (call-with-binary-input-file source
    (lambda (in)
      (call-with-binary-output-file target
        (lambda (out)
          (let loop ((size 0))
            (let ((bytes (read-bytevector 4096 in)))
              (unless (eof-object? bytes)
                (let ((next (+ size (bytevector-length bytes))))
                  (when (> next %vader-maintenance-limit)
                    (error "VADER maintenance: copy limit exceeded" source))
                  (write-bytevector bytes out)
                  (loop next))))))))))

(define (%vader-maintenance-keys table expected)
  (and (hash-table? table)
       (= (hash-table-count table) (length expected))
       (every (lambda (key) (member key expected)) (hash-table-keys table))))

(define (%vader-maintenance-manifest root)
  (let ((manifest (json-read
                    (%vader-maintenance-text (%vader-maintenance-path root "sources.json") 8192))))
    (unless (and (hash-table? manifest)
                 (equal? (hash-table-ref/default manifest "revision" #f) %vader-maintenance-revision)
                 (equal? (hash-table-ref/default manifest "base" #f) %vader-maintenance-base))
      (error "VADER maintenance: unexpected upstream revision or URL"))
    (for-each
      (lambda (entry)
        (let ((table (hash-table-ref/default manifest (car entry) #f)))
          (unless (%vader-maintenance-keys table (cdr entry))
            (error "VADER maintenance: missing or unexpected manifest hashes" (car entry)))
          (for-each
            (lambda (key)
              (unless (%vader-maintenance-hex? (hash-table-ref table key))
                (error "VADER maintenance: invalid SHA-256" key)))
            (cdr entry))))
      (list (cons "sha256" %vader-maintenance-upstream)
            (cons "generated_sha256" %vader-maintenance-generated)))
    (let ((coverage (hash-table-ref/default manifest "coverage" #f))
          (count (hash-table-ref/default manifest "fixtures" #f)))
      (unless (and (exact-integer? count) (= count 1145)
                   (%vader-maintenance-keys coverage (map car %vader-maintenance-coverage))
                   (every (lambda (entry)
                            (let ((n (hash-table-ref coverage (car entry))))
                              (and (exact-integer? n) (= n (cdr entry)))))
                          %vader-maintenance-coverage))
        (error "VADER maintenance: invalid retained fixture coverage")))
    manifest))

(define (%vader-maintenance-check-hash root name expected)
  (unless (string=? (%vader-maintenance-sha256 (%vader-maintenance-path root name)) expected)
    (error "VADER maintenance: SHA-256 mismatch" name)))

(define (%vader-maintenance-fixture-data port name)
  ; Parse committed forms as data, NEVER eval/load them during verification.
  (let ((form (read port)))
    (unless (and (list? form) (= (length form) 3)
                 (eq? (car form) 'define) (eq? (cadr form) name)
                 (list? (caddr form)) (= (length (caddr form)) 2)
                 (eq? (car (caddr form)) 'quote)
                 (list? (cadr (caddr form))))
      (error "VADER maintenance: malformed retained fixture definition" name))
    (cadr (caddr form))))

(define (vader-verify . roots)
  "Verify frozen VADER assets offline. Optional root is an absolute local directory."
  (when (> (length roots) 1) (error "vader-verify: at most one root"))
  (let* ((root (%vader-maintenance-root-path
                (if (null? roots) %vader-maintenance-root (car roots))))
         (manifest (%vader-maintenance-manifest root)))
    (for-each
      (lambda (entry)
        (%vader-maintenance-check-hash root (cdr entry)
          (hash-table-ref (hash-table-ref manifest "sha256") (car entry))))
      %vader-maintenance-downloads)
    (for-each
      (lambda (name)
        (%vader-maintenance-check-hash root name
          (hash-table-ref (hash-table-ref manifest "generated_sha256") name)))
      %vader-maintenance-generated)
    (call-with-input-file (%vader-maintenance-path root "fixtures.lisp")
      (lambda (in)
        (let* ((texts (%vader-maintenance-fixture-data in '%vader-fixtures))
               (rounding (%vader-maintenance-fixture-data in '%vader-rounding-fixtures)))
          (unless (and (= (length texts) 1145) (= (length rounding) 20)
                       (eof-object? (read in)))
            (error "VADER maintenance: retained fixture counts do not match manifest")))))
    manifest))

(define (%vader-maintenance-stage stage source)
  (%vader-maintenance-root-path stage)
  (when (or (file-exists? stage) (directory? stage))
    (error "VADER maintenance: staging directory already exists" stage))
  (when (or (string=? stage source) (string-prefix? (string-append stage "/") source))
    (error "VADER maintenance: staging directory would contain the source" stage))
  stage)

(define (%vader-refresh-with-fetch stage source fetch)
  ; Test seam: fetch has the same (url, new-destination) contract as net-download.
  ; Verify local golden data BEFORE reserving/writing the new staging tree.
  (let ((manifest (vader-verify source)))
    (%vader-maintenance-stage stage source)
    (make-directory stage)
    (for-each
      (lambda (entry)
        (fetch (string-append %vader-maintenance-base (car entry))
               (%vader-maintenance-path stage (cdr entry)))
        (%vader-maintenance-check-hash stage (cdr entry)
          (hash-table-ref (hash-table-ref manifest "sha256") (car entry))))
      %vader-maintenance-downloads)
    (for-each
      (lambda (name)
        (%vader-maintenance-copy (%vader-maintenance-path source name)
                                 (%vader-maintenance-path stage name)))
      (append %vader-maintenance-generated '("sources.json")))
    (vader-verify stage)
    stage))

(define (vader-refresh stage)
  "Download pinned raw assets to a fresh absolute staging directory (desktop only)."
  (%vader-maintenance-stage stage %vader-maintenance-root)
  (unless (directory? "/dev/net")
    (error "vader-refresh: desktop /dev/net required; use vader-verify offline"))
  (require 'net)
  (parameterize ((net-limit %vader-maintenance-limit) (net-progress #f))
    (%vader-refresh-with-fetch stage %vader-maintenance-root net-download)))

(define (%vader-maintenance-main args)
  (cond
    ((or (null? args) (equal? args '("--verify-offline")))
     (vader-verify)
     (display "VADER data verified (1145 retained fixtures).") (newline))
    ((and (= (length args) 2) (string=? (car args) "--verify-offline"))
     (vader-verify (cadr args))
     (display "VADER data verified (1145 retained fixtures).") (newline))
    ((and (= (length args) 2) (string=? (car args) "--refresh"))
     (display (string-append "VADER assets staged: " (vader-refresh (cadr args)))) (newline))
    (else (error "Usage: refresh-data.lisp [--verify-offline [ROOT] | --refresh NEW-DIRECTORY]"))))

(when (main-module?) (%vader-maintenance-main (cdr (command-line))))
