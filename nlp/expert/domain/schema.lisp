;;; Typed fields remain domain text, including true/false and canonical dates.
(require "reader.lisp")

(define (%expert-domain-type text nested)
  "(%expert-domain-type text nested) Parses primitive, enum and nonnested unique."
  (cond
    ((string-index text #\()
     (let ((call (%expert-domain-call text)))
       (if (or nested (not (string=? (car call) "unique")) (not (= (length (cadr call)) 1)))
           (%expert-domain-error "expected nonnested unique(type)"))
       (list 'unique (%expert-domain-type (caadr call) #t))))
    ((member text '("number" "text" "boolean" "date" "time" "datetime")) (string->symbol text))
    (else
     (let ((values (%expert-domain-scan text "|")))
       (if (any (lambda (s) (or (string=? s "") (string-index s #\"))) values)
           (%expert-domain-error "empty or quoted schema enum"))
       (cons 'enum values)))))

(define (%expert-domain-schema-entry text)
  "(%expert-domain-schema-entry text) Parses exactly two typed fields."
  (let* ((call (%expert-domain-call text)) (name (car call)) (fields (cadr call)))
    (if (not (%expert-domain-name? name #f)) (%expert-domain-error "invalid schema predicate name"))
    (%expert-domain-two fields)
    (cons (string->symbol name) (map (lambda (s) (%expert-domain-type s #f)) fields))))
(define (expert-domain-read-schema filename text)
  "(expert-domain-read-schema filename text) Pure bounded schema reader."
  (%expert-domain-read 'schema filename text %expert-domain-schema-entry))

(define (%expert-domain-leap? year)
  "(%expert-domain-leap? year) Gregorian leap-year rule."
  (and (= (modulo year 4) 0) (or (not (= (modulo year 100) 0)) (= (modulo year 400) 0))))
(define (%expert-domain-date text)
  "(%expert-domain-date text) Canonical valid yyyy-MM-dd to (year month day), else #f."
  (and (string? text) (= (string-length text) 10)
       (char=? (string-ref text 4) #\-) (char=? (string-ref text 7) #\-)
       (every %expert-domain-digit? (string->list (string-append (substring text 0 4) (substring text 5 7) (substring text 8 10))))
       (let ((y (string->number (substring text 0 4))) (m (string->number (substring text 5 7))) (d (string->number (substring text 8 10))))
         (and (> y 0) (>= m 1) (<= m 12) (>= d 1)
              (<= d (if (= m 2) (if (%expert-domain-leap? y) 29 28)
                        (if (memv m '(4 6 9 11)) 30 31)))
              (list y m d)))))
(define (%expert-domain-time? text)
  "(%expert-domain-time? text) Canonical valid HH:mm:ss."
  (and (string? text) (= (string-length text) 8)
       (char=? (string-ref text 2) #\:) (char=? (string-ref text 5) #\:)
       (every %expert-domain-digit? (string->list (string-append (substring text 0 2) (substring text 3 5) (substring text 6 8))))
       (< (string->number (substring text 0 2)) 24)
       (< (string->number (substring text 3 5)) 60)
       (< (string->number (substring text 6 8)) 60)))
(define (%expert-domain-date-loose text)
  "(%expert-domain-date-loose text) Source years-since accepts yyyy-M[-d], absent day means first."
  (and (string? text)
       (let ((parts (string-split (%expert-domain-trim text) #\-)))
         (and (or (= (length parts) 2) (= (length parts) 3))
              (= (string-length (car parts)) 4)
              (every (lambda (s) (and (> (string-length s) 0) (every %expert-domain-digit? (string->list s)))) parts)
              (<= (string-length (cadr parts)) 2)
              (or (= (length parts) 2) (<= (string-length (caddr parts)) 2))
              (%expert-domain-date
                (string-append (car parts) "-"
                  (if (= (string-length (cadr parts)) 1) "0" "") (cadr parts) "-"
                  (if (= (length parts) 2) "01"
                      (string-append (if (= (string-length (caddr parts)) 1) "0" "") (caddr parts)))))))))
(define (%expert-domain-plain-type type)
  "(%expert-domain-plain-type type) Unwraps unique without changing enum."
  (if (and (pair? type) (eq? (car type) 'unique)) (cadr type) type))
(define (%expert-domain-fits? value type variables)
  "(%expert-domain-fits? value type variables) Actual field validation."
  (let ((type (%expert-domain-plain-type type)))
    (cond ((and variables (expert-variable? value)) #t)
          ((pair? type) (and (string? value) (member value (cdr type)) #t))
          ((eq? type 'number) (and (real? value) (= value value) (<= (abs value) 1e100)))
          ((eq? type 'text) (string? value))
          ((eq? type 'boolean) (and (string? value) (member value '("true" "false")) #t))
          ((eq? type 'date) (and (%expert-domain-date value) #t))
          ((eq? type 'time) (%expert-domain-time? value))
          ((eq? type 'datetime)
           (and (string? value) (= (string-length value) 19) (char=? (string-ref value 10) #\space)
                (%expert-domain-date (substring value 0 10)) (%expert-domain-time? (substring value 11 19)) #t))
          (else #f))))
(define (%expert-domain-schema-map document)
  "(%expert-domain-schema-map document) Last schema definition wins, like source."
  (fold (lambda (entry types)
          (cons (cadr entry) (alist-delete (caadr entry) types eq?)))
        '() (caddr document)))
(define (%expert-domain-check-triple! types triple variables)
  "(%expert-domain-check-triple! types triple variables)
Unknown predicates permitted; concrete fields must fit."
  (let ((type (assoc (cadr triple) types)))
    (if type
        (begin
          (if (not (%expert-domain-fits? (car triple) (cadr type) variables))
              (%expert-domain-error (string-append (symbol->string (cadr triple)) ": subject fails schema")))
          (if (not (%expert-domain-fits? (caddr triple) (caddr type) variables))
              (%expert-domain-error (string-append (symbol->string (cadr triple)) ": object fails schema")))))))
(define (expert-domain-unique-clash? types held incoming)
  "(expert-domain-unique-clash? types held incoming)
Claims are (triple written-at). Unique compares exact written-at identity, NOT interval overlap."
  (let* ((a (car held)) (b (car incoming)) (type (assoc (cadr b) types)))
    (and type (eq? (cadr a) (cadr b)) (equal? (cadr held) (cadr incoming))
         (or (and (pair? (cadr type)) (eq? (caadr type) 'unique)
                  (%expert-domain-same-value? (caddr a) (caddr b)) (not (%expert-domain-same-value? (car a) (car b))))
             (and (pair? (caddr type)) (eq? (car (caddr type)) 'unique)
                  (%expert-domain-same-value? (car a) (car b)) (not (%expert-domain-same-value? (caddr a) (caddr b))))))))
(define (%expert-domain-same-value? a b)
  "(%expert-domain-same-value? a b) Source temporal identity compares scalar numbers by value and text by spelling."
  (cond ((and (real? a) (real? b)) (= a b))
        ((and (string? a) (string? b)) (string=? a b))
        (else #f)))
(define (%expert-domain-check-unique! types facts triple)
  "(%expert-domain-check-unique! types facts triple) Untimed Phase 2b claims share absent at."
  (if (any (lambda (held) (expert-domain-unique-clash? types (list held #f) (list triple #f))) facts)
      (%expert-domain-error (string-append (symbol->string (cadr triple)) ": unique field clash"))))
