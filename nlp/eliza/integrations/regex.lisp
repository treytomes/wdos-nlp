;;; Explicit teaching context, not a boot dependency or a replacement matcher.
(library eliza-regex
  (export make-eliza-regex eliza-regex? eliza-regex-session
          eliza-regex-reply eliza-regex-reply/trace eliza-regex-settings
          eliza-regex-detach! eliza-regex-attach! eliza-regex-release!))
(require "../authoring/regex-preflight.lisp")
(unless (guard (e ((error-object? e) #f))
          (and (procedure? %eliza-match-extension) (procedure? %eliza-render-extension)))
  (error "ELIZA regex: updated core required; start a fresh session"))

(define %eliza-regex-work-limit 2000000)
(define %eliza-regex-preview-owner (make-parameter #f))
(define-record-type <eliza-regex>
  (%eliza-regex-new session profile categories derived report programs busy closed)
  eliza-regex?
  (session eliza-regex-session)
  (profile %eliza-regex-profile)
  (categories %eliza-regex-categories)
  (derived %eliza-regex-derived)
  (report %eliza-regex-report)
  (programs %eliza-regex-programs %eliza-regex-programs!)
  (busy %eliza-regex-busy %eliza-regex-busy!)
  (closed %eliza-regex-closed %eliza-regex-closed!))
(define %eliza-regex-type <eliza-regex>)
(define (%eliza-regex-error message) (error (string-append "ELIZA regex: " message)))
(define (%eliza-regex-get row key) (cdr (assq key row)))

(define (%eliza-regex-derived-profile profile report)
  ;; Valid native placeholders are private scaffolding for the shared engine.
  ;; They are never installed in the registry or exposed as a selectable profile.
  (eliza-validate-profile (%eliza-regex-derived-data (eliza-profile-settings profile) report)))

(define (%eliza-regex-derived-data source report)
  (let* ((data (%eliza-author-owned source))
         (rules (map (lambda (row)
                   (let ((n (%eliza-regex-get (%eliza-regex-get row 'metadata) 'captures)))
                     (list->vector
                       (append (list (%eliza-regex-get row 'id) (%eliza-regex-get row 'priority)
                         (if (= n 0) '("regex") (map (lambda (i) '*) (iota n)))
                         (%eliza-regex-get row 'required) (%eliza-regex-get row 'templates)
                         (%eliza-regex-get row 'memory))
                         (if (%eliza-regex-get row 'topic)
                             (list (%eliza-regex-get row 'topic)) '())))))
                 (%eliza-regex-get report 'categories))))
    (unless (assq 'rules data) (%eliza-regex-error "source profile needs a rules field"))
    (set-cdr! (assq 'rules data) (list->vector rules))
    (if (assq 'initial-choice data) (set-cdr! (assq 'initial-choice data) #f)
        (set! data (append data '((initial-choice . #f)))))
    (eliza-validate-profile data)
    data))

(define (%eliza-regex-reflected row)
  (delete-duplicates
    (filter exact-integer?
      (apply append (append (%eliza-regex-get row 'templates)
        (if (%eliza-regex-get row 'memory) (list (%eliza-regex-get row 'memory)) '()))))))

(define (%eliza-regex-compile report derived)
  ;; Every declaration and aggregate budget was checked before the first emitter.
  (let loop ((rows (%eliza-regex-get report 'categories))
             (rules (vector->list (vector-ref (%eliza-profile-script derived) 0))) (out '()))
    (if (null? rows) (reverse out)
        (let* ((row (car rows))
               (re (regexp-bounded (%eliza-regex-get row 'derived-source)
                     '((source-scalars . 2060) (source-nodes . 4108) (depth . 26)
                       (instructions . 2050) (captures . 32)))))
          (loop (cdr rows) (cdr rules)
                (cons (vector row (car rules) re (%eliza-regex-reflected row) (regexp->string re)) out))))))

(define (%eliza-regex-check context)
  (unless (and (eliza-regex? context) (not (%eliza-regex-closed context))
               (not (%eliza-regex-busy context)))
    (%eliza-regex-error "invalid, busy or released context"))
  (let ((session (eliza-regex-session context)) (profile (%eliza-regex-profile context)))
    (unless (and (eq? profile (eliza-session-profile session))
                 (or (%eliza-profile-current? profile) (eq? context (%eliza-regex-preview-owner)))
                 (eq? (%eliza-script session) (%eliza-profile-script profile))
                 (not (%eliza-response-selector session)))
      (%eliza-regex-error "owner/profile changed; create a fresh teaching context"))))

(define (make-eliza-regex profile categories)
  "(make-eliza-regex profile categories) -- own a fresh independent teaching session and bounded regex declarations.
Protected ORIGINAL/DOCTOR/BASELINE/PARRY profiles refuse. No registry installation,
default switch,input owner,scorer activation or global cache. All validation
precedes compile-once attachment. Use only this adapter to drive its session.
An optional scorer may be explicitly attached to eliza-regex-session."
  (let ((base (%eliza-profile-resolve profile)))
    (when (memq (eliza-profile-id base) '(original doctor baseline parry))
      (%eliza-regex-error "protected profile; use an independent teaching profile"))
    (when (any eliza-choice-template? (vector-ref (%eliza-profile-script base) 2))
      (%eliza-regex-error "choice fallbacks are outside this teaching context"))
    (%eliza-regex-build base categories (make-eliza base))))

(define (%eliza-regex-build base categories session)
    (let* ((owned (%eliza-author-owned categories #t))
           (report (eliza-regex-categories-preflight owned))
           (derived (%eliza-regex-derived-profile base report))
           (programs (%eliza-regex-compile report derived)))
      (%eliza-regex-new session base owned derived report programs #f #f)))

(define (%eliza-regex-capture re match index text)
  ;; Internal capture: present/start/end/raw/tokens/aligned. Absent is not empty.
  (let* ((start (rx-match-start match index)) (end (rx-match-end match index))
         (raw (if start (substring text start end) ""))
         (aligned (or (not start) (= start end)
                      (and (or (= start 0) (char=? (string-ref text (- start 1)) #\space))
                           (or (= end (string-length text)) (char=? (string-ref text end) #\space))
                           (not (char=? (string-ref text start) #\space))
                           (not (char=? (string-ref text (- end 1)) #\space))))))
    (vector (if start #t #f) start end raw
            (if (string=? raw "") '() (string-split raw #\space)) aligned)))

(define (%eliza-regex-evidence row captures)
  (let ((names (%eliza-regex-get (%eliza-regex-get row 'metadata) 'names)))
    (let loop ((rest captures) (index 1) (out '()))
      (if (null? rest) (reverse out)
          (let ((c (car rest)))
            (loop (cdr rest) (+ index 1)
              (cons (list (cons 'index index)
                          (cons 'name (let ((p (find (lambda (p) (= (cdr p) index)) names)))
                                        (and p (car p))))
                          (cons 'present? (vector-ref c 0)) (cons 'start (vector-ref c 1))
                          (cons 'end (vector-ref c 2)) (cons 'text (string-copy (vector-ref c 3)))
                          (cons 'word-aligned? (vector-ref c 5))) out)))))))

(define (%eliza-regex-find entry clauses emit)
  (let ((row (vector-ref entry 0)) (re (vector-ref entry 2)) (reflected (vector-ref entry 3)))
    (let loop ((rest clauses) (number 1))
      (and (pair? rest)
        (let* ((text (string-join (car rest) " ")) (match (regexp-search re text)))
          (if (not match)
              (begin (when emit (emit 'pattern-miss (list (%eliza-regex-get row 'id) number)))
                     (loop (cdr rest) (+ number 1)))
              (let* ((count (%eliza-regex-get (%eliza-regex-get row 'metadata) 'captures))
                     (captures (map (lambda (i) (%eliza-regex-capture re match (+ i 1) text)) (iota count)))
                     (missing (find (lambda (i)
                                  (let ((c (list-ref captures (- i 1))))
                                    (or (not (vector-ref c 0))
                                        (string=? (string-trim (vector-ref c 3)) ""))))
                                (%eliza-regex-get row 'required)))
                     (unaligned (find (lambda (i) (not (vector-ref (list-ref captures (- i 1)) 5))) reflected))
                     (accepted (not (or missing unaligned))))
                (when emit
                  (emit 'regex-match (list (cons 'rule (%eliza-regex-get row 'id))
                    (cons 'clause number) (cons 'normalized-clause text)
                    (cons 'pattern (vector-ref entry 4))
                    (cons 'captures (%eliza-regex-evidence row captures))
                    (cons 'accepted? accepted) (cons 'required-empty missing)
                    (cons 'unaligned-reflection unaligned)))
                  (emit (if accepted 'match 'required-empty)
                    (list (%eliza-regex-get row 'id) (%eliza-regex-get row 'priority) number
                          (%eliza-regex-get row 'derived-source)
                          (map (lambda (c) (list (vector-ref c 3))) captures) (or missing unaligned)))
                  (when unaligned (emit 'failure (list 'unaligned-reflection (%eliza-regex-get row 'id) unaligned))))
                (if accepted captures (loop (cdr rest) (+ number 1))))))))))

(define (%eliza-regex-render template captures emit purpose reflections)
  (let ((size 0) (parts '()))
    (for-each
      (lambda (part)
        (let ((text
          (if (string? part) part
            (let* ((raw? (pair? part)) (index (if raw? (cadr part) part))
                   (capture (list-ref captures (- index 1)))
                   (tokens (vector-ref capture 4))
                   (reflected (if raw? tokens (%eliza-reflect-tokens tokens reflections)))
                   (text (if raw? (vector-ref capture 3) (string-join reflected " "))))
              (when emit (emit (if raw? 'raw-insertion 'insertion)
                                  (list purpose index tokens reflected)))
              text))))
          (set! size (+ size (string-length text)))
          (when (> size 8192) (%eliza-regex-error "rendered output exceeds8192 scalars"))
          (set! parts (cons text parts))))
      template)
    (let ((text (apply string-append (reverse parts))))
      (when emit (emit 'assembled (list purpose template text)))
      text)))

(define (%eliza-regex-input-work context text)
  (let* ((profile (%eliza-regex-profile context)) (script (%eliza-profile-script profile))
         (clauses (%eliza-clauses text (vector-ref script 3))) (scalars 0) (cost 0))
    (for-each (lambda (clause) (set! scalars (+ scalars (string-length (string-join clause " "))))) clauses)
    (when (> scalars 4096) (%eliza-regex-error "normalized input exceeds4096 scalars"))
    ;; Blank/quit retain the native bypass: no matcher or scorer charge.
    (unless (or (null? clauses) (%eliza-quit-clauses? clauses (%eliza-profile-quits profile)))
      (for-each
        (lambda (row)
          (let ((meta (%eliza-regex-get row 'metadata)))
            (set! cost (+ cost (* (+ scalars (length clauses))
              (%eliza-regex-get meta 'instructions) (+ 1 (* 2 (%eliza-regex-get meta 'captures))))))))
        (%eliza-regex-get (%eliza-regex-report context) 'categories))
      (when (> cost %eliza-regex-work-limit) (%eliza-regex-error "turn exceeds2000000 conservative match-work units")))
    cost))

(define (%eliza-regex-pass context text emit)
  (%eliza-regex-check context)
  (unless (%eliza-regex-programs context) (%eliza-regex-error "detached; attach explicitly before replying"))
  (let* ((cost (%eliza-regex-input-work context text))
         (session (eliza-regex-session context)) (work (%eliza-session-copy session))
         (derived (%eliza-regex-derived context)) (entries (%eliza-regex-programs context)))
    (%eliza-set-profile! work derived)
    (%eliza-set-script! work (%eliza-profile-script derived))
    (define (match-hook action . arguments)
      (case action
        ((active) (and (eq? (%eliza-reply-root) work) (eq? (car arguments) work)))
        ((owns) (and (eq? (%eliza-reply-root) work)
                     (find (lambda (e) (eq? (vector-ref e 1) (car arguments))) entries)))
        ((find) (%eliza-regex-find
                  (find (lambda (e) (eq? (vector-ref e 1) (car arguments))) entries)
                  (cadr arguments) (caddr arguments)))))
    (define (render-hook action . arguments)
      (case action
        ((owns) (eq? (%eliza-reply-root) work))
        ((render) (apply %eliza-regex-render arguments))))
    (dynamic-wind
      (lambda () (%eliza-regex-busy! context #t))
      (lambda ()
        (parameterize ((%eliza-reply-root work) (%eliza-match-extension match-hook)
                       (%eliza-render-extension render-hook))
          (when emit (emit 'regex-work (list (cons 'units cost) (cons 'limit %eliza-regex-work-limit))))
          (let ((reply (%eliza-reply-snapshot-pass work text emit)))
            (%eliza-session-publish! session work)
            reply)))
      (lambda () (%eliza-regex-busy! context #f)))))

(define (eliza-regex-reply context text)
  "(eliza-regex-reply context text) -- one transactional shared-engine turn using attached regex categories.
Native normalization,rank/ties,topic/FIFO,rotation,blank/quit and scorer behavior
are retained. Only successful turns publish state. At most4096 normalized scalars,
2000000 conservative match-work units and8192 rendered scalars; no clock/SLA claim."
  (%eliza-regex-pass context text #f))
(define (eliza-regex-reply/trace context text)
  "(eliza-regex-reply/trace context text) -- one actual pass with bounded copied named/span evidence.
No match or score is rerun for inspection. Spans refer to the normalized clause."
  (%eliza-regex-check context)
  (%eliza-reply/trace-pass (eliza-regex-session context) text
    (lambda (session text emit) (%eliza-regex-pass context text emit))))
(define (eliza-regex-settings context)
  "(eliza-regex-settings context) -- copied portable declarations and attachment metadata; no patterns or matching."
  (%eliza-regex-check context)
  (list (cons 'api 1) (cons 'profile (eliza-profile-id (%eliza-regex-profile context)))
        (cons 'version (eliza-profile-version (%eliza-regex-profile context)))
        (cons 'attached? (if (%eliza-regex-programs context) #t #f))
        (cons 'categories (%eliza-author-owned (%eliza-regex-categories context) #t))
        (cons 'work-limit %eliza-regex-work-limit)))
(define (eliza-regex-detach! context)
  "(eliza-regex-detach! context) -- drop derived programs before a portable image; preserve source and session state."
  (%eliza-regex-check context)
  (%eliza-regex-programs! context #f)
  (if #f #f))
(define (eliza-regex-attach! context)
  "(eliza-regex-attach! context) -- explicitly rebuild once from owned sources for the exact current owner revision.
Failure keeps the context detached; repeated attach refuses instead of recompiling."
  (%eliza-regex-check context)
  (when (%eliza-regex-programs context) (%eliza-regex-error "already attached"))
  (let* ((report (eliza-regex-categories-preflight (%eliza-regex-categories context)))
         (programs (%eliza-regex-compile report (%eliza-regex-derived context))))
    (%eliza-regex-programs! context programs))
  (if #f #f))
(define (eliza-regex-release! context)
  "(eliza-regex-release! context) -- drop patterns permanently; no input,registry or other-session effects."
  (unless (and (eliza-regex? context) (not (%eliza-regex-closed context))
               (not (%eliza-regex-busy context)))
    (%eliza-regex-error "invalid, busy or released context"))
  (%eliza-regex-programs! context #f) (%eliza-regex-closed! context #t)
  (if #f #f))
