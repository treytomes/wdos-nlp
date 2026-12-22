;;; Explicit USER-ONLY = command. This is real Lisp, not a sandbox or policy rule.
;;; No automatic evaluation on import; no returned objects retained in chat.
(library eliza-explicit-evaluation
  (export eliza-read-evaluation eliza-evaluate-datum eliza-evaluate-input))
(require 'pretty)
(define (eliza-read-evaluation source)
  "(eliza-read-evaluation source) -- parse exactly one datum after a leading =.
Source1..4096 scalars, = must be the FIRST character. Reject empty/trailing forms
before evaluating anything. Close the string port on success/error/unwind."
  (unless (and (string? source) (<= 1 (string-length source) 4096)
               (char=? (string-ref source 0) #\=))
    (error "ELIZA Lisp: expected = followed by one expression"))
  (let ((port (open-input-string (substring source 1))))
    (dynamic-wind (lambda () #f)
      (lambda ()
        (let ((datum (read port)))
          (when (eof-object? datum) (error "ELIZA Lisp: missing expression"))
          (unless (eof-object? (read port)) (error "ELIZA Lisp: expected exactly one expression"))
          datum))
      (lambda () (close-input-port port)))))

(define (%eliza-evaluation-printable! value)
  ;; Bound FORMAT traversal, not execution. Acyclic shared values are fine.
  ;; Do not clone opaque resources or keep them as image/UI authority.
  (let ((nodes 2048) (scalars 0))
    (define (text! text)
      (set! scalars (+ scalars (string-length text)))
      (when (> scalars 4096) (error "ELIZA Lisp: result too large to format")))
    (define (visit value path depth)
      (set! nodes (- nodes 1))
      (when (or (< nodes 0) (> depth 32)) (error "ELIZA Lisp: result too deep/large to format"))
      (cond
        ((string? value) (text! value))
        ((symbol? value) (text! (symbol->string value)))
        ((number? value) (text! (number->string value)))
        ((or (pair? value) (vector? value) (hash-table? value) (%record-inspect value))
         (when (memq value path) (error "ELIZA Lisp: cyclic result cannot be pretty-printed"))
         (let ((path (cons value path)))
           (cond
             ((pair? value)
              (visit (car value) path (+ depth 1)) (visit (cdr value) path depth))
             ((vector? value)
              (when (> (vector-length value) nodes) (error "ELIZA Lisp: result too large to format"))
              (do ((i 0 (+ i 1))) ((= i (vector-length value)))
                (visit (vector-ref value i) path (+ depth 1))))
             ((hash-table? value)
              (when (> (* 2 (hash-table-size value)) nodes) (error "ELIZA Lisp: result too large to format"))
              (for-each (lambda (key) (visit key path (+ depth 1))
                            (visit (hash-table-ref value key) path (+ depth 1)))
                        (hash-table-keys value)))
             (else
              (let ((slots (%record-inspect value)))
                ;; Type records print opaquely; ordinary records expose value
                ;; fields. The type itself is metadata, not a value traversal.
                (when (vector-ref slots 0)
                  (when (> (vector-length slots) nodes) (error "ELIZA Lisp: result too large to format"))
                  (do ((i 1 (+ i 1))) ((= i (vector-length slots)))
                    (visit (vector-ref slots i) path (+ depth 1)))))))))))
    (visit value '() 0)))

(define (eliza-evaluate-datum datum)
  "(eliza-evaluate-datum datum) -- eval ONCE at the real VM's top level and format
with pretty-string. Has normal session capabilities/effects, not a sandbox.
Bound formatting to2048 nodes/depth32/4096 value-string scalars/8192 output.
Cycles/oversized results refuse AFTER evaluation; effects are not rolled back.
Multiple values are labeled; returned objects are never stored by this function."
  (let* ((values (call-with-values (lambda () (eval datum)) (lambda values values)))
         (text
           (cond
             ((null? values) "#<no values>")
             ((null? (cdr values))
              (%eliza-evaluation-printable! (car values))
              (pretty-string (car values)))
             (else
              (when (> (length values) 16) (error "ELIZA Lisp: too many values to format"))
              (string-append "Values:\n"
                (string-join
                  (map (lambda (value) (%eliza-evaluation-printable! value) (pretty-string value)) values) "\n"))))))
    (when (> (string-length text) 8192) (error "ELIZA Lisp: formatted result exceeds8192 scalars"))
    text))
(define (eliza-evaluate-input source)
  "(eliza-evaluate-input source) -- parse a USER-requested = expression and eval
once, returning pretty text. Never call this on profile output, Markdown, a
choice's canonical input or retrieved data. No ELIZA/VADER processing."
  (eliza-evaluate-datum (eliza-read-evaluation source)))
