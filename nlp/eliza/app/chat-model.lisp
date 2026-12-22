;;; Compatibility composition: existing imports keep all state/action APIs.
;;; Data-only/serialization consumers can require chat-state.lisp directly.
;;; Neither path acquires a renderer/input owner or executes commands on import.
;; A compatible restored image already contains these procedures and canonical
;; model types, while its fresh worker may have an empty transient require cache.
(unless (guard (e ((error-object? e) #f)) (procedure? make-eliza-chat))
  (require "chat-state.lisp"))
(unless (guard (e ((error-object? e) #f)) (procedure? eliza-chat-submit!))
  (require "chat-actions.lisp"))
