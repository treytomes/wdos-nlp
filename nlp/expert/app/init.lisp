;;; Optional offline application, singleton global KB, no actions on import.
(require "reports.lisp")
(require "input.lisp")
(require "../domain/explanation.lisp")

;; Lazy imports must use this module's location, not a later caller's active
;; file (which may now be in the independent tests/expert tree).
(define %expert-app-forward-path
  (string-append (string-join (reverse (cdr (reverse (string-split (current-load-path) #\/)))) "/")
                 "/../domain/forward.lisp"))

(define %expert-app-help
  "Expert: one KB per VM; no automatic inference or save.
/help /quit /facts /rules /summary
/assert FACT /retract FACT /query GOAL /explain GOAL /missing GOAL /ask
/date YYYY-MM-DD /run-inference /load DIRECTORY /save NEW-DIRECTORY
/load-facts PATH /load-rules PATH /load-schema PATH
/save-facts NEW-PATH /save-rules NEW-PATH /save-schema NEW-PATH
Paths may be enclosed in double quotes. /retract removes all claims for a triple.
Saves refuse existing output; fresh writes are not atomic/durable publication.
")
(define (%expert-app-path text)
  (let ((n (string-length text)))
    (if (= n 0) (error "missing path"))
    (if (char=? (string-ref text 0) #\")
        (if (and (> n 1) (char=? (string-ref text (- n 1)) #\"))
            (substring text 1 (- n 1)) (error "unclosed path"))
        text)))
(define (%expert-app-summary)
  (expert-report-summary (length *expert-spo-kb*) (length *expert-working-memory*)
                         (length *expert-rules*) (length (%expert-domain-live-claims))))
(define (%expert-app-solutions question selected)
  "Present only user-written question variables, not internal fresh bindings."
  (let* ((parts (%expert-domain-sections question))
         (goal (%expert-domain-body (cdar parts) 0)) (at (assq 'at parts))
         (vars (append (expert-query-variables goal)
                       (if (and at (%expert-domain-name? (cdr at) #t))
                           (list (string->symbol (cdr at))) '()))))
    (map (lambda (env)
           (cons (cons 'cf (expert-env-cf env))
                 (map (lambda (var) (cons var (expert-walk var env))) vars))) selected)))
(define (%expert-app-command line date input output)
  "Returns (next-date status); command text is validated data, never evaluated."
  (let* ((split (string-index line #\space))
         (command (if split (substring line 0 split) line))
         (argument (if split (string-trim (substring line (+ split 1) (string-length line))) ""))
         (next date) (status 'continue))
    (cond
      ((member command '("/help" "/quit" "/facts" "/rules" "/summary" "/ask" "/run-inference"))
       (if (not (string=? argument "")) (error "unexpected argument"))
       (cond
         ((string=? command "/help") (display %expert-app-help output))
         ((string=? command "/quit") (set! status 'quit))
         ((string=? command "/facts") (expert-write-report (expert-report-facts (%expert-domain-live-claims)) output))
         ((string=? command "/rules") (expert-write-report (expert-report-rules *expert-rules*) output))
         ((string=? command "/summary") (display (%expert-app-summary) output))
         ((string=? command "/ask")
          (let ((answer (expert-app-ask! input output 3)))
            (if (memq answer '(eof input-limit)) (set! status answer))))
         (else
          ;; Requiring forward is still explicit, and never happens at app import.
           (require %expert-app-forward-path)
          (expert-domain-run-inference! date)
          (display (%expert-app-summary) output))))
      ((string=? command "/date")
       (if (not (%expert-domain-date argument)) (error "invalid date"))
       (set! next argument) (display "Date set (explicit calendar).\n" output))
      ((string=? command "/assert")
       (expert-domain-assert! argument) (display "Asserted.\n" output))
      ((string=? command "/retract")
       (let* ((doc (expert-domain-read-facts "<retract>" argument)) (entries (caddr doc)))
         (if (not (= (length entries) 1)) (error "retract requires one fact"))
         (let* ((claim (%expert-domain-claim (cadar entries))) (triple (car claim)))
           (if (or (cadr claim) (cadddr claim) (not (= (caddr claim) 1)))
               (error "retract accepts only an unannotated triple"))
           (%expert-domain-check-triple! *expert-domain-schema* triple #f)
           (apply expert-retract-fact triple)
           ;; Sidecars must not revive if the triple is later reasserted.
           (set! *expert-domain-claims*
             (filter (lambda (held) (not (%expert-domain-value=? triple (car held)))) *expert-domain-claims*))
           (display "Retracted triple (all authored claims).\n" output))))
      ((member command '("/query" "/explain"))
       (let ((selected (expert-domain-query argument date)))
         (expert-write-report (expert-report-solutions (%expert-app-solutions argument selected)) output)
         (if (string=? command "/explain")
             (expert-write-report
               (expert-report-proofs (expert-plain-term (expert-domain-prove argument date selected))) output))))
      ((string=? command "/missing")
       (expert-write-report (expert-report-missing (expert-domain-missing-facts argument date)) output))
      ((string=? command "/load") (expert-domain-load! (%expert-app-path argument)) (display "Loaded; inference not run.\n" output))
      ((string=? command "/save") (expert-domain-save! (%expert-app-path argument)) (display "Saved fresh domain; not atomic/durable publication.\n" output))
      ((member command '("/load-facts" "/load-rules" "/load-schema" "/save-facts" "/save-rules" "/save-schema"))
       (let ((kind (cond ((string-suffix? "facts" command) 'facts)
                         ((string-suffix? "rules" command) 'rules) (else 'schema))))
         (if (string-prefix? "/load-" command)
             (begin (expert-domain-load-component! kind (%expert-app-path argument))
                    (display "Loaded component; inference not run.\n" output))
             (begin (expert-domain-save-component! kind (%expert-app-path argument))
                    (display "Saved new component; partial output possible on failure.\n" output)))))
      (else (display "Error: unknown command; /help.\n" output)))
    (list next status)))
(define (expert-app-run input output . dates)
  "Finite (128 commands) singleton-KB REPL. Injected ports remain caller-owned.
As-of defaults to #f (no implicit clock); commands and asks use the SAME reader."
  (let ((initial (if (null? dates) #f (car dates))))
    (if (and initial (not (%expert-domain-date initial))) (error "invalid initial date"))
    (display %expert-app-help output)
    (let loop ((date initial) (left 128))
      (if (= left 0) (begin (display "Stopped: command limit.\n" output) 'command-limit)
          (let ((line (expert-app-read-line input)))
            (cond ((memq line '(eof input-limit))
                   (display (if (eq? line 'eof) "Bye: EOF.\n" "Stopped: input drain limit.\n") output) line)
                  ((eq? line 'oversize) (display "Error: input too long.\n" output) (loop date (- left 1)))
                  ((string=? line "") (loop date (- left 1)))
                  (else
                   (let ((result
                          (guard (e (#t
                                     (display "Error: command refused; state/output may be partial (no rollback).\n" output)
                                     (list date 'continue)))
                            (%expert-app-command line date input output))))
                     (if (eq? (cadr result) 'continue) (loop (car result) (- left 1))
                         (begin (display "Bye.\n" output) (cadr result)))))))))))
(when (main-module?) (expert-app-run (current-input-port) (current-output-port)))
