;;; Movie sentiment classification and two explicit posterior-based estimates.
;;; Class label is original sentiment > 0; zero belongs to the nonpositive class.
;;; Endpoint estimate: 8*P(positive)-4. Mean estimate: posterior-weighted class
;;; mean ratings, learned only from training examples. Neither is a regression
;;; fit or a guarantee of calibrated sentiment intensity.
(require "word-bags.lisp")
(require "multinomial-nb.lisp")
(require "progress.lisp")

(define-record-type <bayes-sentiment-model>
  (%make-bayes-sentiment-model classifier means training-count)
  bayes-sentiment-model?
  (classifier bayes-sentiment-classifier)
  (means %bayes-sentiment-means)
  (training-count bayes-sentiment-training-count))
(define (bayes-sentiment-class-means model) (vector-copy (%bayes-sentiment-means model)))

(define-record-type <bayes-prediction>
  (%make-bayes-prediction bag text positive label endpoint mean)
  bayes-prediction?
  (bag %bayes-prediction-bag)
  (text bayes-prediction-text)
  (positive bayes-prediction-positive-probability)
  (label bayes-prediction-label)
  (endpoint bayes-prediction-endpoint-score)
  (mean bayes-prediction-mean-score))
(define (bayes-prediction-id prediction)
  (let ((bag (%bayes-prediction-bag prediction))) (and bag (bayes-word-bag-id bag))))
(define (bayes-prediction-actual prediction)
  (let ((bag (%bayes-prediction-bag prediction))) (and bag (bayes-word-bag-sentiment bag))))

(define (%bayes-training-bags bags)
  (unless (and (list? bags) (pair? bags) (every bayes-word-bag? bags)
               (every (lambda (bag)
                        (let ((y (bayes-word-bag-sentiment bag)))
                          (and (real? y) (finite? y) (<= -4 y 4)))) bags))
    (error "Bayes sentiment: expected nonempty bags with finite ratings in [-4,4]"))
  bags)
(define (%bayes-train-sentiment bags progress)
  (%bayes-training-bags bags)
  (let* ((rows (map bayes-word-bag-counts bags))
         (labels (map (lambda (bag) (> (bayes-word-bag-sentiment bag) 0)) bags))
         (classifier (%multinomial-nb-fit rows labels '() progress))
         (classes (%nb-classes classifier)) (n (vector-length classes))
         (sums (make-vector n 0.0)) (counts (make-vector n 0)) (means (make-vector n 0.0)))
    (for-each
      (lambda (bag)
        (let* ((y (bayes-word-bag-sentiment bag))
               (c (%nb-class-index classes (> y 0))))
          (vector-set! sums c (+ (vector-ref sums c) y))
          (vector-set! counts c (+ (vector-ref counts c) 1))))
      bags)
    (do ((i 0 (+ i 1))) ((= i n))
      (vector-set! means i (/ (vector-ref sums i) (vector-ref counts i))))
    (%make-bayes-sentiment-model classifier means (length bags))))
(define (bayes-train-sentiment bags)
  "Fit default MultinomialNB to sentiment>0; learn class mean ratings from these bags only."
  (%bayes-train-sentiment bags (lambda (done total) #f)))

(define (%bayes-prediction model bag text counts)
  (unless (bayes-sentiment-model? model) (error "Bayes sentiment: expected a trained sentiment model"))
  (let* ((classifier (bayes-sentiment-classifier model))
         (joint (%nb-joint classifier counts))
         (probabilities (list->vector (map exp (vector->list (%nb-log-probabilities joint)))))
         (classes (%nb-classes classifier))
         (positive-index (%nb-class-index classes #t))
         (positive (if (< positive-index 0) 0.0 (vector-ref probabilities positive-index)))
         (positive (max 0.0 (min 1.0 positive)))
         (mean (let sum ((i 0) (value 0.0))
                 (if (= i (vector-length classes)) value
                     (sum (+ i 1) (+ value (* (vector-ref probabilities i)
                                              (vector-ref (%bayes-sentiment-means model) i))))))))
    (%make-bayes-prediction bag text positive
      (vector-ref classes (%nb-winner joint))
      (- (* 8.0 positive) 4.0) (max -4.0 (min 4.0 mean)))))
(define (%bayes-predict-bags model bags progress)
  (unless (bayes-sentiment-model? model) (error "Bayes sentiment: expected a trained sentiment model"))
  (unless (and (list? bags) (every bayes-word-bag? bags))
    (error "Bayes sentiment: expected a bag list"))
  (let ((total (length bags)))
    (progress 0 total)
    (let loop ((remaining bags) (out '()) (done 0))
      (if (null? remaining) (reverse out)
          (let* ((bag (car remaining))
                 (prediction (%bayes-prediction model bag (bayes-word-bag-text bag)
                               (bayes-word-bag-counts bag))))
            (progress (+ done 1) total)
            (loop (cdr remaining) (cons prediction out) (+ done 1)))))))
(define (bayes-predict-bags model bags)
  "Return linked class probabilities and sentiment estimates, without altering original ratings."
  (%bayes-predict-bags model bags (lambda (done total) #f)))
(define (bayes-predict-sentiment model text)
  "Infer on new text; result has no invented snippet ID or ground-truth rating."
  (unless (bayes-sentiment-model? model) (error "Bayes sentiment: expected a trained sentiment model"))
  (unless (string? text) (error "Bayes sentiment: expected a string"))
  (let ((bag (car (bayes-build-word-bags (list (%make-hutto-movie 1 0.0 text))))))
    (%bayes-prediction model #f text (bayes-word-bag-counts bag))))

(define (bayes-prediction-metrics predictions)
  "Accuracy/Brier and MAE/RMSE for both sentiment estimates; requires known ground truth."
  (unless (and (list? predictions) (pair? predictions) (every bayes-prediction? predictions)
               (every (lambda (p) (bayes-word-bag? (%bayes-prediction-bag p))) predictions))
    (error "Bayes metrics: predictions need known source ratings"))
  (let ((correct 0) (brier 0.0) (endpoint-abs 0.0) (endpoint-square 0.0)
        (mean-abs 0.0) (mean-square 0.0) (n (length predictions)))
    (for-each
      (lambda (p)
        (let* ((y (bayes-prediction-actual p)) (positive? (> y 0))
               (probability-error (- (bayes-prediction-positive-probability p) (if positive? 1.0 0.0)))
               (endpoint-error (- (bayes-prediction-endpoint-score p) y))
               (mean-error (- (bayes-prediction-mean-score p) y)))
          (when (eq? positive? (bayes-prediction-label p)) (set! correct (+ correct 1)))
          (set! brier (+ brier (* probability-error probability-error)))
          (set! endpoint-abs (+ endpoint-abs (abs endpoint-error)))
          (set! endpoint-square (+ endpoint-square (* endpoint-error endpoint-error)))
          (set! mean-abs (+ mean-abs (abs mean-error)))
          (set! mean-square (+ mean-square (* mean-error mean-error)))))
      predictions)
    (alist->hash-table
      (list (cons "count" n) (cons "accuracy" (/ (exact->inexact correct) n))
            (cons "brier" (/ brier n))
            (cons "endpoint-mae" (/ endpoint-abs n)) (cons "endpoint-rmse" (sqrt (/ endpoint-square n)))
            (cons "mean-mae" (/ mean-abs n)) (cons "mean-rmse" (sqrt (/ mean-square n)))))))

(define (%bayes-holdout-split bags)
  ; Deterministic stratified snippet split: every fifth item within each class.
  ; This is not a review-group split; original review IDs are not supplied.
  (%bayes-training-bags bags)
  (let loop ((remaining bags) (negative 0) (positive 0) (train '()) (test '()))
    (if (null? remaining)
        (begin
          (when (or (null? train) (null? test)) (error "Bayes evaluation: not enough bags for held-out split"))
          (vector (reverse train) (reverse test)))
        (let* ((bag (car remaining)) (positive? (> (bayes-word-bag-sentiment bag) 0))
               (index (+ 1 (if positive? positive negative)))
               (held-out? (= (modulo index 5) 0)))
          (loop (cdr remaining) (if positive? negative index) (if positive? index positive)
            (if held-out? train (cons bag train)) (if held-out? (cons bag test) test))))))
(define-record-type <bayes-evaluation>
  (%make-bayes-evaluation model training-count test-count predictions metrics)
  bayes-evaluation?
  (model bayes-evaluation-model) (training-count bayes-evaluation-training-count)
  (test-count bayes-evaluation-test-count) (predictions bayes-evaluation-predictions)
  (metrics bayes-evaluation-metrics))
(define (bayes-evaluate bags)
  "Fit vocabulary, classifier and class means on training snippets only; score held-out snippets."
  (let* ((split (%bayes-holdout-split bags))
         (train (vector-ref split 0)) (test (vector-ref split 1))
         (model (%bayes-with-meter "Training NB" (length train)
                  (lambda (progress) (%bayes-train-sentiment train progress))))
         (predictions (%bayes-with-meter "Evaluating NB" (length test)
                        (lambda (progress) (%bayes-predict-bags model test progress)))))
    (%make-bayes-evaluation model (length train) (length test) predictions
                            (bayes-prediction-metrics predictions))))

(define (%bayes-metrics-view metrics)
  (display
    (table-string '("Metric" "Value")
      (map (lambda (key)
             (list key (if (string=? key "count") (format #f "~9D" (hash-table-ref metrics key))
                           (format #f "~9,4F" (hash-table-ref metrics key)))))
           '("count" "accuracy" "brier" "endpoint-mae" "endpoint-rmse" "mean-mae" "mean-rmse"))
      '(14 9))))

(require "prediction-view.lisp")
