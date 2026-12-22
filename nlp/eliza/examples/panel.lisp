;;; Finite compiled-console-only demo; no raw owner, model, network or file writes.
;;; Reference datum-replay limits do not support this multi-frame example.
;;; Reserves a top header, drawing on console 3 so line input cannot suppress it.
;;; The Host restores the covered header cells when the finite scope exits.
;;; Explicit wait-frame gives a real page an opportunity to paint before cleanup.
(require "../app/panel.lisp")
(define (eliza-panel-example)
  "(eliza-panel-example) -- show four finite frame updates on the compiled console; restore the reserved header."
  (let ((session (make-eliza)) (panel (make-eliza-panel)))
    (dynamic-wind
      (lambda () (eliza-enable-sentiment! session))
      (lambda ()
        (eliza-panel-update! panel session)
        (wait-frame)
        (for-each
          (lambda (text)
            (eliza-reply session text)
            (eliza-panel-update! panel session)
            (wait-frame))
          '("The book was good." "Today SUX!" "table chair"))
        (if #f #f))
      (lambda () (eliza-panel-close! panel)))))
(when (main-module?) (eliza-panel-example))
