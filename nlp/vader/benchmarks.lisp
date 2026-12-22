;;; Finite, informational compiled-VM benchmarks; no machine-speed pass/fail gates.
;;; Run: wdos nlp/vader/benchmarks.lisp
(require "vader.lisp")

(define (%vader-benchmark-sample setup work)
  ; Ten operations per sample reduce millisecond-clock quantization. Setup is
  ; outside the timed interval, including fresh scores for each mutating run.
  (let sample ((i 0) (times '()))
    (if (= i 4)
        (/ (list-ref (sort times <) 1) 10.0)
        (let ((total 0))
          (do ((j 0 (+ j 1))) ((= j 10))
            (setup)
            (let ((start (get-internal-real-time)))
              (work)
              (set! total (+ total (- (get-internal-real-time) start)))))
          (sample (+ i 1) (if (= i 0) times (cons total times)))))))

(define (vader-benchmarks)
  (for-each
    (lambda (size)
      (let ((text (string-append
                    (string-join (map (lambda (i) "good") (iota size)) " ")
                    " but bad"))
            (words (make-vector size "good"))
            (scores #f))
        (vector-set! words (quotient size 2) "but")
        (for-each
          (lambda (benchmark)
            (display
              (format #f "~D words: ~A: ~,1F ms~%"
                size (car benchmark)
                (%vader-benchmark-sample (cadr benchmark) (caddr benchmark)))))
          (list
            (list "tokenize" (lambda () #f) (lambda () (%vader-tokens text)))
            (list "emoji expansion" (lambda () #f) (lambda () (%vader-expand-emojis text)))
            (list "but weighting" (lambda () (set! scores (make-vector size 1.9)))
                  (lambda () (%vader-but! words scores)))
            (list "full scoring" (lambda () #f) (lambda () (vader-polarity-scores text)))))))
    '(256 512 1024)))

(when (main-module?) (vader-benchmarks))
