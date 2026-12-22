;;; ELIZA role compatibility only; reusable parser/painter live in console-ui.
(library eliza-markdown (export eliza-markdown-rows))
(require 'console-ui/markdown-rows)
(define (eliza-markdown-rows text width)
  "(eliza-markdown-rows text width) -- adapt standard ui-markdown-rows role names.
Fresh display-only rows; no responder, scoring, evaluation or ownership effects."
  (map (lambda (row)
         (cons (case (car row) ((heading) 'markdown-heading) ((code) 'markdown-code)
                     (else 'eliza-body)) (cdr row)))
       (ui-markdown-rows text width)))
