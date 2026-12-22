;;; Finite legacy Lisp family witness; NOT the deferred .kb domain loader.
(require "../../../nlp/expert/init.lisp")

(define (expert-backward-family-example)
  "(expert-backward-family-example)
Resets this VM's KB, explicitly installs the legacy family and prints finite backward answers."
  (expert-reset-kb)
  (expert-reset-rules)
  (expert-load-family-data)
  (let ((base *expert-spo-kb*)
        (children (sort (map (lambda (env) (symbol->string (expert-walk '?child env)))
                             (expert-eval-query '(?child has-parent parent-b) '())) string<?)))
    (unless (equal? children '("child-b1" "child-b2" "child-b3" "child-b4"))
      (error "family answer mismatch"))
    (unless (and (eq? base *expert-spo-kb*) (null? *expert-working-memory*)
                 (eq? (guard (e (#t 'unloaded)) expert-run-inference) 'unloaded))
      (error "backward-only invariant failed"))
    (display "Children of Parent B: ")
    (write children)
    (newline)
    (display "Backward only: forward unloaded; derived facts 0; base unchanged")
    (newline)))

(when (main-module?) (expert-backward-family-example))
