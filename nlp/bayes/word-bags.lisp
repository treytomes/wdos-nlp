;;; Sparse frequency bags using NLTK-style casual tokens, not binary presence.
;;; Each bag retains its original movie record: ID, text, sentiment stay aligned.
;;; Default tokenization preserves case, punctuation and stop words. Optional
;;; booleans have casual-tokenize's order/defaults. No stemming/POS/labels/model.
(require "hutto-movies.lisp")
(require "../casual-tokenizer.lisp")

(define-record-type <bayes-word-bag>
  (%make-bayes-word-bag movie counts)
  bayes-word-bag?
  (movie bayes-word-bag-movie)
  (counts bayes-word-bag-counts))

(define (bayes-word-bag-id bag)
  (hutto-movie-id (bayes-word-bag-movie bag)))
(define (bayes-word-bag-text bag)
  (hutto-movie-text (bayes-word-bag-movie bag)))
(define (bayes-word-bag-sentiment bag)
  (hutto-movie-sentiment (bayes-word-bag-movie bag)))
(define (bayes-word-bag-count bag token)
  "Frequency of a token; absent tokens have count zero."
  (unless (string? token) (error "bayes-word-bag-count: expected a token string"))
  (hash-table-ref/default (bayes-word-bag-counts bag) token 0))
(define (bayes-word-bag-total bag)
  "Total token occurrences, including repetitions and retained punctuation."
  (fold + 0 (hash-table-values (bayes-word-bag-counts bag))))
(define (bayes-word-bag-terms bag)
  "Distinct token strings in deterministic sorted order."
  (sort (hash-table-keys (bayes-word-bag-counts bag)) string<?))

(define (%bayes-word-bag-options options)
  (unless (and (<= (length options) 4) (every boolean? options))
    (error "Bayes word bags: expected at most four casual-tokenizer boolean options"))
  options)

(define (%bayes-build-word-bags movies options progress)
  (%bayes-word-bag-options options)
  (unless (and (list? movies) (every hutto-movie? movies))
    (error "Bayes word bags: expected a list of original movie records"))
  (let ((total (length movies)))
    (progress 0 total)
    (let loop ((remaining movies) (out '()) (done 0))
      (if (null? remaining) (reverse out)
          (let* ((movie (car remaining))
                 (counts (make-hash-table))
                 (tokens (apply casual-tokenize (cons (hutto-movie-text movie) options)))
                 (next (+ done 1)))
            (for-each
              (lambda (token)
                (hash-table-set! counts token (+ 1 (hash-table-ref/default counts token 0))))
              tokens)
            (progress next total)
            (loop (cdr remaining) (cons (%make-bayes-word-bag movie counts) out) next))))))

(define (bayes-build-word-bags movies . tokenizer-options)
  "Return one linked frequency bag per movie, in input order. Pure; no output."
  (%bayes-build-word-bags movies tokenizer-options (lambda (done total) #f)))

(define (%bayes-word-bags-table bags limit)
  (table-string '("ID" "Sentiment" "Tokens" "Unique")
    (let head ((remaining bags) (left limit) (out '()))
      (if (or (= left 0) (null? remaining)) (reverse out)
          (let ((bag (car remaining)))
            (head (cdr remaining) (- left 1)
              (cons
                (list (bayes-word-bag-id bag)
                      (format #f "~9,2F" (bayes-word-bag-sentiment bag))
                      (format #f "~6D" (bayes-word-bag-total bag))
                      (format #f "~6D" (hash-table-count (bayes-word-bag-counts bag))))
                out)))))
    '(5 9 6 6)))

(define (bayes-word-bags-view bags . options)
  "Print bag count and a bounded table of IDs, ratings, token totals and unique terms."
  (unless (and (list? bags) (every bayes-word-bag? bags))
    (error "bayes-word-bags-view: expected word bags"))
  (let* ((limit (%hutto-movies-limit options))
         (table (%bayes-word-bags-table bags limit)))
    (display (format #f "Word bags: ~D (casual-tokenize frequency counts)~%" (length bags)))
    (display table)))
