;;; Finite, explicit research comparison. No screen, input loop, files or VADER.
(require "../profiles/doctor-memory.lisp")
(define (eliza-historical-memory-example)
  "(eliza-historical-memory-example) -- finite FIFO/periodic/LIMIT/raw-replay comparison."
  (let ((inputs '("my notebook here" "table" "chair" "lamp")))
    (for-each
      (lambda (id)
        (let ((session (make-eliza id)))
          (display "Ordinary profile: ") (display id) (newline)
          (for-each (lambda (text)
                      (display "YOU> ") (display text) (newline)
                      (display "ELIZA> ") (display (eliza-reply session text)) (newline)) inputs)))
      '(original doctor))
    (for-each
      (lambda (storage)
        (let* ((policy (map (lambda (p) (if (eq? (car p) 'storage) (cons 'storage storage) p))
                            eliza-doctor-memory-policy))
               (study (make-eliza-memory-study 'doctor policy)))
          (display "Research policy: ") (display storage) (newline)
          (for-each
            (lambda (text)
              (let ((result (eliza-memory-study-reply/trace study text)))
                (display "YOU> ") (display text) (newline)
                (display "ELIZA> ") (display (cdr (assq 'reply result))) (newline)
                (display "State> ") (write (eliza-memory-study-state study)) (newline)))
            inputs)))
      '(rendered raw-replay)))
  (display "Source-backed memory study; not an executed CTSS/Nolan conformance test.") (newline))
(when (main-module?) (eliza-historical-memory-example))
