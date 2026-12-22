;;; Optional backward-only package. Quiet import; no domain/data installation.
(require "backward-chaining.lisp")
(require "names.lisp")
(require "data.lisp")

;;; Explicit directory/file execution starts the optional app; imports stay backward-only.
(when (main-module?)
  (require "app/init.lisp")
  (expert-app-run (current-input-port) (current-output-port)))
