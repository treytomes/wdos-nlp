;;; Optional detached editing helpers. Author source now lives in profiles/*.lisp.
(library eliza-profile-categories
  (export eliza-baseline-categories eliza-workshop-categories
          eliza-profile-category-data eliza-profile-category-block))
(require "categories.lisp")
(require "../profiles/baseline.lisp")
(require "../profiles/workshop.lisp")

(define eliza-baseline-categories
  (%eliza-author-owned
    (filter (lambda (category) (memq (cadr category) '(want need feel)))
            (cdr (assq 'rules eliza-baseline-category-source)))))
(define eliza-workshop-categories
  (%eliza-author-owned
    (filter (lambda (category) (memq (cadr category) '(goal stuck)))
            (cdr (assq 'rules eliza-workshop-category-source)))))

(define (eliza-profile-category-block source categories)
  "(eliza-profile-category-block source categories) -- copied translated rules; no installation."
  (cdr (assq 'rules (eliza-categories->profile source categories))))

(define (eliza-profile-category-data source categories)
  "(eliza-profile-category-data source categories) -- replace only existing named rules,retaining order and all other settings.
Detached author data only. Categories must name existing rules; choices,decompositions,
delegation and fallback settings outside the selected block remain verbatim."
  (let* ((data (%eliza-author-owned
                 (if (eliza-profile? source) (eliza-profile-settings source) source)))
         (old (cdr (assq 'rules data)))
         (translated (eliza-categories->profile data categories))
         (rules (cdr (assq 'rules translated)))
         (ids (map (lambda (rule) (vector-ref rule 0)) (vector->list old))))
    (for-each (lambda (rule)
                (unless (memq (vector-ref rule 0) ids)
                  (error "ELIZA profile categories: replacement id is missing")))
              (vector->list rules))
    (set-cdr! (assq 'rules data)
      (list->vector
        (map (lambda (rule)
               (or (find (lambda (new) (eq? (vector-ref new 0) (vector-ref rule 0)))
                         (vector->list rules)) rule))
             (vector->list old))))
    (set-cdr! (assq 'groups data) (cdr (assq 'groups translated)))
    (eliza-validate-profile data)
    data))
