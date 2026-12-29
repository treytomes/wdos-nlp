;;; Hutto movie-review dataset: pinned binary download and bounded TSV preview.
;;; No classifier yet. Requiring this file performs no network/output I/O.
;;; Source: nlpia's hutto_movies dataset; see sources.json and README.md.

(require "../../data-table.lisp")

(define hutto-movies-url
  "https://raw.githubusercontent.com/totalgood/nlpia/c3571dc28d497945ba097cc84f89202dbe9eefa8/src/nlpia/data/hutto_ICWSM_2014/movieReviewSnippets_GroundTruth.txt")
(define %hutto-movies-sha256 "7c545917836f4935ff00d729bf8190564651c0f0eb9e07fb258f1c1a182e8f4e")
(define %hutto-movies-bytes 1383117)
(define %hutto-movies-rows 10605)
(define %hutto-movies-byte-limit (* 2 1024 1024))
(define %hutto-movies-line-limit 4096)
(define hutto-movies-data-directory "/home/nlp/bayes/data")
(define hutto-movies-default-path
  (string-append hutto-movies-data-directory "/hutto-movies.tsv"))

(define-record-type <hutto-movie>
  (%make-hutto-movie id sentiment text)
  hutto-movie?
  (id hutto-movie-id)
  (sentiment hutto-movie-sentiment)
  (text hutto-movie-text))

(define (%hutto-movies-path path)
  (unless (and (string? path) (> (string-length path) 0)
               (every (lambda (c)
                        (and (>= (char->integer c) 32)
                             (not (memv c '(#\\ #\:)))))
                      (string->list path))
               (not (member path '("/" "~" "/dev")))
               (not (string-prefix? "/dev/" path))
               (not (any (lambda (part) (member part '("." "..")))
                         (string-split path #\/))))
    (error "hutto-movies: expected a local file path" path))
  path)

(define (%hutto-movies-limit options)
  (when (> (length options) 1) (error "hutto-movies: at most one preview limit"))
  (let ((n (if (null? options) 5 (car options))))
    (unless (and (exact-integer? n) (<= 0 n 100))
      (error "hutto-movies: preview limit must be an integer from 0 to 100" n))
    n))

(define (%hutto-movies-read-small path limit)
  (call-with-input-file path
    (lambda (port)
      (let loop ((size 0) (parts '()))
        (let ((part (read-string 128 port)))
          (if (eof-object? part) (string-join (reverse parts) "")
              (let ((next (+ size (string-length part))))
                (when (> next limit) (error "hutto-movies: oversized device reply"))
                (loop next (cons part parts)))))))))

(define (%hutto-movies-hash path)
  ; Keep binary clone open throughout the scoped hash session. Every port closes
  ; on return/unwind; errors never fall back to trusting a partial digest.
  (call-with-binary-input-file "/dev/hash/sha256/clone"
    (lambda (clone)
      (let loop ((id-parts '()) (size 0))
        (let ((bytes (read-bytevector 32 clone)))
          (if (eof-object? bytes)
              (let ((id (string-join (reverse id-parts) "")))
                (unless (and (> size 0) (every char-numeric? (string->list id)))
                  (error "hutto-movies: invalid hash session ID"))
                (let ((session (string-append "/dev/hash/sha256/" id)) (total 0))
                  (call-with-binary-output-file (string-append session "/data")
                    (lambda (out)
                      (call-with-binary-input-file path
                        (lambda (in)
                          (let feed ()
                            (let ((chunk (read-bytevector 4096 in)))
                              (unless (eof-object? chunk)
                                (set! total (+ total (bytevector-length chunk)))
                                (when (> total %hutto-movies-byte-limit)
                                  (error "hutto-movies: file exceeds 2 MiB"))
                                (write-bytevector chunk out)
                                (feed))))))
                      (cons (%hutto-movies-read-small (string-append session "/digest") 64)
                            total)))))
              (let ((next (+ size (bytevector-length bytes))))
                (when (> next 32) (error "hutto-movies: oversized hash session ID"))
                (loop
                  (cons (list->string
                          (map (lambda (i) (integer->char (bytevector-u8-ref bytes i)))
                               (iota (bytevector-length bytes)))) id-parts)
                  next))))))))

(define (%hutto-movies-strip-cr line)
  (let ((n (string-length line)))
    (if (and (> n 0) (char=? (string-ref line (- n 1)) #\return))
        (substring line 0 (- n 1)) line)))

(define (%hutto-movies-row line number)
  (when (> (string-length line) %hutto-movies-line-limit)
    (error (format #f "hutto-movies: line ~D exceeds 4096 characters" number)))
  (let ((fields (string-split (%hutto-movies-strip-cr line) #\tab)))
    (unless (= (length fields) 3)
      (error (format #f "hutto-movies: line ~D must have three tab-separated fields" number)))
    (let* ((id-text (car fields)) (rating-text (cadr fields))
           (id (string->number id-text)) (rating (string->number rating-text))
           (text (caddr fields)))
      (unless (and (> (string-length id-text) 0) (<= (string-length id-text) 10)
                   (every (lambda (c) (and (char<=? #\0 c) (char<=? c #\9)))
                          (string->list id-text))
                   (exact-integer? id) (> id 0))
        (error (format #f "hutto-movies: invalid id on line ~D" number)))
      (unless (and (> (string-length rating-text) 0) (<= (string-length rating-text) 64)
                   (every (lambda (c) (memv c (string->list "0123456789+-.eE")))
                          (string->list rating-text))
                   (real? rating) (finite? rating) (<= -4 rating 4))
        (error (format #f "hutto-movies: invalid sentiment on line ~D" number)))
      (when (string=? text "")
        (error (format #f "hutto-movies: empty text on line ~D" number)))
      (%make-hutto-movie id (exact->inexact rating) text))))

(define (%hutto-movies-scan-details port preview-limit expected-rows)
  ; #(head count mean min max): summary covers every row, not just the preview.
  ; Header and all rows are validated; only the requested head is retained.
  (let ((header (read-line port)))
    (unless (and (string? header)
                 (string=? (%hutto-movies-strip-cr header) "id\tsentiment\ttext"))
      (error "hutto-movies: expected header id, sentiment, text (tab-separated)")))
  (let loop ((count 0) (head '()) (sum 0.0) (low #f) (high #f))
    (let ((line (read-line port)))
      (if (eof-object? line)
          (begin
            (unless (= count expected-rows)
              (error (format #f "hutto-movies: expected ~D rows, got ~D" expected-rows count)))
            (vector (reverse head) count (if (= count 0) #f (/ sum count)) low high))
          (let* ((row (%hutto-movies-row line (+ count 2)))
                 (rating (hutto-movie-sentiment row)))
            (when (>= count expected-rows) (error "hutto-movies: too many rows"))
            (unless (= (hutto-movie-id row) (+ count 1))
              (error "hutto-movies: IDs must be consecutive from 1"))
            (loop (+ count 1) (if (< count preview-limit) (cons row head) head)
                  (+ sum rating) (if low (min low rating) rating)
                  (if high (max high rating) rating)))))))

(define (%hutto-movies-scan port preview-limit expected-rows)
  (vector-ref (%hutto-movies-scan-details port preview-limit expected-rows) 0))

(define (%hutto-movies-verified-details path n)
  (%hutto-movies-path path)
  (unless (and (exact-integer? n) (<= 0 n %hutto-movies-rows))
    (error "hutto-movies: invalid retained-row limit"))
  (let ((hash (%hutto-movies-hash path)))
    (unless (= (cdr hash) %hutto-movies-bytes)
      (error "hutto-movies: downloaded byte count does not match pinned source"))
    (unless (string=? (car hash) %hutto-movies-sha256)
      (error "hutto-movies: SHA-256 mismatch"))
    (call-with-input-file path
      (lambda (port) (%hutto-movies-scan-details port n %hutto-movies-rows)))))

(define (%hutto-movies-details path options)
  (%hutto-movies-verified-details path (%hutto-movies-limit options)))

(define (hutto-movies-head path . options)
  "Verify the pinned file, validate all 10605 rows, and return up to 100 head records."
  (vector-ref (%hutto-movies-details path options) 0))

(define (hutto-movies-read path)
  "Verify and read all 10605 original movie records, retaining IDs, text and ratings."
  (vector-ref (%hutto-movies-verified-details path %hutto-movies-rows) 0))

(define %hutto-movies-text-width 58)

(define (%hutto-movies-wrap text width)
  ; Presentation only: sanitize controls, trim outside whitespace, then wrap at
  ; spaces where possible. Long words hard-wrap. Never change the record's text.
  (unless (and (exact-integer? width) (> width 0))
    (error "hutto-movies: wrap width must be a positive integer"))
  (let* ((clean (string-trim
                 (list->string
                   (map (lambda (c)
                          (let ((n (char->integer c)))
                            (if (or (< n 32) (<= 127 n 159)) #\space c)))
                        (string->list text)))))
         (n (string-length clean)))
    (let wrap ((start 0) (out '()))
      (if (<= (- n start) width)
          (reverse (cons (substring clean start n) out))
          (let* ((end (+ start width))
                 (split (let space ((i end))
                          (cond ((<= i start) end)
                                ((char=? (string-ref clean i) #\space) i)
                                (else (space (- i 1))))))
                 (next (let skip ((i split))
                         (if (and (< i n) (char=? (string-ref clean i) #\space))
                             (skip (+ i 1)) i))))
            (wrap next (cons (substring clean start split) out)))))))

(define (%hutto-movies-table-rows rows)
  (apply append
    (map
      (lambda (row)
        (let loop ((lines (%hutto-movies-wrap (hutto-movie-text row) %hutto-movies-text-width))
                   (first? #t) (out '()))
          (if (null? lines) (reverse out)
              (loop (cdr lines) #f
                (cons (list (if first? (hutto-movie-id row) "")
                            (if first? (format #f "~9,2F" (hutto-movie-sentiment row)) "")
                            (car lines))
                      out)))))
      rows)))

(define (%hutto-movies-table rows)
  (table-string '("ID" "Sentiment" "Text") (%hutto-movies-table-rows rows)
                (list 5 9 %hutto-movies-text-width)))

(define (%hutto-movies-summary-rows details)
  (cons (list "count" (format #f "~9D" (vector-ref details 1)))
        (map (lambda (entry)
               (let ((value (vector-ref details (cdr entry))))
                 (list (car entry) (if value (format #f "~9,2F" value) "n/a"))))
             '(("mean" . 2) ("min" . 3) ("max" . 4)))))

(define (%hutto-movies-summary-table details)
  (table-string '("" "sentiment") (%hutto-movies-summary-rows details) '(5 9)))

(define (hutto-movies-view path . options)
  "Print a verified preview and all-row summary; retain full text and ratings."
  (let* ((details (%hutto-movies-details path options))
         (table (%hutto-movies-table (vector-ref details 0)))
         (summary (%hutto-movies-summary-table details)))
    (display (format #f "hutto_movies: ~D rows; id, sentiment, text~%" %hutto-movies-rows))
    (display "Sentiment: mean human rating (-4 to +4), not a star rating.\n")
    (display table)
    (newline)
    (display summary)))

(define (%hutto-movies-download-with path fetch verify)
  ; Injectable transport/verifier for offline orchestration tests. Production
  ; always uses the fixed URL and the pinned head reader.
  (%hutto-movies-path path)
  (when (directory? path)
    (error "hutto-movies: destination already exists as a directory" path))
  (unless (file-exists? path) (fetch hutto-movies-url path))
  (verify path)
  path)

(define (%hutto-movies-ensure-directory path)
  (unless (directory? path)
    (when (file-exists? path)
      (error "hutto-movies: cache directory path is a file" path))
    (make-directory path)))

(define (hutto-movies-download path)
  "Reuse and verify an existing file, or download it; only new downloads need /dev/net."
  (%hutto-movies-path path)
  (when (directory? path)
    (error "hutto-movies: destination already exists as a directory" path))
  (if (file-exists? path)
      (begin (hutto-movies-head path 0) path)
      (begin
        (unless (directory? "/dev/net")
          (error "hutto-movies: download requires Tauri /dev/net; use a local file with --view"))
        (require 'net)
        (when (string=? path hutto-movies-default-path)
          (%hutto-movies-ensure-directory hutto-movies-data-directory))
        (parameterize ((net-limit %hutto-movies-byte-limit))
          (%hutto-movies-download-with path net-download
            (lambda (downloaded) (hutto-movies-head downloaded 0)))))))
