;;; Explicit composition for a beginner's REAL REPL/retained-chat round trip.
;;; No shared default model, automatic code evaluation, VADER or I/O on import.
(library eliza-wdos-teacher
  (export make-wdos-lisp-teacher wdos-lisp-teacher))
(require "chat.lisp")
(require "../diagnostics/trace.lisp")
(require "../profiles/wdos-lisp.lisp")

(define (make-wdos-lisp-teacher)
  "(make-wdos-lisp-teacher) -- return a fresh named-profile chat model, without running a view.
Assign it explicitly, e.g. (define teacher (make-wdos-lisp-teacher)). Its history,
draft and independent session survive closing/reopening the view while that
binding exists. Enable profile-rule tracing, not evaluation of lesson input.
VADER is off unless the caller explicitly enables it."
  (let ((model (make-eliza-chat (make-eliza 'wdos-lisp))))
    (eliza-chat-set-tracing! model #t)
    model))

(define (wdos-lisp-teacher model)
  "(wdos-lisp-teacher model) -- reattach an explicitly retained model to the existing compiled chat.
Escape returns to the real REPL. Evaluate forms there, then call this again.
Continue is a debugger restart, not top-level exit; abort unwinds the view and
leaves a globally retained model intact. Never nest this inside another view.
No reset, scoring, code evaluation, shared default session or automatic save.
Explicit profile/tracing/sentiment choices are retained; aggregate panel is off."
  (eliza-chat-resume! model #f))
