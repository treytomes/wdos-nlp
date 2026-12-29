;;; Prepare an independent products bag cache, then score a supplied NB model.
;;; Product labels NEVER fit vocabulary, priors, coefficients or class means.
(require "hutto-products.lisp")
(require "word-bags-cache.lisp")
(require "sentiment-model.lisp")

(define bayes-products-cache-path
  (string-append hutto-movies-data-directory "/product-word-bags.bags"))
(define *bayes-products-word-bags* '())
(define *bayes-products-evaluation* #f)

(define (bayes-products-prepare)
  "Download/reuse the verified products TSV and build/load its separate frequency-bag cache."
  (hutto-products-download hutto-products-default-path)
  (let* ((products (hutto-products-read hutto-products-default-path))
         (bags (%bayes-cache-or-build products bayes-products-cache-path '()
                 %hutto-products-sha256 %bayes-build-word-bags)))
    (set! *bayes-products-word-bags* bags)
    bags))
(define (bayes-products-step . options)
  "Prepare products once and print a bounded ID/rating/count preview."
  (let ((limit (%hutto-movies-limit options)))
    (bayes-products-prepare)
    (display "Prepared hutto_products: 3708 snippets; separate source-bound bag cache.\n")
    (bayes-word-bags-view *bayes-products-word-bags* limit)))

(define-record-type <bayes-products-evaluation>
  (%make-bayes-products-evaluation model predictions metrics positive nonpositive unknown total)
  bayes-products-evaluation?
  (model bayes-products-evaluation-model)
  (predictions bayes-products-evaluation-predictions)
  (metrics bayes-products-evaluation-metrics)
  (positive bayes-products-evaluation-positive-count)
  (nonpositive bayes-products-evaluation-nonpositive-count)
  (unknown bayes-products-evaluation-unknown-tokens)
  (total bayes-products-evaluation-total-tokens))

(define (%bayes-score-products model bags)
  (unless (bayes-sentiment-model? model) (error "Products evaluation: supply a trained sentiment model"))
  (unless (and (list? bags) (pair? bags)
               (every (lambda (bag) (and (bayes-word-bag? bag)
                                        (hutto-product? (bayes-word-bag-movie bag)))) bags))
    (error "Products evaluation: expected product bags with original review_snippet IDs"))
  (let* ((predictions (%bayes-with-meter "Scoring products" (length bags)
                        (lambda (progress) (%bayes-predict-bags model bags progress))))
         (metrics (bayes-prediction-metrics predictions))
         (positive 0) (nonpositive 0) (unknown 0) (total 0)
         (index (%nb-index (bayes-sentiment-classifier model))))
    (for-each
      (lambda (bag)
        (if (> (bayes-word-bag-sentiment bag) 0)
            (set! positive (+ positive 1)) (set! nonpositive (+ nonpositive 1)))
        (hash-table-walk (bayes-word-bag-counts bag)
          (lambda (term count)
            (set! total (+ total count))
            (when (< (hash-table-ref/default index term -1) 0) (set! unknown (+ unknown count))))))
      bags)
    (%make-bayes-products-evaluation model predictions metrics positive nonpositive unknown total)))
(define (bayes-products-evaluate model . options)
  "Score products with the supplied model, without retraining it; show predictions and metrics."
  (unless (bayes-sentiment-model? model) (error "Products evaluation: supply a trained sentiment model"))
  (let* ((limit (%hutto-movies-limit options))
         (bags (bayes-products-prepare))
         (evaluation (%bayes-score-products model bags))
         (positive (bayes-products-evaluation-positive-count evaluation))
         (negative (bayes-products-evaluation-nonpositive-count evaluation))
         (unknown (bayes-products-evaluation-unknown-tokens evaluation))
         (total (bayes-products-evaluation-total-tokens evaluation)))
    (set! *bayes-products-evaluation* evaluation)
    (display (format #f "Supplied NB model: ~D training examples; products scored without refitting.~%"
      (bayes-sentiment-training-count model)))
    (display (format #f "Products: ~D positive / ~D nonpositive; majority baseline ~,4F.~%"
      positive negative (/ (exact->inexact (max positive negative)) (+ positive negative))))
    (display (format #f "Unseen movie-vocabulary tokens: ~D/~D (~,2F%).~%"
      unknown total (if (= total 0) 0.0 (/ (* 100.0 unknown) total))))
    (bayes-predictions-view (bayes-products-evaluation-predictions evaluation) limit)
    (%bayes-metrics-view (bayes-products-evaluation-metrics evaluation))))
