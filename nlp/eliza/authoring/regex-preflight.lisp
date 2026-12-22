;;; Phase31 prerequisite only: bounded plain regex declaration reports. No adapter/installation.
(library eliza-regex-preflight
  (export eliza-regex-categories-preflight))
(require "categories.lisp")
(require 'regex)

(define %eliza-regex-limits
  '((source-scalars . 2048) (source-nodes . 4096) (depth . 24)
    (instructions . 2048) (captures . 32)))

(define (%eliza-regex-clause-source source)
  ;; The selected adapter will constrain the complete normalized clause.
  ;; Anchors belong inside the search so a short first alternative can fail
  ;; the end constraint and let a longer alternative finish.
  (if (string? source) (string-append "\\A(?:" source ")\\z")
      (list (cons 'seq (append (list 'bos) source (list 'eos))))))

(define (eliza-regex-categories-preflight categories)
  "(eliza-regex-categories-preflight categories) -- pure copied regex category reports,not installation or matching.
Accept the same category fields as word authoring,but pattern is (regex source),
where source is pattern text or a proper list of quoted rx forms. Validate named
templates/required captures using public regex metadata before any program exists.
Per original source:2048 scalars,4096 nodes,depth24,2048 instructions,32 captures.
The selected derived pattern is anchored to one complete normalized clause.
Per profile:64 categories,8192 derived instructions,256 captures,32768 source
scalars,65536 template string scalars,plus existing author-copy bounds.
Reports retain plain original/derived sources,metadata and translated templates,
never compiled patterns,registry/session references or an input owner.
Absent optional groups are planned to insert empty strings; required names refuse
absent/empty matches. This preparatory API does not yet enable regex profiles."
  (let ((owned (%eliza-author-owned categories #t)) (ids '()) (reports '())
        (instructions 0) (captures 0) (source-scalars 0) (template-scalars 0))
    (%eliza-category-list "regex declarations" owned 64)
    (when (null? owned) (%eliza-category-error "regex declarations" "needs1..64 categories"))
    (for-each
      (lambda (category)
        (let* ((declaration (%eliza-category-declaration category))
               (id (vector-ref declaration 0)) (where (symbol->string id))
               (fields (vector-ref declaration 1)) (priority (cadr (assq 'priority fields)))
               (pattern (cadr (assq 'pattern fields))))
          (when (memq id ids) (%eliza-category-error where "duplicate category id"))
          (when (eq? id 'fallback) (%eliza-category-error where "fallback is reserved"))
          (set! ids (cons id ids))
          (unless (and (real? priority) (finite? priority) (<= -1000000 priority 1000000))
            (%eliza-category-error where "invalid priority"))
          (%eliza-category-list where pattern 2)
          (unless (and (= (length pattern) 2) (eq? (car pattern) 'regex))
            (%eliza-category-error where "expected (regex source)"))
          (let* ((source (cadr pattern)) (original (regexp-preflight source %eliza-regex-limits))
                 (derived (%eliza-regex-clause-source source))
                 ;; Two anchors add two instructions; the wrapper has a small
                 ;; fixed source/depth allowance but does not relax original limits.
                 (info (regexp-preflight derived
                   '((source-scalars . 2060) (source-nodes . 4108) (depth . 26)
                     (instructions . 2050) (captures . 32))))
                 (names (cdr (assq 'names info))) (required '()))
            (set! instructions (+ instructions (cdr (assq 'instructions info))))
            (set! captures (+ captures (cdr (assq 'captures info))))
            (set! source-scalars (+ source-scalars (cdr (assq 'source-scalars original))))
            (when (> instructions 8192) (%eliza-category-error where "profile exceeds8192 derived instructions"))
            (when (> captures 256) (%eliza-category-error where "profile exceeds256 captures"))
            (when (> source-scalars 32768) (%eliza-category-error where "profile exceeds32768 source scalars"))
            (define (reference name)
              (%eliza-category-id where name)
              (let ((entry (assq name names)))
                (unless entry (%eliza-category-error where "unknown regex capture name"))
                (cdr entry)))
            (define (template value)
              (%eliza-category-list where value 64)
              (when (null? value) (%eliza-category-error where "template must not be empty"))
              (map (lambda (part)
                     (if (string? part)
                         (begin
                           (set! template-scalars (+ template-scalars (string-length part)))
                           (when (> template-scalars 65536)
                             (%eliza-category-error where "profile exceeds65536 template scalars"))
                           (string-copy part))
                         (begin
                           (%eliza-category-list where part 2)
                           (unless (and (= (length part) 2) (memq (car part) '(capture reflect)))
                             (%eliza-category-error where "expected string,(capture name) or (reflect name)"))
                           (let ((index (reference (cadr part))))
                             (if (eq? (car part) 'reflect) index (list 'capture index))))))
                   value))
            (when (assq 'required fields)
              (let ((values (cdr (assq 'required fields))))
                (%eliza-category-list where values 32)
                (unless (= (length values) (length (delete-duplicates values)))
                  (%eliza-category-error where "duplicate required capture name"))
                (set! required (map reference values))))
            (let ((templates (cdr (assq 'templates fields))) (memory (assq 'memory fields))
                  (topic (assq 'topic fields)))
              (%eliza-category-list where templates 16)
              (when (null? templates) (%eliza-category-error where "needs1..16 templates"))
              (set! reports
                (cons (list (cons 'id id) (cons 'priority priority)
                            (cons 'source source) (cons 'derived-source derived)
                            (cons 'metadata info) (cons 'required required)
                            (cons 'templates (map template templates))
                            (cons 'memory (and memory (template (cadr memory))))
                            (cons 'topic (and topic (%eliza-category-id where (cadr topic)))))
                      reports))))))
      owned)
    (for-each
      (lambda (row)
        (let ((topic (cdr (assq 'topic row))))
          (when topic
            (for-each
              (lambda (other)
                (when (and (eq? topic (cdr (assq 'topic other)))
                           (not (= (cdr (assq 'priority row)) (cdr (assq 'priority other)))))
                  (%eliza-category-error "topic" "decompositions must have equal priority")))
              reports))))
      reports)
    ;; A complete fresh report; no transient regex/program object is retained.
    (list (cons 'categories (reverse reports)) (cons 'instructions instructions)
          (cons 'captures captures) (cons 'source-scalars source-scalars)
          (cons 'template-scalars template-scalars))))
