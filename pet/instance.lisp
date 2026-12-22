;;; M1 ephemeral editable domains; public Expert APIs only, no model/world mutation.
(require "physiology.lisp")
(require "../nlp/expert/session/network.lisp")
(require 'file-data)

;; Capture the module's source path once, never resolve relative to a later caller.
(define %pet-instance-template-directory
  (string-append
    (string-join (reverse (cdr (reverse (string-split (current-load-path) #\/)))) "/")
    "/domain/v1"))
(define %pet-instance-counter 0)
(define %pet-instance-kinds '(schema rules facts))
(define %pet-instance-reserved
  '(hunger energy hunger-threshold energy-threshold hunger-release energy-release
    prior-hungry prior-exhausted))
(define %pet-instance-derived
  '(hungry exhausted feeding-opportunity resting-opportunity goal))
(define %pet-instance-clock '(has-time add-hours add-days now clock))
(define %pet-instance-required-schema
  (string-append
    "hunger(text,unique(number))\nenergy(text,unique(number))\n"
    "hunger-threshold(text,unique(number))\nenergy-threshold(text,unique(number))\n"
    "hunger-release(text,unique(number))\nenergy-release(text,unique(number))\n"
    "prior-hungry(text,boolean)\nprior-exhausted(text,boolean)\n"
    "observes-food(text,text)\nobserves-bed(text,text)\n"
    "hungry(text,boolean)\nexhausted(text,boolean)\n"
    "feeding-opportunity(text,text)\nresting-opportunity(text,text)\ngoal(text,feed|rest)\n"))
(define-record-type <pet-instance>
  (%pet-instance-new model session directory docs texts files status)
  %pet-instance?
  (model %pet-instance-model)
  (session %pet-instance-session)
  (directory %pet-instance-directory %pet-instance-directory!)
  (docs %pet-instance-docs %pet-instance-docs!)
  (texts %pet-instance-texts %pet-instance-texts!)
  (files %pet-instance-files %pet-instance-files!)
  (status %pet-instance-status %pet-instance-status!))

(define (%pet-instance-check i . diagnostic)
  (unless (and (%pet-instance? i) (not (eq? (%pet-instance-status i) 'closed)))
    (error "pet instance is closed or invalid"))
  (when (and (eq? (%pet-instance-status i) 'quarantined)
             (or (null? diagnostic) (not (car diagnostic))))
    (error "pet instance quarantined; close and use a fresh VM")))
(define (pet-instance-model i)
  "Copy initial model data even when dirty/quarantined; closed instances refuse.
Pure physiology does not implicitly publish observations into this M1 context."
  (%pet-instance-check i #t) (pet-model-state (%pet-instance-model i)))
(define (pet-instance-domain i)
  "Copy the ephemeral virtual domain path, not stable identity or persistence data."
  (%pet-instance-check i #t) (string-copy (%pet-instance-directory i)))
(define (%pet-instance-path i kind)
  (string-append (%pet-instance-directory i) "/" (symbol->string kind) ".kb"))
(define (%pet-instance-read kind path text)
  (case kind
    ((schema) (expert-domain-read-schema path text))
    ((rules) (expert-domain-read-rules path text))
    ((facts) (expert-domain-read-facts path text))))
(define (%pet-instance-claim value)
  ;; Public parsed-document data shape, not a private Expert procedure.
  (if (and (pair? value) (eq? (car value) 'domain-claim))
      (cdr value) (list value #f 1 #f)))
(define (%pet-instance-facts model)
  (let* ((s (pet-model-state model)) (id (%pet-get s 'identity))
         (traits (%pet-get s 'traits)))
    ;; Construct parsed data, then use the canonical public writer. No source surgery.
    (let ((values
      (list (list id 'hunger (%pet-get s 'hunger)) (list id 'energy (%pet-get s 'energy))
        (list id 'hunger-threshold (%pet-get traits 'hunger-entry))
        (list id 'energy-threshold (%pet-get traits 'energy-entry))
        (list id 'hunger-release (- (%pet-get traits 'hunger-entry) 100))
        (list id 'energy-release (+ (%pet-get traits 'energy-entry) 100))
        (list id 'prior-hungry "false") (list id 'prior-exhausted "false"))))
      (let ((n 0))
        (list 'facts "<pet-initial>"
          (map (lambda (value) (set! n (+ n 1)) (list n value)) values))))))
(define (%pet-instance-text-bound text)
  (unless (and (string? text) (<= (string-length text) 16384)
               (<= (bytevector-length (string->utf8 text)) 16384))
    (error "pet instance component text limit")))
(define (%pet-instance-clock? term)
  (and (pair? term)
    (or (eq? (car term) 'domain-years-since)
        (and (pair? (cdr term)) (memq (cadr term) %pet-instance-clock))
        (%pet-instance-clock? (car term)) (%pet-instance-clock? (cdr term)))))
(define (%pet-instance-canonical-size document writer)
  ;; Public canonical writers emit one newline-terminated entry at a time.
  ;; Staging has already checked the whole candidate. Validate/write each unique
  ;; entry in a singleton document and sum lengths, counting duplicates normally.
  ;; Cache only sizes, scoped to this calculation, never accepted mutable state.
  ;; This avoids allocating/reparsing a64Ki canonical document just to refuse it.
  (let* ((entries (caddr document))
         (unique (delete-duplicates (map cadr entries))))
    ;; Singleton validation has overhead. Keep the original full writer for
    ;; ordinary distinct-entry domains; use the cache only when it halves work.
    (if (> (* 2 (length unique)) (length entries)) (string-length (writer document))
      (let ((cache '()) (size 0))
        (for-each (lambda (entry)
          (let* ((value (cadr entry)) (cached (assoc value cache))
                 (length (if cached (cdr cached)
                   (string-length (writer (list (car document) (cadr document) (list entry)))))))
            (unless cached (set! cache (cons (cons value length) cache)))
            (set! size (+ size length)))) entries)
        size))))
(define (%pet-instance-preflight model docs texts)
  ;; Public staging does not enforce session quotas. Check those before file effects.
  (for-each (lambda (entry) (%pet-instance-text-bound (cdr entry))) texts)
  (when (> (apply + (map (lambda (entry) (string-length (cdr entry))) texts)) 49152)
    (error "pet instance total component limit"))
  (let* ((schema (cdr (assq 'schema docs))) (facts (cdr (assq 'facts docs)))
         (rules (cdr (assq 'rules docs)))
         (checked (expert-domain-stage schema facts rules))
         (claims (map (lambda (e) (%pet-instance-claim (cadr e))) (caddr facts)))
         (expected (map (lambda (e) (%pet-instance-claim (cadr e)))
                       (caddr (%pet-instance-facts model))))
         (required (expert-domain-read-schema "<pet-required>" %pet-instance-required-schema)))
    (when (or (> (length claims) 128) (> (length (caddr rules)) 128))
      (error "pet instance claim/rule count limit"))
    (for-each (lambda (entry)
      (unless (equal? (assoc (caadr entry) (car checked)) (cadr entry))
        (error "pet instance required schema changed"))) (caddr required))
    (for-each (lambda (claim)
      (let ((predicate (cadar claim)))
        (when (or (cadr claim) (not (= (caddr claim) 1)) (cadddr claim)
                  (memq predicate %pet-instance-clock) (eq? predicate 'has-unit))
          (error "pet instance timeless source-free policy"))
        (when (memq predicate %pet-instance-derived)
          (error "pet instance derived base fact"))
        (when (and (memq predicate %pet-instance-reserved) (not (member claim expected)))
          (error "pet instance reserved input changed")))) claims)
    (for-each (lambda (claim)
      (unless (= (length (filter (lambda (c) (equal? c claim)) claims)) 1)
        (error "pet instance reserved input missing/duplicate"))) expected)
    (for-each (lambda (entry)
      (let ((rule (cadr entry)))
        (when (or (memq (cadar rule) %pet-instance-reserved)
                  (%pet-instance-clock? rule)
                  (not (= (caddr rule) 1)) (not (= (cadddr rule) 0)))
          (error "pet instance reserved/clock/annotated rule")))) (caddr rules))
    (when (> (+ (%pet-instance-canonical-size schema expert-domain-write-schema)
                (%pet-instance-canonical-size facts expert-domain-write-facts)
                (%pet-instance-canonical-size rules expert-domain-write-rules)) 65536)
      (error "pet instance canonical state limit"))
    checked))
(define (%pet-instance-write i kind text)
  ;; Mark only known filenames in our fresh reserved directory for bounded unwind.
  (unless (memq kind (%pet-instance-files i))
    (%pet-instance-files! i (cons kind (%pet-instance-files i))))
  ;; Text ports buffer until close in the reference VM, hiding a simultaneous
  ;; delivery/close failure inside one primitive. Explicit UTF8 binary delivery
  ;; makes both public boundaries observable without changing the file contents.
  (let ((port (open-binary-output-file (%pet-instance-path i kind))) (closed #f)
        (failed? #f) (primary #f))
    (dynamic-wind (lambda () #f)
      (lambda ()
        (guard (e (else (set! failed? #t) (set! primary e)))
          (write-bytevector (string->utf8 text) port)))
      (lambda ()
        (unless closed
          (set! closed #t)
          (guard (cleanup (else
            (if failed? (error "pet instance write and close failures" primary cleanup)
                        (raise cleanup))))
            (close-output-port port)))))
    (when failed? (raise primary))))
(define (%pet-instance-reserve)
  (let loop ((attempt 0))
    (when (= attempt 16) (error "pet instance directory limit"))
    (set! %pet-instance-counter (+ %pet-instance-counter 1))
    (let ((path (string-append "/tmp/pet-instance-" (number->string %pet-instance-counter))))
      (if (or (directory? path) (file-exists? path)) (loop (+ attempt 1))
          (begin (make-directory path) path)))))
(define (pet-instance-close! i)
  "Attempt public lease release and each known-owned file/directory cleanup once.
Report partial-install/foreign-state residue; never reset foreign Expert state.
Success #t; repeated close #f, even after a failed first attempt."
  (unless (%pet-instance? i) (error "pet instance required"))
  (if (eq? (%pet-instance-status i) 'closed) #f
    (let ((errors '()) (names #f) (dir (%pet-instance-directory i)))
      (%pet-instance-status! i 'closed)
      (let ((attempt (lambda (thunk)
        (guard (e (else (set! errors (cons e errors)))) (thunk)))))
        (attempt (lambda () (expert-session-close! (%pet-instance-session i))))
        (when dir
          (attempt (lambda () (set! names (directory-list dir))))
          (for-each (lambda (kind)
            ;; A failed diagnostic listing cannot suppress independent cleanup.
            ;; Attempt every tracked filename if enumeration is unavailable.
            (when (or (not names) (member (string-append (symbol->string kind) ".kb") names))
              (attempt (lambda () (delete-file (%pet-instance-path i kind))))))
            (%pet-instance-files i))
          (attempt (lambda () (delete-file dir)))))
      (unless (null? errors) (error "pet instance cleanup refused; fresh VM may be required"
                                   (reverse errors)))
      #t)))
(define (%pet-instance-unwind i primary)
  (guard (cleanup (else (error "pet instance primary and cleanup failures" primary cleanup)))
    (pet-instance-close! i))
  (raise primary))
(define (pet-instance-open seed)
  "Generate a model and copy version1 domain into fresh virtual /tmp.
One empty-VM Expert owner, non-retained public component publication only.
Complete generated-domain preflight precedes file writes; no personal home access."
  (let* ((model (pet-generate seed)) (session (expert-session-open))
         (i (%pet-instance-new model session #f '() '() '() 'dirty)))
    (guard (e (else (%pet-instance-unwind i e)))
      (let* ((texts (map (lambda (kind)
               (cons kind (file-read-utf8
                 (string-append %pet-instance-template-directory "/"
                   (symbol->string kind) ".kb") 16384))) %pet-instance-kinds))
             (docs (map (lambda (entry) (cons (car entry)
               (%pet-instance-read (car entry) "<pet-template>" (cdr entry)))) texts))
             (facts (cdr (assq 'facts docs))))
        ;; v1 template's authored baseline must be empty, not silently discarded.
        (unless (null? (caddr facts)) (error "pet instance template facts must be empty"))
        (let* ((generated (%pet-instance-facts model))
               (fact-text (string-append (cdr (assq 'facts texts)) "\n"
                                         (expert-domain-write-facts generated)))
               (docs (cons (cons 'facts generated) (alist-delete 'facts docs)))
               (texts (cons (cons 'facts fact-text) (alist-delete 'facts texts))))
          (%pet-instance-preflight model docs texts)
          (%pet-instance-directory! i (%pet-instance-reserve))
          (for-each (lambda (kind)
            (%pet-instance-write i kind (cdr (assq kind texts)))
            (expert-session-component! session kind (%pet-instance-path i kind) #f))
            %pet-instance-kinds)
          (%pet-instance-docs! i docs) (%pet-instance-texts! i texts)
          i)))))
(define (pet-instance-replace-component! i kind text)
  "Replace one compatible schema/rules/facts component, never reserved model inputs.
Pure refusal precedes writes. Delivery faults quarantine; disk rollback is not promised."
  (%pet-instance-check i)
  (unless (memq kind %pet-instance-kinds) (error "pet instance component kind"))
  (%pet-instance-text-bound text)
  (let* ((session (%pet-instance-session i))
         (doc (%pet-instance-read kind (%pet-instance-path i kind) text))
         (docs (cons (cons kind doc) (alist-delete kind (%pet-instance-docs i))))
         (texts (cons (cons kind (string-copy text)) (alist-delete kind (%pet-instance-texts i)))))
    (%pet-instance-preflight (%pet-instance-model i) docs texts)
    (guard (e (else (%pet-instance-status! i 'quarantined) (raise e)))
      ;; Check the actual lease before touching disk, without private session calls.
      (expert-session-state session)
      (%pet-instance-write i kind text)
      (expert-session-component! session kind (%pet-instance-path i kind) #f)
      (%pet-instance-docs! i docs) (%pet-instance-texts! i texts)
      (%pet-instance-status! i 'dirty)
      (%pet-instance-path i kind))))
(define (pet-instance-reconcile! i)
  "Explicit forward reconciliation; success unspecified. Failures quarantine."
  (%pet-instance-check i)
  (guard (e (else (%pet-instance-status! i 'quarantined) (raise e)))
    (expert-session-forward! (%pet-instance-session i))
    (%pet-instance-status! i 'clean)))
(define (pet-instance-reasoning i)
  "Copy supported true-valued needs and sorted authored goals for generated subject.
Clean/live only. False-valued support alone is never a current need."
  (%pet-instance-check i)
  (unless (eq? (%pet-instance-status i) 'clean) (error "pet instance requires reconciliation"))
  (guard (e (else (%pet-instance-status! i 'quarantined) (raise e)))
    (let* ((s (%pet-instance-session i))
           (id (%pet-get (%pet-model-data (%pet-instance-model i)) 'identity))
           (needs (filter (lambda (predicate)
             (pair? (expert-session-query s (string-append (symbol->string predicate)
               "(\"" id "\",true)")))) '(hungry exhausted)))
           (goals (sort (delete-duplicates (map (lambda (env) (expert-walk '?g env))
             (expert-session-query s (string-append "goal(\"" id "\",?g)")))) string<?)))
      (unless (and (<= (length goals) 2)
                   (every (lambda (goal) (member goal '("feed" "rest"))) goals))
        (error "pet instance goal vocabulary"))
      (%pet-copy (list (cons 'needs needs) (cons 'goals goals))))))
(define (call-with-pet-instance seed procedure)
  "Scope one instance. Preserve primary errors; combine them with cleanup refusals."
  (unless (procedure? procedure) (error "pet instance callback required"))
  (let* ((i (pet-instance-open seed)) (failed? #f) (primary #f) (value #f))
    (dynamic-wind (lambda () #f)
      (lambda ()
        (guard (e (else (set! failed? #t) (set! primary e)))
          (set! value (procedure i))))
      (lambda ()
        (guard (cleanup (else
          (if failed? (error "pet instance primary and cleanup failures" primary cleanup)
                      (raise cleanup))))
          (pet-instance-close! i))))
    (if failed? (raise primary) value)))
