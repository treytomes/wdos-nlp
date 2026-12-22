;;; Explicit Phase9 entry; no automatic home, provider, wall clock or domain acquisition.
(require "../../../../nlp/expert/session/init.lisp")
(when (main-module?)
  (let ((s (expert-session-enable-phase9! (expert-session-open))))
    (dynamic-wind (lambda () #f)
      (lambda () (expert-session-run! s (current-input-port) (current-output-port)))
      (lambda () (expert-session-close! s)))))
