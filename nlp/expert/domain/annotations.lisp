;;; Literal authored annotations, retained independently of engine intervals.
(require "schema.lisp")

(define (%expert-domain-claim? value)
  (and (pair? value) (eq? (car value) 'domain-claim)))
(define (%expert-domain-claim value)
  "(%expert-domain-claim value) Normalized (triple written-at cf source); plain triples remain compatible."
  (if (%expert-domain-claim? value) (cdr value) (list value #f 1 #f)))
(define (%expert-domain-claim-triple value) (car (%expert-domain-claim value)))

(define (%expert-domain-sections text)
  "(%expert-domain-sections text) Quote/call-aware @/~/# fields; duplicate markers refuse."
  (let ((n (string-length text)))
    (let loop ((i 0) (start 0) (depth 0) (quoted #f) (marker 'fact) (parts '()))
      (if (= i n)
          (reverse (cons (cons marker (%expert-domain-trim (substring text start n))) parts))
          (let ((c (string-ref text i)))
            (cond
              ((char=? c #\") (loop (+ i 1) start depth (not quoted) marker parts))
              ((and (not quoted) (= depth 0) (memv c '(#\@ #\~ #\#)))
               (let ((next (cond ((char=? c #\@) 'at) ((char=? c #\~) 'cf) (else 'source))))
                 (if (or (eq? next marker) (assq next parts)) (%expert-domain-error "duplicate annotation"))
                 (loop (+ i 1) (+ i 1) depth quoted next
                       (cons (cons marker (%expert-domain-trim (substring text start i))) parts))))
              (else (loop (+ i 1) start
                          (+ depth (cond (quoted 0) ((char=? c #\() 1) ((char=? c #\)) -1) (else 0)))
                          quoted marker parts))))))))

(define (%expert-domain-clock text)
  "(%expert-domain-clock text) Short hour/minute[/second] -> seconds, or #f."
  (let ((parts (string-split text #\:)))
    (and (or (= (length parts) 2) (= (length parts) 3))
         (>= (string-length (car parts)) 1) (<= (string-length (car parts)) 2)
         (= (string-length (cadr parts)) 2)
         (or (= (length parts) 2) (= (string-length (caddr parts)) 2))
         (every (lambda (s) (every %expert-domain-digit? (string->list s))) parts)
         (let ((h (string->number (car parts))) (m (string->number (cadr parts)))
               (s (if (= (length parts) 3) (string->number (caddr parts)) 0)))
           (and (< h 24) (< m 60) (< s 60) (+ (* h 3600) (* m 60) s))))))
(define (%expert-domain-days date)
  "(%expert-domain-days date) Gregorian day count from year 1, not Unix/monotonic time."
  (let* ((y (- (car date) 1)) (month (cadr date))
         (base (+ (* y 365) (quotient y 4) (- (quotient y 100)) (quotient y 400))))
    (let loop ((m 1) (days base))
      (if (= m month) (+ days (- (caddr date) 1))
          (loop (+ m 1) (+ days (if (= m 2) (if (%expert-domain-leap? (car date)) 29 28)
                                  (if (memv m '(4 6 9 11)) 30 31))))))))
(define (%expert-domain-moment text)
  "(%expert-domain-moment text) (calendar seconds) or (clock seconds); explicit wall calendar, no guessed zone."
  (let* ((text (%expert-domain-trim text)) (parts (string-split text #\space)))
    (cond
      ((= (length parts) 2)
       (let ((date (%expert-domain-date-loose (car parts))) (clock (%expert-domain-clock (cadr parts))))
         (and date clock (list 'calendar (+ (* (%expert-domain-days date) 86400) clock)))))
      ((= (length parts) 1)
       (let ((date (%expert-domain-date-loose text)) (clock (%expert-domain-clock text)))
         (cond (date (list 'calendar (* (%expert-domain-days date) 86400)))
               (clock (list 'clock clock)) (else #f))))
      (else #f))))
(define (%expert-domain-window text)
  "(%expert-domain-window text) Inclusive ordered/reversed literal span, or an instant; retains written spelling elsewhere."
  (let* ((n (string-length text))
         (parts (if (and (> n 1) (char=? (string-ref text 0) #\[)
                         (char=? (string-ref text (- n 1)) #\]))
                    (%expert-domain-scan (substring text 1 (- n 1)) ",") (list text))))
    (if (not (or (= (length parts) 1) (= (length parts) 2))) (%expert-domain-error "moment/span requires one or two moments"))
    (let ((a (%expert-domain-moment (car parts))) (b (%expert-domain-moment (car (reverse parts)))))
      (if (or (not a) (not b) (not (eq? (car a) (car b)))) (%expert-domain-error "invalid or mixed-kind literal moment/span"))
      (list (car a) (min (cadr a) (cadr b)) (max (cadr a) (cadr b))))))
(define (expert-domain-at-contains? written-at question-at)
  "(expert-domain-at-contains? written-at question-at) Inclusive containment, never epsilon/half-open conversion."
  (let ((a (%expert-domain-window written-at)) (b (%expert-domain-window question-at)))
    (and (eq? (car a) (car b)) (<= (cadr a) (cadr b)) (>= (caddr a) (caddr b)))))

(define (%expert-domain-confidence text)
  "(%expert-domain-confidence text) Decimal nonnegative percent; exponent/+ or detached % refuse."
  (let ((n (string-length text)))
    (if (or (< n 2) (not (char=? (string-ref text (- n 1)) #\%))) (%expert-domain-error "confidence requires attached percent"))
    (let ((number (substring text 0 (- n 1))))
      (if (or (not (%expert-domain-number? number))
              (any (lambda (c) (not (or (%expert-domain-digit? c) (char=? c #\.) (char=? c #\-))))
                   (string->list number)))
          (%expert-domain-error "confidence requires decimal percent"))
      ;; Parse decimal exactly, so 80.5% never gains binary rounding metadata.
      (let* ((pieces (string-split number #\.))
             (digits (string-append (car pieces) (if (= (length pieces) 2) (cadr pieces) "")))
             (value (/ (string->number digits) (if (= (length pieces) 2) (expt 10 (string-length (cadr pieces))) 1))))
        (if (or (< value 0) (> value 100)) (%expert-domain-error "confidence outside 0..100%"))
        (/ value 100)))))
(define (%expert-domain-source text)
  "(%expert-domain-source text) (service/endpoint fetched-moment), data only."
  (let ((space (string-index text #\space)))
    (if (not space) (%expert-domain-error "source requires service/endpoint and fetched moment"))
    (let* ((endpoint (substring text 0 space)) (slash (string-index endpoint #\/))
           (stamp (%expert-domain-trim (substring text (+ space 1) (string-length text)))))
      ;; The source stores this token, not predicate names or executable lookups.
      ;; Require nonempty sides as a documented hardening of source's slash test.
      (if (or (not slash) (= slash 0) (= slash (- (string-length endpoint) 1))
              (> (string-length endpoint) %expert-domain-token-limit)
              (any (lambda (c) (or (%expert-domain-space? c) (char=? c #\"))) (string->list endpoint))
              (not (%expert-domain-moment stamp))) (%expert-domain-error "invalid service/endpoint or fetched moment"))
      (list endpoint stamp))))
(define (%expert-domain-annotated-fact text)
  "(%expert-domain-annotated-fact text) Plain triple or domain-claim with all authored metadata."
  (let* ((parts (%expert-domain-sections text)) (triple (%expert-domain-fact (cdar parts) #f))
         (at (assq 'at parts)) (cf (assq 'cf parts)) (source (assq 'source parts)))
    (if at (%expert-domain-window (cdr at)))
    (if (= (length parts) 1) triple
        (list 'domain-claim triple (and at (cdr at))
              (if cf (%expert-domain-confidence (cdr cf)) 1)
              (and source (%expert-domain-source (cdr source)))))))
