;;; Bounded category lowering over the existing word matcher. No regex/eval/UI.
(library eliza-categories
  (export eliza-categories->profile eliza-categories-profile-data))
(require "profile.lisp")
(require "data.lisp")

(define (%eliza-category-error where message)
  (error (string-append "ELIZA category: " where ": " message)))

(define (%eliza-category-list where value limit)
  (%eliza-script-list (string-append "category " where) value limit))

(define (%eliza-category-id where value)
  (unless (and (symbol? value) (<= 1 (string-length (symbol->string value)) 128)
               (not (string-search (symbol->string value) (string (integer->char 0)))))
    (%eliza-category-error where "expected a symbol name of1..128 scalars"))
  value)

(define (%eliza-category-declaration category)
  ;; Shared field grammar for word translation and optional regex preflight.
  (%eliza-category-list "declaration" category 9)
  (unless (and (>= (length category) 2) (eq? (car category) 'category))
    (%eliza-category-error "declaration" "expected (category id fields ...)"))
  (let* ((id (%eliza-category-id "id" (cadr category))) (where (symbol->string id))
         (fields '()))
    (for-each
      (lambda (field)
        (%eliza-category-list where field 65)
        (unless (and (pair? field) (memq (car field)
                      '(priority pattern templates required memory topic)))
          (%eliza-category-error where "unknown/invalid field"))
        (when (assq (car field) fields) (%eliza-category-error where "duplicate field"))
        (when (and (memq (car field) '(priority pattern memory topic))
                   (not (= (length field) 2)))
          (%eliza-category-error where "field needs exactly one value"))
        (set! fields (cons field fields)))
      (cddr category))
    (unless (every (lambda (key) (assq key fields)) '(priority pattern templates))
      (%eliza-category-error where "missing priority/pattern/templates field"))
    (vector id fields)))

(define (eliza-categories->profile source categories)
  "(eliza-categories->profile profile-or-data categories) -- translate quoted word categories into owned profile data.
Each category has id,priority,pattern(words ...),templates and optional required/
memory/topic fields. Atoms: literal word,(alt words ...),(group existing-name),(* word),(+ word),or
(capture name atom) naming an alternative/wildcard. Templates use strings,
(capture name) for normalized raw insertion and (reflect name) for reflection.
One category becomes one legacy rule; alternatives become private synonym groups.
Existing groups retain their ids/capture positions. Native choice/delegate reply
templates retain full ordinary validation; they are inert data,not evaluated code.
Validate the entire detached profile before returning. No installation,selection,
session effects,reader/eval,regex import or executable category macro.
See docs/eliza/PHASE31.md for grammar,bounds,required-capture and generated-id semantics."
  (let* ((data (%eliza-author-owned
                 (if (eliza-profile? source) (eliza-profile-settings source) source)))
         (owned (%eliza-author-owned categories))
         (group-entry (assq 'groups data)) (rule-entry (assq 'rules data))
         (groups (if group-entry (cdr group-entry) '()))
         (new-groups '()) (rules '()) (ids '()))
    (%eliza-author-fields-check data)
    (unless (and group-entry rule-entry)
      (%eliza-category-error "profile" "requires rules and groups fields"))
    (%eliza-category-list "groups" groups 64)
    (%eliza-category-list "declarations" owned 64)
    (when (null? owned) (%eliza-category-error "declarations" "needs1..64 categories"))
    (let categories-loop ((remaining owned) (category-index 1))
      (unless (null? remaining)
        (let* ((declaration (%eliza-category-declaration (car remaining)))
               (names '()) (fields (vector-ref declaration 1))
               (captures 0) (nonempty '()) (pattern '()))
          (let* ((id (vector-ref declaration 0))
                 (where (symbol->string id)))
            (when (memq id ids) (%eliza-category-error where "duplicate category id"))
            (set! ids (cons id ids))
            (let* ((form (cadr (assq 'pattern fields)))
                   (priority (cadr (assq 'priority fields))))
              (%eliza-category-list where form 33)
              (unless (and (pair? form) (eq? (car form) 'words) (pair? (cdr form)))
                (%eliza-category-error where "pattern must be (words atom ...); regex is not yet supported"))
              (let atoms-loop ((atoms (cdr form)) (atom-index 1))
                (unless (null? atoms)
                  (let ((atom (car atoms)) (name #f) (translated #f))
                    (when (pair? atom)
                      (%eliza-category-list where atom 129)
                      (when (eq? (car atom) 'capture)
                        (unless (= (length atom) 3)
                          (%eliza-category-error where "capture needs name and one atom"))
                        (set! name (%eliza-category-id where (cadr atom)))
                        (when (assq name names) (%eliza-category-error where "duplicate capture name"))
                        (set! atom (caddr atom))))
                    (cond
                      ((string? atom)
                       (when name (%eliza-category-error where "name only wildcard/alternative captures"))
                       (set! translated atom))
                      ((pair? atom)
                       (%eliza-category-list where atom 129)
                       (cond
                         ((and (= (length atom) 2) (memq (car atom) '(* +))
                               (eq? (cadr atom) 'word))
                          (set! translated '*)
                          (set! captures (+ captures 1))
                          (when (eq? (car atom) '+) (set! nonempty (cons captures nonempty))))
                          ((and (eq? (car atom) 'alt) (pair? (cdr atom)))
                          (unless (every string? (cdr atom))
                            (%eliza-category-error where "alternatives must be literal words"))
                          (unless (= (length (delete-duplicates (cdr atom))) (length (cdr atom)))
                            (%eliza-category-error where "duplicate alternative word"))
                          (let ((group-id (string->symbol
                                  (string-append "%eliza-category-" (number->string category-index)
                                                 "-" (number->string atom-index)))))
                            (let ((existing (or (assq group-id groups) (assq group-id new-groups))))
                              (if existing
                                  (unless (equal? (cdr existing) (cdr atom))
                                    (%eliza-category-error where "generated synonym group id collision"))
                                  (set! new-groups (cons (cons group-id (cdr atom)) new-groups))))
                            (when (> (+ (length groups) (length new-groups)) 64)
                              (%eliza-category-error where "translation exceeds64 groups"))
                            (set! translated (list '@ group-id))
                             (set! captures (+ captures 1))))
                          ((and (= (length atom) 2) (eq? (car atom) 'group))
                           (%eliza-category-id where (cadr atom))
                           (unless (assq (cadr atom) groups)
                             (%eliza-category-error where "unknown synonym group"))
                           (set! translated (list '@ (cadr atom)))
                           (set! captures (+ captures 1)))
                         (else (%eliza-category-error where "unsupported word atom"))))
                      (else (%eliza-category-error where "expected literal/wildcard/alternative atom")))
                    (when name (set! names (cons (cons name captures) names)))
                    (set! pattern (cons translated pattern)))
                  (atoms-loop (cdr atoms) (+ atom-index 1))))
              (define (reference name)
                (%eliza-category-id where name)
                (let ((entry (assq name names)))
                  (unless entry (%eliza-category-error where "unknown capture name"))
                  (cdr entry)))
              (define (template value)
                (%eliza-category-list where value 64)
                (when (null? value) (%eliza-category-error where "template must not be empty"))
                (if (or (eliza-choice-template? value) (%eliza-delegate? value))
                    value
                    (map (lambda (part)
                       (if (string? part) part
                           (begin
                             (%eliza-category-list where part 2)
                             (unless (and (= (length part) 2) (memq (car part) '(capture reflect)))
                               (%eliza-category-error where "expected string,(capture name) or (reflect name)"))
                             (let ((index (reference (cadr part))))
                               (if (eq? (car part) 'reflect) index (list 'capture index))))))
                      value)))
              (let ((required (and (assq 'required fields) (cdr (assq 'required fields))))
                    (templates (cdr (assq 'templates fields)))
                    (memory (assq 'memory fields)) (topic (assq 'topic fields)))
                (when required
                  (%eliza-category-list where required 32)
                  (unless (= (length required) (length (delete-duplicates required)))
                    (%eliza-category-error where "duplicate required capture name"))
                  (for-each (lambda (name)
                              (let ((index (reference name)))
                                (unless (memv index nonempty) (set! nonempty (cons index nonempty)))))
                            required))
                (%eliza-category-list where templates 16)
                (when (null? templates) (%eliza-category-error where "needs1..16 templates"))
                (let ((rule (vector id priority (reverse pattern) (reverse nonempty)
                                    (map template templates) (and memory (template (cadr memory))))))
                  (when topic
                    (set! rule (list->vector (append (vector->list rule)
                                      (list (%eliza-category-id where (cadr topic)))))))
                  (set! rules (cons rule rules))))))
        (categories-loop (cdr remaining) (+ category-index 1)))))
    (set-cdr! rule-entry (list->vector (reverse rules)))
    (set-cdr! group-entry (append groups (reverse new-groups)))
    ;; Legacy word/template/profile validation supplies final aggregate limits.
    (eliza-validate-profile data)
    (%eliza-author-owned data)))

(define (eliza-categories-profile-data source)
  "(eliza-categories-profile-data source) -- lower a quoted profile whose rules field contains categories.
Return validated owned native profile data; no registration,matching or runtime
regex cache. Category declaration order,reply rotation,choices and memory remain
ordinary engine policy. Registration is an explicit separate operation."
  ;; Bound the outer list before assq; malformed/cyclic declarations must not scan forever.
  (%eliza-author-fields-check source)
  (let ((entry (and (pair? source) (assq 'rules source))))
    (unless entry (%eliza-category-error "profile" "requires rules field"))
    (eliza-categories->profile source (cdr entry))))
