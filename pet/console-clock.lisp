;;; One result per input turn: running?, fast?, elapsed debt, advance once?
;;; Caller resolves safety events, menus and terminal states before this step.
(define (lab-clock running fast debt dt cmd)
  (case cmd
    ((run) (list #t fast 0 #f))
    ((pause) (list #f fast 0 #f))
    ((speed) (list running (not fast) 0 #f))
    ((step) (list #f fast 0 #t))
    (else
      (let* ((elapsed (+ debt (min 250 (max 0 dt))))
             (due (and running (or fast (>= elapsed 1000)))))
        (list running fast (if (and running (not due)) elapsed 0) due)))))
