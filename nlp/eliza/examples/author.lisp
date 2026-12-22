;;; Device-free, finite authoring example. No installation or files by default.
(require "../authoring/model.lisp")
(when (main-module?)
  (let ((stage (make-eliza-author (eliza-profile 'original))))
    (eliza-author-set! stage 'id 'study)
    (eliza-author-set! stage 'version 1)
    ;; ORIGINAL's feel rule is found by identity, not a guessed position.
    (let* ((rules (eliza-author-field stage 'rules))
           (index (find (lambda (i) (eq? (vector-ref (vector-ref rules i) 0) 'feel))
                        (iota (vector-length rules)))))
      (eliza-author-set-rule! stage index 'replies '(("Authored: " 2 ".") ("Practice: " 2 "."))))
    (eliza-author-validate stage)
    (for-each
      (lambda (result)
        (display (cdr (assq 'reply result))) (newline)
        (for-each (lambda (line) (display line) (newline))
                  (eliza-trace-lines (cdr (assq 'trace result)))))
      (eliza-author-preview stage '("I feel my worry" "I feel my worry")))))
