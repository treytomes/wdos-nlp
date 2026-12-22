;;; From the project root: (load "nlp/vader/tests.lisp")
(require "vader.lisp")
(require "fixtures.lisp")

; The direct CLI has no custom host runner to enforce fixture coverage.
(let ((manifest
        (call-with-input-file "sources.json"
          (lambda (port)
            (json-read
              (let loop ((lines '()))
                (let ((line (read-line port)))
                  (if (eof-object? line)
                      (string-join (reverse lines) "\n")
                      (loop (cons line lines))))))))))
  (unless (and (>= (length %vader-fixtures) 1145)
               (= (length %vader-fixtures) (hash-table-ref manifest "fixtures"))
               (= (length %vader-rounding-fixtures)
                  (hash-table-ref (hash-table-ref manifest "coverage") "rounding_cases"))
               (= (length %vader-rounding-fixtures) 20))
    (error "VADER fixture coverage does not match sources.json")))

(define %vader-check-count 0)
(define (%vader-check condition label)
  (unless condition (error "VADER test failed" label))
  (set! %vader-check-count (+ %vader-check-count 1)))

(for-each
  (lambda (fixture)
    (let ((actual (vader-polarity-scores (car fixture))))
      (for-each
        (lambda (i)
          (let* ((key (list-ref '(neg neu pos compound) i))
                 (got (cdr (assq key actual)))
                 (expected (list-ref fixture (+ i 1))))
            (%vader-check (< (abs (- got expected)) 0.0000001)
              (format #f "~S ~A: expected ~A, got ~A"
                (car fixture) key expected got))))
        '(0 1 2 3))))
  %vader-fixtures)

(for-each
  (lambda (fixture)
    (%vader-check
      (< (abs (- (%vader-round (car fixture) (cadr fixture)) (caddr fixture))) 0.0000001)
      (format #f "Python decimal rounding: ~S" fixture)))
  %vader-rounding-fixtures)

; Exercise the public classifier at exact rounded +/-0.05 boundaries.
; A synthetic word isolates classification from lexicon/tokenization rules.
(dynamic-wind
  (lambda () #f)
  (lambda ()
    (for-each
      (lambda (pair)
        (let* ((target (car pair))
               (v (/ (* (sqrt 15.0) target) (sqrt (- 1.0 (* target target))))))
          (hash-table-set! %vader-lexicon "threshold-fixture" v)
          (%vader-check
            (= (cdr (assq 'compound (vader-polarity-scores "threshold-fixture"))) target)
            "rounded compound boundary")
          (%vader-check (eq? (vader-sentiment "threshold-fixture") (cadr pair))
            "classification boundary")))
      '((0.0499 neutral) (0.05 positive) (0.0501 positive)
        (-0.0499 neutral) (-0.05 negative) (-0.0501 negative))))
  (lambda () (hash-table-delete! %vader-lexicon "threshold-fixture")))

(%vader-check (eq? (vader-sentiment "great") 'positive) "positive classification")
(%vader-check (eq? (vader-sentiment "awful") 'negative) "negative classification")
(%vader-check (eq? (vader-sentiment "table") 'neutral) "neutral classification")
(%vader-check (eq? (vader-sentiment "") 'neutral) "empty classification")
(for-each
  (lambda (bad)
    (%vader-check
      (guard (e (#t #t)) (vader-polarity-scores bad) #f) "reject non-string"))
  (list #f 42 '() 'good))
(let ((text (string-copy "very GOOD!!!")))
  (vader-polarity-scores text)
  (%vader-check (string=? text "very GOOD!!!") "do not mutate input"))
(%vader-check
  (equal? (vader-polarity-scores "good") (vader-polarity-scores "good"))
  "repeatable calls")

; Every call owns both its outer list and its score pairs, including empty text.
(for-each
  (lambda (text)
    (let* ((first (vader-polarity-scores text))
           (second (vader-polarity-scores text))
           (expected (map (lambda (entry) (cons (car entry) (cdr entry))) second)))
      (%vader-check (not (eq? first second)) "fresh result list")
      (for-each
        (lambda (key)
          (%vader-check (not (eq? (assq key first) (assq key second)))
            "fresh score pair")
          (set-cdr! (assq key first) 99.0)
          (%vader-check (equal? expected (vader-polarity-scores text))
            "caller mutation must not affect later scores"))
        '(neg neu pos compound))
      (set-cdr! first '())
      (%vader-check (equal? expected (vader-polarity-scores text))
        "caller mutation must not affect later result lists")))
  '("" " \t\n " "table" "good"))

; The loader reports the original row number and never accepts invalid values.
(for-each
  (lambda (row)
    (let ((message
            (guard (e (#t (error-object-message e)))
              (%vader-read-table-port "broken.tsv" #t
                (open-input-string (string-append "good\t1.9\n\n" row "\n")))
              "")))
      (%vader-check (%vader-contains? message "broken.tsv:3:")
        "malformed numeric row has filename and line number")))
  '("bad" "bad\t" "\t1.0" "bad\tgarbage" "bad\t+nan.0" "bad\t+inf.0"
    "bad\t1/2" "bad\t3+0i" "bad\t4.1" "bad\t-4.1"))
(for-each
  (lambda (row)
    (%vader-check
      (guard (e (#t (%vader-contains? (error-object-message e) "emoji.tsv:1:")))
        (%vader-read-table-port "emoji.tsv" #f (open-input-string row))
        #f)
      "malformed emoji row has filename and line number"))
  '("😀" "😀\t" "\tdescription"))
(let ((table (%vader-read-table-port "valid.tsv" #t
               (open-input-string "\r\nlow\t-4\nhigh\t4\r\nword\t1.9\textra\nword\t0\n"))))
  (%vader-check (= (hash-table-ref table "low") -4.0) "lower valence limit")
  (%vader-check (= (hash-table-ref table "high") 4.0) "CRLF numeric input")
  (%vader-check (= (hash-table-ref table "word") 0.0) "last duplicate wins"))
(let ((table (%vader-read-table-port "emoji.tsv" #f
               (open-input-string "😀\tfirst\textra\r\n😀\tsecond\r\n"))))
  (%vader-check (string=? (hash-table-ref table "😀") "second")
    "emoji CRLF and last duplicate wins"))

; Independent, intentionally quadratic oracle for upstream's mutating first-
; equal-score behavior. Compare intermediate vectors, not just rounded totals.
(define (%vader-but-oracle! words sentiments)
  (let ((n (vector-length words)))
    (let search ((i 0))
      (when (< i n)
        (if (string=? (vector-ref words i) "but")
            (do ((j 0 (+ j 1))) ((= j n))
              (let ((score (vector-ref sentiments j)))
                (let first ((k 0))
                  (if (= (vector-ref sentiments k) score)
                      (vector-set! sentiments k
                        (* score (cond ((< k i) 0.5) ((> k i) 1.5) (else 1.0))))
                      (first (+ k 1))))))
            (search (+ i 1)))))))

(for-each
  (lambda (seed)
    (let* ((n (+ 32 (* seed 4)))
           (words (make-vector n "word"))
           (scores (make-vector n 0.0))
           (state (+ seed 1)))
      (do ((i 0 (+ i 1))) ((= i n))
        (set! state (modulo (* state 48271) 2147483647))
        (vector-set! scores i
          (list-ref '(0.0 1.9 -1.9 0.95 -0.95 3.8 -3.8 2.85 -2.85) (modulo state 9))))
      ; Includes first/last "but", repeated "but", and no "but".
      (when (< seed 16) (vector-set! words (modulo (* seed 7) n) "but"))
      (when (< seed 8) (vector-set! words (- n 1) "but"))
      (let ((expected (list->vector (vector->list scores))))
        (%vader-but-oracle! words expected)
        (%vader-but! words scores)
        (%vader-check (equal? scores expected) "but weighting matches mutating oracle"))))
  (iota 17))
(for-each
  (lambda (value)
    (let ((words (make-vector 512 "good"))
          (scores (make-vector 512 value))
          (expected (make-vector 512 value)))
      (vector-set! words 256 "but")
      (%vader-but-oracle! words expected)
      (%vader-but! words scores)
      (%vader-check (equal? scores expected) "long repeated-score but weighting")))
  '(1.9 -1.9 0.0))

(let ((neutral (string-join (map (lambda (i) "table") (iota 1024)) " "))
      (positive (string-join (map (lambda (i) "good") (iota 512)) " "))
      (emoji (string-join (map (lambda (i) "😁") (iota 256)) " ")))
  (%vader-check (= (cdr (assq 'neu (vader-polarity-scores neutral))) 1.0)
    "long neutral input")
  (%vader-check (> (cdr (assq 'compound (vader-polarity-scores positive))) 0.99)
    "long positive input")
  (%vader-check (eq? (vader-sentiment emoji) 'positive) "long emoji input"))

(%vader-check
  (string=? (with-output-to-string (lambda () (load "demo.lisp"))) "")
  "loading the demo defines it without printing")

(display (format #f "VADER: ~D checks passed (~D upstream fixtures).~%"
  %vader-check-count (length %vader-fixtures)))
