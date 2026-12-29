;;; Offline NLTK comparison tests. Run: wdos nlp/casual-tokenizer-tests.lisp
(require "casual-tokenizer.lisp")
(require "casual-tokenizer-fixtures.lisp")
(unless (= (length %casual-fixtures) 1116)
  (error "Casual tokenizer: incomplete NLTK fixture corpus"))
(define %casual-test-count 0)
(define (%casual-check condition label)
  (unless condition (error "Casual tokenizer test failed" label))
  (set! %casual-test-count (+ %casual-test-count 1)))
(for-each
  (lambda (fixture)
    (let ((actual (apply casual-tokenize (cons (car fixture) (cadr fixture)))))
      (%casual-check (equal? actual (caddr fixture))
        (format #f "~S options ~S: expected ~S, got ~S"
          (car fixture) (cadr fixture) (caddr fixture) actual))))
  %casual-fixtures)
(for-each
  (lambda (text)
    (%casual-check (guard (e (#t #t)) (casual-tokenize text) #f) "reject non-string"))
  (list #f 42 '() 'hello))
(for-each
  (lambda (options)
    (%casual-check
      (guard (e (#t #t)) (apply casual-tokenize (cons "hello" options)) #f)
      "reject invalid options"))
  '((1) (#t "no") (#t #f #f #f #t)))
(let ((text (string-copy "@Alice &amp; coooool :-D")))
  (casual-tokenize text #f #t #t #t)
  (%casual-check (string=? text "@Alice &amp; coooool :-D") "input is not mutated"))
(%casual-check (equal? (casual-tokenize "Hello :-)") (casual-tokenize "Hello :-)" #t #f #f #t))
  "defaults")
(%casual-check (string=? (casual-reduce-lengthening "cooooool") "coool") "lengthening helper")
(%casual-check (string=? (casual-remove-handles "@Alice: hello") " : hello") "handle helper")
(display (format #f "Casual tokenizer: ~D checks passed (~D NLTK fixtures).~%"
  %casual-test-count (length %casual-fixtures)))
