;;; Optional staging wrapper; shared category lowering is core-owned and UI-free.
(library eliza-category-authoring
  (export eliza-categories->profile eliza-author-set-categories!))
(require "../core/categories.lisp")
(require "model.lisp")

(define (eliza-author-set-categories! stage categories)
  "(eliza-author-set-categories! stage categories) -- atomically translate/validate into staged rules and groups.
Failure preserves the preceding stage and installed registry. Success does not
install/reset anything; ordinary preview/Cancel/install remain separate.
Source categories are not retained in the stage; keep author source separately."
  (%eliza-author-check stage)
  (let ((data (eliza-categories->profile (eliza-author-data stage) categories)))
    (%eliza-author-set-data! stage data))
  (if #f #f))
