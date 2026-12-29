;;; Optional wget-style, throttled console progress. No drawing on headless hosts.
;;; Presentation errors disable the view, never suppress errors in the work.
(define bayes-progress (make-parameter #t))

(define (%bayes-progress-text label done total elapsed phase width)
  (let* ((elapsed (max 1 elapsed))
         (percent (if (eq? phase 'done) 100
                      (if (= total 0) 0 (min 99 (quotient (* done 100) total)))))
         (bar-width (min 20 (max 0 (- width 60))))
         (filled (quotient (* percent bar-width) 100))
         (rate (quotient (* done 10000) elapsed)))
    (if (eq? phase 'failed)
        (format #f "~A: Failed (~D/~D)" label done total)
        (string-append
          (format #f "~A: ~D% " label percent)
          (if (= bar-width 0) ""
              (string-append "[" (make-string filled #\=)
                (if (< filled bar-width) ">" "")
                (make-string (max 0 (- bar-width filled 1)) #\space) "] "))
          (format #f "~D/~D ~D.~D/s" done total (quotient rate 10) (remainder rate 10))
          (if (eq? phase 'done) " done"
              (if (= done 0) " ETA --"
                  (format #f " ETA ~Ds"
                    (quotient (* (max 0 (- total done)) elapsed) (* done 1000)))))))))

(define (%bayes-meter-with-view label total clock paint)
  ; Small testable kernel: paint(done,total,elapsed,phase), at most 10 Hz.
  (let ((started #f) (last-paint #f))
    (lambda (done phase)
      (let ((now (clock)))
        (unless started (set! started now))
        (when (or (not last-paint) (not (eq? phase 'working))
                  (>= (- now last-paint) 100))
          (paint label done total (- now started) phase)
          (set! last-paint now))))))

(define (%bayes-progress-row next?)
  (let* ((size (console-size)) (position (console-position))
         (columns (car size)) (rows (cadr size))
         (row (+ (cadr position) (if (or next? (> (car position) 0)) 1 0))))
    (and (> columns 0) (> rows 0)
         (begin
           (when (>= row rows) (console-scroll! 1) (set! row (- rows 1)))
           (set-console-position! 0 row)
           (cons columns row)))))

(define (%bayes-make-meter label total)
  (let ((enabled (and (bayes-progress)
                      (guard (e ((error-object? e) #f))
                        (console-size) (console-position) #t))))
    (%bayes-meter-with-view label total
      (lambda () (if enabled (get-internal-real-time) 0))
      (lambda (label done total elapsed phase)
        (when enabled
          (guard (e ((error-object? e) (set! enabled #f)))
            (let ((line (%bayes-progress-row #f)))
              (when line
                (let* ((width (car line)) (row (cdr line))
                       (text (%bayes-progress-text label done total elapsed phase width)))
                  (console-clear-region! 0 row width 1)
                  (console-write-at! 0 row (substring text 0 (min width (string-length text))))
                  (when (memq phase '(done failed)) (%bayes-progress-row #t))
                  (console-flush))))))))))

(define (%bayes-with-meter label total work)
  (let ((meter (%bayes-make-meter label total)) (used #f) (done 0) (complete #f))
    (dynamic-wind
      (lambda () #f)
      (lambda ()
        (let ((result (work (lambda (n ignored-total)
                              (set! used #t) (set! done n) (meter n 'working)))))
          (set! complete #t)
          result))
      (lambda ()
        (when used (meter (if complete total done) (if complete 'done 'failed)))))))
