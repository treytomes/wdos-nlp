;;; Optional staged categories. Existing native model owns metadata edits.
(library eliza-regex-authoring
  (export make-eliza-regex-author eliza-regex-author? eliza-regex-author-model
          eliza-regex-author-categories eliza-regex-author-set-categories!
          eliza-regex-author-cancel! eliza-regex-author-validate
          eliza-regex-author-preview eliza-regex-author-install!))
(require "../integrations/regex.lisp")

(define-record-type <eliza-regex-author>
  (%eliza-regex-author-new model baseline categories)
  eliza-regex-author?
  (model eliza-regex-author-model)
  (baseline %eliza-regex-author-baseline)
  (categories %eliza-regex-author-source %eliza-regex-author-source!))
(define %eliza-regex-author-type <eliza-regex-author>)
(define (%eliza-regex-author-check stage)
  (unless (eliza-regex-author? stage) (%eliza-regex-error "expected a regex author stage")))
(define (%eliza-regex-author-data source report)
  (let ((data (%eliza-regex-derived-data source report)))
    (when (memq (cdr (assq 'id data)) '(original doctor baseline parry))
      (%eliza-regex-error "protected profile; author an independent id"))
    (when (any eliza-choice-template? (cdr (assq 'fallbacks data)))
      (%eliza-regex-error "choice fallbacks are outside this teaching context"))
    (let ((requires (assq 'requires data)))
      (unless (memq 'regex-context (cdr requires))
        (set-cdr! requires (append (cdr requires) '(regex-context)))))
    (eliza-validate-profile data)
    (%eliza-author-owned data)))

(define (make-eliza-regex-author source categories)
  "(make-eliza-regex-author profile-or-data categories) -- copied native author model plus portable category source.
Independent ids only. Metadata edits use eliza-regex-author-model; rule edits
must use categories. Initial translated data and source form the Cancel baseline."
  (let* ((owned (%eliza-author-owned categories #t))
         (report (eliza-regex-categories-preflight owned))
         (data (%eliza-regex-author-data
                 (if (eliza-profile? source) (eliza-profile-settings source) source) report)))
    (%eliza-regex-author-new (make-eliza-author data) (%eliza-author-owned owned #t) owned)))

(define (eliza-regex-author-categories stage)
  "(eliza-regex-author-categories stage) -- copied original category source,not translated scaffolding or patterns."
  (%eliza-regex-author-check stage)
  (%eliza-author-owned (%eliza-regex-author-source stage) #t))
(define (eliza-regex-author-set-categories! stage categories)
  "(eliza-regex-author-set-categories! stage categories) -- validate/copy/translate before atomically replacing staged source/rules.
No compilation,registry/session effect or evaluation. Failure preserves both."
  (%eliza-regex-author-check stage)
  (let* ((owned (%eliza-author-owned categories #t))
         (report (eliza-regex-categories-preflight owned))
         (model (eliza-regex-author-model stage))
         (data (%eliza-regex-author-data (eliza-author-data model) report)))
    (%eliza-author-set-data! model data)
    (%eliza-regex-author-source! stage owned))
  (if #f #f))
(define (eliza-regex-author-cancel! stage)
  "(eliza-regex-author-cancel! stage) -- restore initial source/native model; never undo installed revisions."
  (%eliza-regex-author-check stage)
  (let ((source (%eliza-author-owned (%eliza-regex-author-baseline stage) #t)))
    (eliza-author-cancel! (eliza-regex-author-model stage))
    (%eliza-regex-author-source! stage source))
  (if #f #f))
(define (%eliza-regex-author-prepare stage)
  (%eliza-regex-author-check stage)
  (let* ((data (eliza-author-data (eliza-regex-author-model stage)))
         (report (eliza-regex-categories-preflight (%eliza-regex-author-source stage)))
         (derived (%eliza-regex-author-data data report)))
    (unless (equal? data derived)
      (%eliza-regex-error "category scaffold changed; set categories again"))
    (vector (eliza-validate-profile data) report data)))
(define (eliza-regex-author-validate stage)
  "(eliza-regex-author-validate stage) -- all declaration/profile/scaffold checks; no emitter or installation."
  (%eliza-regex-author-prepare stage)
  #t)
(define (eliza-regex-author-preview stage inputs)
  "(eliza-regex-author-preview stage inputs) -- 1..4 traces from one fresh detached context; compile once,never install.
All inputs preflight before any turn; total original input <=8192 scalars.
Native model preview refuses this capability-marked profile. No scorer/input/registry effects."
  (let* ((prepared (%eliza-regex-author-prepare stage))
         (profile (vector-ref prepared 0)) (script (%eliza-profile-script profile))
         (texts (if (string? inputs) (list inputs) inputs)) (total 0)
         (session (%make-eliza (make-hash-table) '() #f #f script profile 0 #f 0 #f #f))
         ;; The public constructor only accepts registered owners.
         (context (%eliza-regex-build profile (%eliza-regex-author-source stage) session)))
    (%eliza-script-list "regex preview inputs" texts 4)
    (when (null? texts) (%eliza-regex-error "preview needs1..4 inputs"))
    (for-each (lambda (text)
                (%eliza-regex-input-work context text)
                (set! total (+ total (string-length text)))
                (when (> total 8192) (%eliza-regex-error "preview exceeds8192 input scalars"))) texts)
    (dynamic-wind (lambda () #f)
      (lambda () (parameterize ((%eliza-regex-preview-owner context))
                   (map (lambda (text) (eliza-regex-reply/trace context text)) texts)))
      (lambda () (eliza-regex-release! context)))))
(define (eliza-regex-author-install! stage)
  "(eliza-regex-author-install! stage) -- validate and compile before native installation; return a fresh attached context.
Native capacity/increasing-version checks apply. Failure preserves stage,registry
and existing sessions. Success stales only this id's old contexts/sessions.
No publication,UI loop or default switch. Ordinary reply/preview refuses the
capability-marked profile; category source remains with this stage/context."
  (let* ((prepared (%eliza-regex-author-prepare stage)) (derived (vector-ref prepared 0))
         (report (vector-ref prepared 1))
         (owned (%eliza-author-owned (%eliza-regex-author-source stage) #t))
         (programs (%eliza-regex-compile report derived))
         (profile (eliza-author-install! (eliza-regex-author-model stage))))
    (%eliza-regex-new (make-eliza profile) profile owned derived report programs #f #f)))
