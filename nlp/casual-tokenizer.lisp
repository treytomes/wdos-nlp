;;; casual-tokenizer.lisp -- NLTK 3.9.2 TweetTokenizer / casual_tokenize port.
;;; (casual-tokenize text [preserve-case [reduce-len [strip-handles [match-phone-numbers]]]])
;;; Defaults: #t #f #f #t. Pure string -> list of strings; require is quiet.
;;; NLTK copyright 2001-2025 NLTK Project; authors Christopher Potts, Ewan Klein,
;;; Pierpaolo Pantone, Tom Aarsen. Adapted under Apache-2.0; see LICENSE file.
;;; Regex lookaround and backreferences are implemented explicitly below.
;;; See casual-tokenizer.md for Unicode compatibility limits and test provenance.

(library casual-tokenizer
  (export casual-tokenize casual-reduce-lengthening casual-remove-handles))
(require 'regex)
(require "casual-tokenizer-data.lisp")

(define %casual-patterns (make-vector 8 #f))
(define %casual-entity-re (regexp %casual-entity-source))
(define %casual-emoticon-re (regexp (string-append "(?i)" %casual-emoticon-source)))
(define %casual-word-character-re (regexp %casual-word-source))
(define %casual-case-ignorable-re (regexp %casual-case-ignorable-source))
(define %casual-cased-re (regexp %casual-cased-source))
(define %casual-cp1252
  '#(8364 #f 8218 402 8222 8230 8224 8225 710 8240 352 8249 338 #f 381 #f
     #f 8216 8217 8220 8221 8226 8211 8212 732 8482 353 8250 339 #f 382 376))

(define (%casual-string who text)
  (unless (string? text) (error (string-append who ": expected a string")))
  text)

(define (%casual-digit c base)
  (let ((code (char->integer c)))
    (cond
      ((and (= base 16) (<= 65 code 70)) (+ 10 (- code 65)))
      ((and (= base 16) (<= 97 code 102)) (+ 10 (- code 97)))
      (else
        (let loop ((runs %casual-digit-runs))
          (cond ((null? runs) #f)
                ((<= (caar runs) code (cadar runs)) (modulo (- code (caar runs)) 10))
                (else (loop (cdr runs)))))))))

(define (%casual-entity-number text base)
  ; Python int accepts signs, Unicode decimal digits and interior underscores.
  (let* ((n (string-length text))
         (start (if (and (> n 0) (memv (string-ref text 0) '(#\+ #\-))) 1 0))
         (negative? (and (> n 0) (char=? (string-ref text 0) #\-)))
         (hex-prefix? (and (= base 16) (<= (+ start 2) n)
                           (string-ci=? (substring text start (+ start 2)) "0x")))
         (start (if hex-prefix? (+ start 2) start))
         (start (if (and hex-prefix? (< start n) (char=? (string-ref text start) #\_))
                    (+ start 1) start)))
    (let loop ((i start) (value 0) (digit? #f))
      (if (= i n)
          (and digit? (or (not negative?) (= value 0)) value)
          (let* ((c (string-ref text i)) (d (%casual-digit c base)))
            (cond
              (d (let ((next (+ (* value base) d)))
                   (and (<= next #x10ffff) (loop (+ i 1) next #t))))
              ((and (char=? c #\_) digit? (< (+ i 1) n)
                    (%casual-digit (string-ref text (+ i 1)) base))
               (loop (+ i 1) value #f))
              (else #f)))))))

(define (%casual-entity-value match)
  (let* ((prefix (rx-match-string match 1))
         (hex (rx-match-string match 2))
         (body (rx-match-string match 3))
         (number (if (string=? prefix "")
                     (hash-table-ref/default %casual-entities body #f)
                     (%casual-entity-number body (if (string=? hex "") 10 16))))
         (number (if (and number (<= #x80 number #x9f))
                     (vector-ref %casual-cp1252 (- number #x80)) number)))
    ; wdos uses Unicode scalars: illegal/surrogate references are removed.
    (if (and number (not (<= #xd800 number #xdfff)))
        (string (integer->char number)) "")))

(define (%casual-replace-entities text)
  (let loop ((matches (regexp-search-all %casual-entity-re text)) (start 0) (out '()))
    (if (null? matches)
        (string-join (reverse (cons (substring text start (string-length text)) out)) "")
        (let ((m (car matches)))
          (loop (cdr matches) (rx-match-end m)
            (cons (%casual-entity-value m)
                  (cons (substring text start (rx-match-start m)) out)))))))

(define (%casual-ascii-word? c)
  (let ((n (char->integer c)))
    (or (<= 65 n 90) (<= 97 n 122) (<= 48 n 57) (= n 95))))

(define (%casual-cap-runs text letters?)
  (let* ((chars (list->vector (string->list text))) (n (vector-length chars)))
    (let loop ((i 0) (out '()))
      (if (= i n) (list->string (reverse out))
          (let* ((c (vector-ref chars i))
                 (end (let run ((j (+ i 1)))
                        (if (and (< j n) (char=? c (vector-ref chars j)))
                            (run (+ j 1)) j)))
                 (cap? (if letters? (not (char=? c #\newline))
                            (let ((code (char->integer c)))
                              (not (or (<= 65 code 90) (<= 97 code 122) (<= 48 code 57))))))
                 (count (if cap? (min 3 (- end i)) (- end i))))
            (let emit ((left count) (out out))
              (if (= left 0) (loop end out) (emit (- left 1) (cons c out)))))))))

(define (casual-reduce-lengthening text)
  "Cap runs of repeated characters at three (except newline), like NLTK."
  (%casual-cap-runs (%casual-string "casual-reduce-lengthening" text) #t))

(define (casual-remove-handles text)
  "Replace NLTK-style Twitter handles with spaces; email-like contexts are kept."
  (%casual-string "casual-remove-handles" text)
  (let* ((chars (list->vector (string->list text))) (n (vector-length chars)))
    (let loop ((i 0) (out '()))
      (if (= i n) (list->string (reverse out))
          (let* ((c (vector-ref chars i))
                 (eligible? (and (char=? c #\@)
                                 (or (= i 0)
                                     (let ((prior (vector-ref chars (- i 1))))
                                       (not (or (%casual-ascii-word? prior)
                                                (memv prior '(#\! #\@ #\# #\$ #\% #\& #\*))))))))
                 (count (if eligible?
                            (let name ((j (+ i 1)) (length 0))
                              (if (and (< j n) (< length 15) (%casual-ascii-word? (vector-ref chars j)))
                                  (name (+ j 1) (+ length 1)) length))
                            0))
                 (end (+ i count 1))
                 (remove? (and (> count 0)
                               (or (>= end n) (not (char=? (vector-ref chars end) #\@))))))
            (if remove? (loop end (cons #\space out))
                (loop (+ i 1) (cons c out))))))))

(define (%casual-pattern phones? core? ascii?)
  (let* ((index (+ (if phones? 1 0) (if core? 0 2) (if ascii? 4 0)))
         (saved (vector-ref %casual-patterns index)))
    (if saved saved
        (let* ((rest-source (if ascii? %casual-ascii-rest-source %casual-rest-source))
               (phone-source (if ascii? %casual-ascii-phone-source %casual-phone-source))
               (rest (if phones? (string-append phone-source "|" rest-source) rest-source))
               (source (if core?
                           (string-append %casual-url-source "|(?<domain>" %casual-domain-source ")|" rest)
                           rest))
               (compiled (regexp (string-append "\\A(?i)(?:" source ")"))))
          (vector-set! %casual-patterns index compiled)
          compiled))))

(define (%casual-domain-end chars start end)
  ; NLTK's (?<!@), \b, /? and (?!@), including optional-slash backtracking.
  (let* ((n (vector-length chars))
         (slash? (char=? (vector-ref chars (- end 1)) #\/))
         (base-end (if slash? (- end 1) end))
         (end (if (and slash? (< end n) (char=? (vector-ref chars end) #\@)) base-end end)))
    (and (or (= start 0) (not (char=? (vector-ref chars (- start 1)) #\@)))
         (or (= base-end n)
             (let ((c (vector-ref chars base-end)))
               (not (if (<= (char->integer c) 127) (%casual-ascii-word? c)
                        (regexp-matches? %casual-word-character-re (string c))))))
         (or (= end n) (not (char=? (vector-ref chars end) #\@)))
         end)))

(define (%casual-downcase text)
  ; Python's locale-independent lower has two special cases beyond simple
  ; character mappings: dotted capital I expands, and sigma depends on context.
  (let* ((chars (list->vector (string->list text))) (n (vector-length chars)))
    (if (not (any (lambda (c) (memv (char->integer c) '(304 931))) (vector->list chars)))
        (string-downcase text)
        (let ((cased-next?
                (lambda (start step)
                  (let scan ((i start))
                    (and (<= 0 i) (< i n)
                         (if (regexp-matches? %casual-case-ignorable-re (string (vector-ref chars i)))
                             (scan (+ i step))
                             (regexp-matches? %casual-cased-re (string (vector-ref chars i)))))))))
          (string-join
            (map (lambda (i)
                   (let ((c (vector-ref chars i)))
                     (cond
                       ((= (char->integer c) 304) "i̇")
                       ((and (= (char->integer c) 931)
                             (cased-next? (- i 1) -1) (not (cased-next? (+ i 1) 1))) "ς")
                       (else (string-downcase (string c))))))
                 (iota n))
            "")))))

(define (%casual-tokens text preserve? phones?)
  (let* ((chars (list->vector (string->list text))) (n (vector-length chars))
         (ascii? (every (lambda (c) (<= (char->integer c) 127)) (vector->list chars)))
         (pattern (%casual-pattern phones? #t ascii?)))
    (let loop ((i 0) (out '()))
      (cond
        ((= i n) (reverse out))
        ((memv (char->integer (vector-ref chars i)) %casual-space-codes) (loop (+ i 1) out))
        (else
          (let* ((tail (substring text i n))
                 (m (regexp-search pattern tail))
                 (domain (rx-match-string m 'domain))
                 (domain-end (and domain (%casual-domain-end chars i (+ i (rx-match-end m)))))
                 (match (if (and domain (not domain-end))
                            (regexp-search (%casual-pattern phones? #f ascii?) tail) m))
                 (end (or domain-end (+ i (rx-match-end match))))
                 (token (substring text i end)))
            (unless (and (= (rx-match-start match) 0) (> end i))
              (error "casual-tokenize: internal matcher failed to advance" i
                     (rx-match-start match) end text))
            (loop end
              (cons (if (or preserve? (regexp-search %casual-emoticon-re token))
                        token (%casual-downcase token))
                    out))))))))

(define (casual-tokenize text . options)
  "NLTK-style casual tokens; optional booleans: preserve-case, reduce-len, strip-handles, phones."
  (%casual-string "casual-tokenize" text)
  (unless (and (<= (length options) 4) (every boolean? options))
    (error "casual-tokenize: expected at most four boolean options"))
  (let* ((settings (append options (list-tail '(#t #f #f #t) (length options))))
         (entities (%casual-replace-entities text))
         (handles (if (caddr settings) (casual-remove-handles entities) entities))
         (lengths (if (cadr settings) (casual-reduce-lengthening handles) handles))
         (safe (%casual-cap-runs lengths #f)))
    (%casual-tokens safe (car settings) (cadddr settings))))
