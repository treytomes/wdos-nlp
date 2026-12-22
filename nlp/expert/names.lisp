;;; Adapted with owner authorization from 9af692cc77d756cd12ad51c3f05708090f0cb6ed.
;;; names.lisp -- display names for knowledge-base symbols. Moved here from the
;;; project's common.lisp when its general helpers went into cog-lisp
;;; (cog-lisp specs/22-lisp-expert-libraries.md): these two are the expert
;;; system's own. A library (specs/00-libraries-and-tests.md).



(define (expert-capitalize str)
  "(expert-capitalize str)
str with its first character upper case; the empty string as it is."
  (if (= (string-length str) 0)
      ""
      (string-append (string (char-upcase (string-ref str 0))) (substring str 1 (string-length str)))))

(define (expert-symbol->display-name sym)
  "(expert-symbol->display-name sym)
A kebab-case symbol as a name to show: sample-person becomes Sample Person."
  (string-join (map expert-capitalize (string-split (symbol->string sym) #\-)) " "))
