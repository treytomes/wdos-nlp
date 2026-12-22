;;; One line-input path shared by commands and asking; never read/eval user Lisp.
(require "../domain/writer.lisp")
(define (expert-app-read-line port)
  "4096 chars retained; drain oversized lines through newline up to 65536 chars.
Returns eof, oversize, input-limit or a string. input-limit terminates the caller."
  (let loop ((chars '()) (n 0))
    (if (>= n 65536) 'input-limit
        (let ((c (read-char port)))
          (cond ((or (eof-object? c) (char=? c #\newline))
                 (cond ((> n 4096) 'oversize)
                       ((and (= n 0) (eof-object? c)) 'eof)
                       (else (string-trim (list->string (reverse chars))))))
                (else (loop (if (< n 4096) (cons c chars) chars) (+ n 1))))))))
(define (expert-app-ask! input output retries)
  "Explicit whole-fact admission, not guided inference. Caller owns both ports.
Blank, /cancel or EOF stops; invalid answers have at most 1..8 attempts."
  (if (not (and (integer? retries) (<= 1 retries 8))) (error "expert ask retry limit"))
  (let loop ((left retries))
    (display "Fact (.kb), blank or /cancel to stop:\n" output)
    (let ((line (expert-app-read-line input)))
      (cond ((memq line '(eof input-limit)) line)
            ((and (string? line) (or (string=? line "") (string=? line "/cancel"))) 'cancel)
            ((eq? line 'oversize)
             (display "Error: input too long.\n" output)
             (if (> left 1) (loop (- left 1)) 'retry-limit))
            (else
             (if (guard (e (#t #f)) (expert-domain-assert! line) #t)
                 (begin (display "Asserted.\n" output) 'asserted)
                 (begin (display "Error: fact refused; no rollback promised.\n" output)
                        (if (> left 1) (loop (- left 1)) 'retry-limit))))))))
