;;; Explicit data-only entity IDs. No random source, store, environment or transport.
;;; Compatibility: the pinned MiniScript 2 binary, not an arbitrary FNV host API.
;;; Identity is normalized text, not proof of a real-world entity or collision freedom.

(define (%expert-service-pad text width)
  (string-append (make-string (max 0 (- width (string-length text))) #\0) text))

(define (%expert-service-fixed value digits)
  (let* ((scale (expt 10 digits))
         (n (round (* (exact (abs value)) scale)))
         (text (%expert-service-pad (number->string n) (+ digits 1)))
         (point (- (string-length text) digits)))
    (string-append (if (< value 0) "-" "")
      (substring text 0 point) "." (substring text point (string-length text)))))

(define (%expert-service-trim-scientific text)
  (let loop ((end (string-length text)))
    (cond ((char=? (string-ref text (- end 1)) #\0) (loop (- end 1)))
          ((char=? (string-ref text (- end 1)) #\.) (substring text 0 (- end 1)))
          (else (substring text 0 end)))))

(define (%expert-service-number-text value)
  ;; Pinned binary str: integral doubles have no decimal/exponent; otherwise six
  ;; decimal places in 1e-6..1e10 and shortest scientific text outside it.
  ;; This is independently captured, not inferred from another C++ checkout.
  (let ((x (inexact value)))
    (unless (and (= x x) (<= (abs x) 1.7976931348623157e308))
      (error "service UID number must be finite"))
    (cond
      ((= x (floor x)) (number->string (exact x)))
      ((or (> (abs x) 1e10) (< (abs x) 1e-6))
       ;; Both fixed VMs already expose shortest decimal digits; in this range
       ;; their number->string always uses an exponent. Normalize only the
       ;; redundant decimal and the exponent's sign/two-digit minimum.
       (let* ((parts (string-split (number->string x) #\e))
              (mantissa (%expert-service-trim-scientific (car parts)))
              (exponent (string->number (cadr parts))))
         (string-append mantissa "E" (if (< exponent 0) "-" "+")
           (%expert-service-pad (number->string (abs exponent)) 2))))
      (else
        (let ((s (%expert-service-fixed x 6)))
          (let loop ((end (string-length s)))
            (if (and (> end 1) (char=? (string-ref s (- end 1)) #\0)
                     (not (char=? (string-ref s (- end 2)) #\.)))
                (loop (- end 1))
                (substring s 0 end))))))))

(define (%expert-service-squeeze text)
  ;; Only U+0020 is squeezed: tabs and line breaks are identity data in the
  ;; reference. No accent, punctuation, spelling or geography normalization.
  (string-join (filter (lambda (s) (> (string-length s) 0))
                (string-split (string-downcase text) #\space)) " "))

(define (expert-service-identity parts)
  "Normalized ordered UID identity; 64 scalar parts/4096 total input scalars. Non-text/non-number parts are ignored."
  (let ((values (if (string? parts) (list parts) parts)))
    (unless (and (list? values) (<= (length values) 64))
      (error "service UID parts require a list of at most 64 or text"))
    (let ((size 0))
      (string-join
        (filter (lambda (s) (> (string-length s) 0))
          (map (lambda (value)
            (let ((text (cond ((string? value) value)
                              ((number? value) (%expert-service-number-text value))
                              (else ""))))
              (set! size (+ size (string-length text)))
              (when (> size 4096) (error "service UID identity scalar limit"))
              (%expert-service-squeeze text))) values)) "|"))))

(define (%expert-service-xor-byte a b)
  (let loop ((a a) (b b) (place 1) (out 0))
    (if (= place 256) out
        (loop (quotient a 2) (quotient b 2) (* place 2)
          (+ out (if (= (modulo a 2) (modulo b 2)) 0 place))))))

(define (%expert-service-fnv-byte hash byte)
  (modulo (* (+ (* (quotient hash 256) 256)
                (%expert-service-xor-byte (modulo hash 256) byte)) 16777619)
          4294967296))

(define (%expert-service-fnv text)
  ;; Unsigned UTF-8 octets. Independently observed in the pinned binary:
  ;; its accented/CJK vectors differ from signed-char variants.
  (let ((hash 2166136261))
    (define (byte! b) (set! hash (%expert-service-fnv-byte hash b)))
    (for-each (lambda (ch)
      (let ((cp (char->integer ch)))
        (cond
          ((or (> cp 1114111) (<= 55296 cp 57343))
           (error "service UID invalid Unicode scalar"))
          ((< cp 128) (byte! cp))
          ((< cp 2048)
           (byte! (+ 192 (quotient cp 64))) (byte! (+ 128 (modulo cp 64))))
          ((< cp 65536)
           (byte! (+ 224 (quotient cp 4096)))
           (byte! (+ 128 (modulo (quotient cp 64) 64)))
           (byte! (+ 128 (modulo cp 64))))
          (else
           (byte! (+ 240 (quotient cp 262144)))
           (byte! (+ 128 (modulo (quotient cp 4096) 64)))
           (byte! (+ 128 (modulo (quotient cp 64) 64)))
           (byte! (+ 128 (modulo cp 64))))))) (string->list text))
    hash))

(define (expert-service-uid kind parts)
  "Stable kind-prefixed two-salt FNV-1a UID; empty when kind/identity is empty. Supplied service IDs are not hashed by this API."
  (unless (and (string? kind) (<= (string-length kind) 64))
    (error "service UID kind requires at most 64 scalars"))
  (let* ((identity (expert-service-identity parts))
         (prefix (string-join (string-split (%expert-service-squeeze kind) #\space) "-")))
    (if (or (string=? identity "") (string=? prefix "")) ""
        (string-append prefix "-"
          (%expert-service-pad (number->string (%expert-service-fnv (string-append "1|" identity)) 16) 8)
          (%expert-service-pad (number->string (%expert-service-fnv (string-append "2|" identity)) 16) 8)))))

(define (expert-service-generated-uid? term)
  "Shape recognition only: a nonempty prefix, dash and sixteen lowercase hex digits; no authenticity claim."
  (and (string? term) (<= (string-length term) 81)
    (let ((size (string-length term)))
      (and (>= size 18) (char=? (string-ref term (- size 17)) #\-)
        (every (lambda (ch) (string-search "0123456789abcdef" (string ch)))
          (string->list (substring term (- size 16) size)))))))
