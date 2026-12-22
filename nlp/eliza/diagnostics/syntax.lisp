;;; Compatibility aliases to the standard pretty library's DISPLAY-ONLY lexer.
(library eliza-lisp-syntax
  (export eliza-lisp-syntax eliza-trace-syntax))
(require 'pretty)
(define eliza-trace-syntax pretty-syntax)
(define eliza-lisp-syntax eliza-trace-syntax)
