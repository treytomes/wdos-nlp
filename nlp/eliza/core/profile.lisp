;;; Core profile registry: versioned data only; no input, I/O or VADER dependency.
;;; ORIGINAL wraps profiles/original.lisp's installed script; other profiles are independent.
(library eliza-profiles
  (export eliza-profile eliza-profile? eliza-profile-id eliza-profile-version
          eliza-profile-settings eliza-profile-ids eliza-validate-profile eliza-register-profile!))
(require "validation.lisp")
(require "matcher.lisp")

(define-record-type <eliza-profile>
  (%make-eliza-profile id version description provenance script memory greeting farewell quits requires blank recall initial)
  eliza-profile?
  (id eliza-profile-id)
  (version eliza-profile-version)
  (description %eliza-profile-description)
  (provenance %eliza-profile-provenance)
  (script %eliza-profile-script)
  (memory %eliza-profile-memory)
  (greeting %eliza-profile-greeting)
  (farewell %eliza-profile-farewell)
  (quits %eliza-profile-quits)
  (requires %eliza-profile-requires)
  (blank %eliza-profile-blank)
  (recall %eliza-profile-recall)
  (initial %eliza-profile-initial))
(define %eliza-profile-type <eliza-profile>)
(define %eliza-profile-registry (make-hash-table))
(define %eliza-original-profile #f)
(define %eliza-profile-capabilities '(literal wildcard synonym rotation fifo contractions reflection decomposition delegation periodic-recall choice))
(define %eliza-profile-context-capabilities '(regex-context))

(define (%eliza-profile-error message)
  "(%eliza-profile-error message) -- profile validation/selection diagnostic."
  (error (string-append "ELIZA profile: " message)))

(define (%eliza-original)
  "(%eliza-original) -- current ORIGINAL descriptor, lazily refreshed after default-script installation."
  (when (or (not %eliza-original-profile)
            (not (eq? (%eliza-profile-script %eliza-original-profile) %eliza-active-script)))
    (set! %eliza-original-profile
      (let ((setting (lambda (key) (cdr (assq key %eliza-original-policy)))))
        (%make-eliza-profile 'original %eliza-script-revision
          (setting 'description) (setting 'provenance)
          %eliza-active-script (setting 'memory-policy)
          (setting 'greeting) (setting 'farewell) (setting 'quit-commands)
          (setting 'requires) (setting 'blank-response)
          (setting 'recall-policy) (setting 'initial-choice)))))
  %eliza-original-profile)

(define (eliza-profile id)
  "(eliza-profile id) -- return the current registered profile; ORIGINAL is always available.
No implicit file loading or input. Registry selection is explicit, not a global
default-session change. Old descriptors become stale when their version is replaced."
  (unless (symbol? id) (%eliza-profile-error "expected a symbol id"))
  (if (eq? id 'original) (%eliza-original)
      (or (hash-table-ref/default %eliza-profile-registry id #f)
          (%eliza-profile-error "unknown profile; load/register it explicitly first"))))

(define (eliza-profile-ids)
  "(eliza-profile-ids) -- copied list of registered ids, including ORIGINAL; at most 16."
  (cons 'original (map car (hash-table->alist %eliza-profile-registry))))

(define (%eliza-profile-current? profile)
  "(%eliza-profile-current? profile) -- whether this exact descriptor remains current."
  (and (eliza-profile? profile)
       (eq? profile (if (eq? (eliza-profile-id profile) 'original) (%eliza-original)
                        (hash-table-ref/default %eliza-profile-registry (eliza-profile-id profile) #f)))))

(define (%eliza-profile-resolve value)
  "(%eliza-profile-resolve value) -- resolve an id or current descriptor before changing session state."
  (let ((profile (if (symbol? value) (eliza-profile value) value)))
    (unless (eliza-profile? profile) (%eliza-profile-error "expected a profile id or descriptor"))
    (unless (%eliza-profile-current? profile) (%eliza-profile-error "profile replaced; select its current version"))
    profile))

(define (eliza-validate-profile data)
  "(eliza-validate-profile data) -- validate/copy a version-1 declaration; return a detached descriptor.
Required alist fields: api, id, version, description, provenance, rules, groups,
fallbacks, contractions, reflections, memory-policy, greeting, farewell,
quit-commands, requires. Optional blank-response, initial-choice and recall-policy
(immediate/default or periodic-4). ORIGINAL is reserved.
No registry lookup/change, session selection, scoring or execution. A detached
descriptor cannot be selected by make-eliza; installation is a separate action.
No arbitrary callbacks, macro execution or historical compatibility promise."
   (%eliza-script-list "profile fields" data 18)
  (let ((keys '()) (allowed '(api id version description provenance rules groups fallbacks
                              contractions reflections memory-policy greeting farewell
                                quit-commands requires blank-response recall-policy initial-choice)))
    (for-each
      (lambda (entry)
        (unless (and (pair? entry) (symbol? (car entry)) (memq (car entry) allowed))
          (%eliza-profile-error "unknown/invalid field"))
        (when (memq (car entry) keys) (%eliza-profile-error "duplicate field"))
        (set! keys (cons (car entry) keys)))
      data)
    (unless (every (lambda (key) (memq key keys)) (%eliza-trusted-list-prefix allowed 15))
      (%eliza-profile-error "missing required field")))
  (define (get key) (cdr (assq key data)))
  (define (text key maximum)
    (let ((value (get key)))
      (unless (and (string? value) (<= 1 (string-length value) maximum)
                   (not (string=? (string-trim value) ""))
                   (not (string-search value (string (integer->char 0)))))
        (%eliza-profile-error (string-append "invalid " (symbol->string key) " string")))
      (string-copy value)))
  (unless (and (exact-integer? (get 'api)) (= (get 'api) 1)) (%eliza-profile-error "unsupported profile API"))
  (let* ((id (get 'id)) (version (get 'version)) (memory (get 'memory-policy))
         (description (text 'description 256)) (provenance (text 'provenance 2048))
         (greeting (text 'greeting 1024)) (farewell (text 'farewell 1024))
          (blank (if (assq 'blank-response data) (text 'blank-response 1024) "Please say a little more."))
          (recall (if (assq 'recall-policy data) (get 'recall-policy) 'immediate))
          (requires (get 'requires)) (quits (get 'quit-commands))
          (initial (and (assq 'initial-choice data) (get 'initial-choice)))
         (script-data (list (get 'rules) (get 'groups) (get 'fallbacks)
                            (get 'contractions) (get 'reflections))))
    (unless (and (symbol? id) (<= 1 (string-length (symbol->string id)) 128)
                 (not (string-search (symbol->string id) (string (integer->char 0))))
                 (not (eq? id 'original))) (%eliza-profile-error "invalid/reserved id"))
    (unless (and (exact-integer? version) (<= 1 version 2147483647))
      (%eliza-profile-error "version must be a positive 32-bit exact integer"))
     (unless (memq memory '(fifo none)) (%eliza-profile-error "unsupported memory policy"))
     (unless (memq recall '(immediate periodic-4)) (%eliza-profile-error "unsupported recall policy"))
    (%eliza-script-list "profile requirements" requires 16)
    (let ((seen '()))
      (for-each
        (lambda (capability)
          (unless (or (memq capability %eliza-profile-capabilities)
                      (memq capability %eliza-profile-context-capabilities))
            (%eliza-profile-error "unsupported engine capability"))
          (when (memq capability seen) (%eliza-profile-error "duplicate engine requirement"))
          (set! seen (cons capability seen)))
        requires))
    (%eliza-script-validate script-data)
    (when initial
      (unless (and (symbol? initial)
                   (let ((rule (find (lambda (r) (eq? (vector-ref r 0) initial))
                                     (vector->list (get 'rules)))))
                     (and rule (eliza-choice-template? (car (vector-ref rule 4))))))
        (%eliza-profile-error "initial-choice must name a rule whose first reply is a choice")))
    (%eliza-script-list "profile quit commands" quits 16)
    (when (null? quits) (%eliza-profile-error "quit commands must not be empty"))
    (let ((normalized '()))
      (for-each
        (lambda (command)
          (unless (and (string? command) (<= 1 (string-length command) 128))
            (%eliza-profile-error "invalid quit command"))
          (let ((clauses (%eliza-clauses command (get 'contractions))))
            (unless (= (length clauses) 1) (%eliza-profile-error "quit command must normalize to one nonempty clause"))
            (when (member (car clauses) normalized) (%eliza-profile-error "duplicate normalized quit command"))
            (set! normalized (cons (map string-copy (car clauses)) normalized))))
        quits)
      (%make-eliza-profile id version description provenance
        (%eliza-script-snapshot script-data) memory greeting farewell
         (reverse normalized) (map (lambda (x) x) requires) blank recall initial))))

(define (eliza-register-profile! data)
  "(eliza-register-profile! data) -- validate/copy/install a declarative profile.
At most16 ids; ORIGINAL is reserved. Replacement version must strictly increase.
Only this profile's sessions become stale. Never reset sessions implicitly.
All validation/copying completes before the registry changes."
  (let* ((profile (eliza-validate-profile data))
         (id (eliza-profile-id profile)) (version (eliza-profile-version profile))
         (previous (hash-table-ref/default %eliza-profile-registry id #f)))
    (when (and previous (<= version (eliza-profile-version previous)))
      (%eliza-profile-error "replacement version must increase"))
    (when (and (not previous) (>= (length (eliza-profile-ids)) 16))
      (%eliza-profile-error "profile registry is full"))
    (hash-table-set! %eliza-profile-registry id profile)
    profile))

(define (%eliza-trusted-list-prefix values count)
  "(%eliza-trusted-list-prefix values count) -- small bounded list prefix."
  (let loop ((values values) (left count) (out '()))
    (if (or (null? values) (= left 0)) (reverse out)
        (loop (cdr values) (- left 1) (cons (car values) out)))))

(define (eliza-profile-settings profile)
  "(eliza-profile-settings profile) -- deep-copied declarative settings, not mutable registry authority.
May inspect an old descriptor; selecting it still requires the current version."
  (unless (eliza-profile? profile) (%eliza-profile-error "expected a profile"))
  (let ((script (%eliza-script-snapshot (vector->list (%eliza-profile-script profile)))))
    (list (cons 'api 1) (cons 'id (eliza-profile-id profile)) (cons 'version (eliza-profile-version profile))
          (cons 'description (string-copy (%eliza-profile-description profile)))
          (cons 'provenance (string-copy (%eliza-profile-provenance profile)))
          (cons 'rules (vector-ref script 0)) (cons 'groups (vector-ref script 1))
          (cons 'fallbacks (vector-ref script 2)) (cons 'contractions (vector-ref script 3))
          (cons 'reflections (vector-ref script 4)) (cons 'memory-policy (%eliza-profile-memory profile))
          (cons 'greeting (string-copy (%eliza-profile-greeting profile)))
          (cons 'farewell (string-copy (%eliza-profile-farewell profile)))
          (cons 'quit-commands (map (lambda (words) (string-join words " ")) (%eliza-profile-quits profile)))
          (cons 'requires (map (lambda (x) x) (%eliza-profile-requires profile)))
           (cons 'blank-response (string-copy (%eliza-profile-blank profile)))
            (cons 'recall-policy (%eliza-profile-recall profile))
            (cons 'initial-choice (%eliza-profile-initial profile)))))

;; Default descriptor metadata is quiet and always derives from Phase 3 policy.
(%eliza-original)
