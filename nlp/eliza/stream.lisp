;;; Text-host entry for the extension's persistent REPL; no canvas or datasets.
;;; Loading only imports the existing adapter. Explicit execution starts chat.
(require "app/stream.lisp")
(when (main-module?) (eliza-run))
