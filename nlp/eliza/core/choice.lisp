;;; Declarative choice data only. No UI, input reader, callbacks or evaluation.
(library eliza-choice-data (export eliza-choice-template?))
(define (eliza-choice-template? value)
  "(eliza-choice-template? value) -- identify a choice reply's leading symbol.
This is a shape predicate, not validation; install through the profile/script
validator before rendering or dispatching any option."
  (and (pair? value) (eq? (car value) 'choice)))
(define (%eliza-choice-copy value)
  (append (list 'choice (string-copy (cadr value))
                (map (lambda (option) (map string-copy option)) (caddr value)))
          (if (= (length value) 4) (list (string-copy (cadddr value))) '())))
(define (%eliza-choice-text value)
  ;; Compatibility: ordinary eliza-reply still returns a string. Metadata is
  ;; available separately; no adapter needs to guess it from Markdown.
  (string-append
    (if (= (length value) 4) (string-append (cadddr value) "\n\n") "")
    (cadr value) "\n"
    (string-join
      (let loop ((options (caddr value)) (i 1) (out '()))
        (if (null? options) (reverse out)
            (loop (cdr options) (+ i 1)
              (cons (string-append (number->string i) ". " (caar options)) out)))) "\n")
    "\nChoose a number or type freely; cancel dismisses."))
