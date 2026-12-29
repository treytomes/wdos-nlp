;;; Prediction presentation only: no model/record definitions, so this file can
;;; be loaded after the app to refresh its display without invalidating models.
;;; Prediction accessors are supplied by sentiment-model.lisp.
(require "hutto-movies.lisp")
(require "../vader/vader.lisp")

(define (bayes-prediction-vader-score prediction)
  "VADER compound on the original text, multiplied by 4 for a -4..4 comparison scale."
  (* 4.0 (cdr (assq 'compound
                    (vader-polarity-scores (bayes-prediction-text prediction))))))

(define (%bayes-predictions-table predictions limit)
  ; Score only displayed rows; do not add VADER to training or the bag cache.
  (table-string '("ID" "Actual" "P(pos)" "8p-4" "NB mean" "VADER")
    (let head ((ps predictions) (left limit) (out '()))
      (if (or (null? ps) (= left 0)) (reverse out)
          (let ((p (car ps)))
            (head (cdr ps) (- left 1)
              (cons (list (or (bayes-prediction-id p) "-")
                          (if (%bayes-prediction-bag p)
                              (format #f "~9,2F" (bayes-prediction-actual p)) "        -")
                          (format #f "~8,3F" (bayes-prediction-positive-probability p))
                          (format #f "~9,2F" (bayes-prediction-endpoint-score p))
                          (format #f "~9,2F" (bayes-prediction-mean-score p))
                          (format #f "~9,2F" (bayes-prediction-vader-score p))) out)))))
    '(5 9 8 9 9 9)))

(define (bayes-predictions-view predictions . options)
  (let* ((limit (%hutto-movies-limit options))
         (table (%bayes-predictions-table predictions limit)))
    (display "ID: snippet ID; Actual: human rating (-4..4). '-' means unknown.\n")
    (display "P(pos): Naive Bayes probability of positive sentiment (0..1).\n")
    (display "8p-4: 8*P(pos)-4; NB mean: probability-weighted training class ratings.\n")
    (display "VADER: 4*compound, a rule-based score (-4..4), for comparison only.\n")
    (display table)))
