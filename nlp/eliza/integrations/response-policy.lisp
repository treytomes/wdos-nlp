;;; Phase28: bounded pure reply selection, attached to one ORIGINAL/BASELINE session.
;;; No scorer calls in the selector, global session map, output rewrite or I/O.
(library eliza-response-policy
  (export eliza-enable-response-policy! eliza-disable-response-policy!
          eliza-response-policy-settings eliza-response-policy-context!
          eliza-response-selection))
(unless (guard (e ((error-object? e) #f)) (procedure? eliza-enable-sentiment!))
  (require "sentiment.lisp"))
(require "../profiles/original-responses.lisp")
(require "baseline-personality.lisp")
(require "baseline-controls.lisp")

(define (%eliza-response-error message) (error (string-append "ELIZA response policy: " message)))
(unless (guard (e ((error-object? e) #f)) (procedure? %eliza-response-selection))
  (%eliza-response-error "this image has the earlier core layout; start a fresh session before loading Phase28"))
(define (%eliza-response-copy x)
  (cond ((string? x) (string-copy x))
        ((pair? x) (cons (%eliza-response-copy (car x)) (%eliza-response-copy (cdr x))))
        ((vector? x) (list->vector (map %eliza-response-copy (vector->list x))))
        (else x)))

(define (%eliza-response-validate banks script)
  ;; Public source data is bounded before traversal/copy. Reuse script validation
  ;; for templates/captures; no relaxed parser or arbitrary callback data.
  (%eliza-script-list "response banks" banks 6)
  (when (null? banks) (%eliza-response-error "at least one response bank required"))
  (let ((ids '()) (template-ids '()) (total 0)
        (rules (vector->list (vector-ref script 0))))
    (for-each
      (lambda (bank)
        (unless (and (vector? bank) (= (vector-length bank) 3)
                     (memq (vector-ref bank 0) '(feel want need am cannot my))
                     (not (memq (vector-ref bank 0) ids)))
          (%eliza-response-error "invalid, duplicate or protected rule id"))
        (set! ids (cons (vector-ref bank 0) ids))
        (%eliza-script-list "response pattern" (vector-ref bank 1) 32)
        (unless (and (pair? (vector-ref bank 1)) (eq? (car (vector-ref bank 1)) '*)
                     (every (lambda (p) (or (eq? p '*)
                           (and (string? p) (<= (string-length p) 128))))
                            (vector-ref bank 1)))
          (%eliza-response-error "expected a bounded literal/wildcard pattern with leading capture"))
        (let ((rule (find (lambda (r) (eq? (vector-ref r 0) (vector-ref bank 0))) rules))
              (branches (vector-ref bank 2)) (seen '()) (templates '()))
          (unless (and rule (equal? (vector-ref bank 1) (vector-ref rule 2))
                       (not (any (lambda (t) (or (%eliza-delegate? t) (eliza-choice-template? t)))
                                 (vector-ref rule 4))))
            (%eliza-response-error "rule signature changed, missing, choice or delegation"))
          (%eliza-script-list "response branches" branches 3)
          (for-each
            (lambda (branch)
              (%eliza-script-list "response branch" branch 5)
              (unless (and (pair? branch) (memq (car branch) '(negative neutral positive))
                           (not (memq (car branch) seen)) (pair? (cdr branch)))
                (%eliza-response-error "invalid, duplicate or empty cue branch"))
              (set! seen (cons (car branch) seen))
              (for-each
                (lambda (entry)
                  (unless (and (vector? entry) (= (vector-length entry) 2)
                               (symbol? (vector-ref entry 0))
                               (<= 1 (string-length (symbol->string (vector-ref entry 0))) 128)
                               (every (lambda (c) (and (>= (char->integer c) 33)
                                                      (not (= (char->integer c) 127))))
                                      (string->list (symbol->string (vector-ref entry 0))))
                               (not (memq (vector-ref entry 0) template-ids)))
                    (%eliza-response-error "invalid or duplicate template identity"))
                  (set! template-ids (cons (vector-ref entry 0) template-ids))
                  (%eliza-script-list "response template" (vector-ref entry 1) 64)
                  (for-each (lambda (part)
                    (when (string? part)
                      (set! total (+ total (string-length part)))))
                    (vector-ref entry 1))
                  (when (> total 32768) (%eliza-response-error "response content exceeds32768 scalars"))
                  (set! templates (cons (vector-ref entry 1) templates)))
                (cdr branch)))
            branches)
          (unless (= (length seen) 3) (%eliza-response-error "all three cue branches required"))
          ;; Only this bank's alternatives replace its validation-time copy.
          (%eliza-script-validate
            (list (list->vector (map (lambda (r)
                    (if (eq? r rule)
                        (vector (vector-ref r 0) (vector-ref r 1) (vector-ref r 2)
                                (vector-ref r 3) templates (vector-ref r 5)) r)) rules))
                  (vector-ref script 1) (vector-ref script 2)
                  (vector-ref script 3) (vector-ref script 4)))))
      banks)
    (%eliza-response-copy banks)))

;; State: enabled/version/script/banks/bank-counters/metadata/latest/source-turn.
;; Bank counters are an alist of at most18 keys (rule cue), not core rule counters.
(define (%eliza-response-state enabled script banks . personas)
  (vector enabled 1 script banks '()
    (append (list 'unspecified 'unspecified '())
            (if (and (pair? personas) (car personas)) (list (car personas)) '())) #f 0))

(define (%eliza-response-owned-state session)
  (%eliza-session-check session)
  (let ((state (%eliza-response-selection session)))
    ;; Test instrumentation may wrap the selector while retaining this policy's
    ;; staged state. Its eight-slot layout, unlike personality's ten-slot layout,
    ;; must be checked before reading or mutating the shared core slot.
    (unless (or (and (not state) (not (%eliza-response-selector session)))
                (and (vector? state) (= (vector-length state) 8)
                     (boolean? (vector-ref state 0)) (eqv? (vector-ref state 1) 1)
                     (eq? (vector-ref state 2) (%eliza-script session))))
      (%eliza-response-error "another selector owns this session"))
     state))

(define (%eliza-character-after-reset! session)
  ;; Explicitly loaded integrations may attach after an explicit profile switch.
  ;; Existing same-profile enable/settings survive the core reset.
  (unless (%eliza-response-selector session)
    (case (eliza-profile-id (eliza-session-profile session))
      ((baseline) (eliza-enable-response-policy! session))
      ((parry)
       (when (guard (e ((error-object? e) #f)) (procedure? eliza-enable-parry!))
         (eliza-enable-parry! session)))))
  (if #f #f))

(define (eliza-enable-response-policy! session . sources)
   "(eliza-enable-response-policy! session [banks]) -- select authored ORIGINAL/BASELINE
alternatives using future accepted VADER scores. Does not enable/change scoring.
Validates/copies finite banks before effects; foreign selector state refuses.
Repeated enable preserves counters;
 explicit new banks resets bank counters. Fixed verse/other profiles are protected.
BASELINE's compatible authored character uses the same staged owner,not a second selector."
  (%eliza-session-check session)
  (when (> (length sources) 1) (%eliza-response-error "at most one bank source"))
   (unless (and (memq (eliza-profile-id (eliza-session-profile session)) '(original baseline))
                (%eliza-profile-current? (eliza-session-profile session)))
     (%eliza-response-error "requires a current ORIGINAL or BASELINE session"))
  (let ((old (%eliza-response-owned-state session)) (script (%eliza-script session)))
    (if (and old (null? sources) (eq? (vector-ref old 2) script))
        (vector-set! old 0 #t)
        (let ((banks (%eliza-response-validate
                       (if (null? sources) %eliza-original-response-banks (car sources)) script)))
           (%eliza-set-response-selection! session (%eliza-response-state #t script banks
             (and (eq? (eliza-profile-id (eliza-session-profile session)) 'baseline)
                  (begin (%eliza-baseline-validate script)
                    (if old (or (%eliza-baseline-persona old) (%eliza-baseline-new))
                        (%eliza-baseline-new))))))))
    (%eliza-set-response-selector! session %eliza-response-dispatch))
  (if #f #f))

(define (eliza-disable-response-policy! session)
  "(eliza-disable-response-policy! session) -- legacy reply rotation resumes exactly
where it was left. Preserve scores/topics and bank counters; drop next-turn metadata
and latest decision. No retroactive scoring. Reset clears both counter families.
Refuses foreign selector state without mutation."
  (%eliza-session-check session)
  (let ((state (%eliza-response-owned-state session)))
    (when state
      (vector-set! state 0 #f)
       (vector-set! state 5 (append (list 'unspecified 'unspecified '())
                                   (list-tail (vector-ref state 5) 3)))
      (vector-set! state 6 #f)))
  (if #f #f))

(define (%eliza-response-metadata-check intent preference limitations)
  (unless (and (memq intent '(unspecified debugging factual-answer continue clarify))
               (memq preference '(unspecified concise no-acknowledgment ask-help)))
    (%eliza-response-error "invalid explicit intent/preference"))
  (%eliza-script-list "response limitations" limitations 8)
  (unless (and (every (lambda (s) (memq s '(quotation third-person sarcasm
                          unsupported-language unsupported-domain unknown-language unknown-domain)))
                     limitations)
               (= (length limitations) (length (delete-duplicates limitations))))
    (%eliza-response-error "invalid limitations")))

(define (eliza-response-policy-context! session intent preference limitations)
  "(eliza-response-policy-context! session intent preference limitations) -- explicit
next-turn intent/limitations and confirmed conversation preference, never inferred intent/emotion. Any specified intent,
preference or limitation suppresses weak reply selection. No response/scoring.
Default eligible rule wording is author-approved; it is NOT automatic detection.
Refuses foreign selector state before metadata replacement."
  (%eliza-session-check session)
  (%eliza-response-metadata-check intent preference limitations)
  (let ((state (%eliza-response-owned-state session)))
    (unless state (%eliza-response-error "enable policy first"))
     (vector-set! state 5 (append (list intent preference (append limitations '()))
                                 (list-tail (vector-ref state 5) 3))))
  (if #f #f))

(define (eliza-response-policy-settings session)
  "(eliza-response-policy-settings session) -- copied version/enable/metadata/bank
counters, no reply or scorer work. Absent policy is explicitly disabled;
foreign selector state refuses rather than misreporting another policy."
  (%eliza-session-check session)
  (let ((state (%eliza-response-owned-state session)))
    (list (cons 'enabled? (and state (vector-ref state 0)))
          (cons 'version (and state (vector-ref state 1)))
           (cons 'metadata (and state (%eliza-response-copy (%eliza-trusted-list-prefix (vector-ref state 5) 3))))
          (cons 'bank-counters (if state (%eliza-response-copy (vector-ref state 4)) '())))))

(define (eliza-response-selection session)
  "(eliza-response-selection session) -- copied actual latest selection or #f.
Includes rule/cue/reason/template/bank rotation, compact score/provenance and
explicit constraints. It is a wording-policy decision, not a mood or probability.
Foreign selector state refuses rather than being decoded as wording evidence."
  (%eliza-session-check session)
  (let ((state (%eliza-response-owned-state session)))
    (and state (vector-ref state 6) (%eliza-response-copy (vector-ref state 6)))))

(define (%eliza-response-evidence stats)
  (and stats (> (vector-length stats) 7) (vector-ref stats 7)
       (let ((scores (vector-ref stats 5)) (source (vector-ref stats 7)))
         (unless (and (list? scores) (list? source)
                      (every (lambda (key)
                        (let ((p (assq key scores)))
                          (and p (real? (cdr p)) (<= (if (eq? key 'compound) -1 0) (cdr p) 1))))
                        '(neg neu pos compound))
                      (every (lambda (key) (let ((p (assq key source)))
                        (and p (string? (cdr p)) (<= (string-length (cdr p)) 128))))
                        '(scorer revision lexicon-sha256 emoji-sha256)))
           (%eliza-response-error "invalid staged score/provenance"))
         (list scores source))))

(define (%eliza-response-record! state rule reason cue template index next evidence emit)
  (let ((record
    (list (cons 'version 1) (cons 'rule rule) (cons 'reason reason)
          (cons 'source-turn (if (memq reason '(blank quit)) (vector-ref state 7)
                                (+ 1 (vector-ref state 7))))
          (cons 'cue cue) (cons 'template-id template) (cons 'used-index index)
          (cons 'next-index next) (cons 'scores (and evidence (%eliza-response-copy (car evidence))))
          (cons 'provenance (and evidence (%eliza-response-copy (cadr evidence))))
           (cons 'metadata (%eliza-response-copy (%eliza-trusted-list-prefix (vector-ref state 5) 3))))))
    (vector-set! state 6 record)
    (when emit (emit 'response-selection record))))

(define (%eliza-response-select state rule captures text stats script emit)
  (unless (eq? (vector-ref state 2) script) (%eliza-response-error "stale policy; reset explicitly"))
  (let* ((id (vector-ref rule 0))
         (bank (find (lambda (b) (eq? (vector-ref b 0) id)) (vector-ref state 3)))
         (metadata (vector-ref state 5))
         (evidence (and (vector-ref state 0) (%eliza-response-evidence stats)))
         (scores (and evidence (car evidence)))
         (reason
           (cond ((not (vector-ref state 0)) 'disabled)
                 ((not bank) 'protected-or-unbanked-rule)
                 ((not (eq? (car metadata) 'unspecified)) 'explicit-intent)
                 ((not (eq? (cadr metadata) 'unspecified)) 'confirmed-preference)
                 ((pair? (caddr metadata)) 'declared-limitation)
                 ;; Syntactic guards, NOT semantic quotation/subject detection.
                 ((or (string-search text "\"") (not (null? (car captures)))) 'syntactic-scope)
                 ((not evidence) 'analysis-unavailable)
                 ((and (> (cdr (assq 'neg scores)) 0) (> (cdr (assq 'pos scores)) 0)) 'mixed-wording)
                 ((and (= (cdr (assq 'neg scores)) 0) (= (cdr (assq 'pos scores)) 0)) 'no-lexicon-evidence)
                 (else #f))))
     (let ((persona-template (%eliza-baseline-select state rule captures text stats emit)))
     (if persona-template
         (begin
           (%eliza-response-record! state id 'personality-priority #f
             'baseline-character
             #f #f evidence emit)
           persona-template)
     (if reason
        (begin (%eliza-response-record! state id reason #f #f #f #f evidence emit) #f)
        (let* ((c (cdr (assq 'compound scores)))
               (cue (cond ((<= c -0.05) 'negative) ((>= c 0.05) 'positive) (else 'neutral)))
               (entries (cdr (assq cue (vector-ref bank 2)))) (key (list id cue))
               (counters (vector-ref state 4)) (old (assoc key counters))
               (index (if old (cdr old) 0)) (next (modulo (+ index 1) (length entries)))
               (entry (list-ref entries index)))
          (vector-set! state 4 (cons (cons key next)
            (filter (lambda (p) (not (equal? (car p) key))) counters)))
          (%eliza-response-record! state id 'wording-cue cue (vector-ref entry 0) index next evidence emit)
           (vector-ref entry 1)))))))

(define (%eliza-response-dispatch action state . args)
  ;; Only core-owned invocation shapes, not a public executable policy protocol.
  (unless (and (vector? state) (= (vector-length state) 8) (= (vector-ref state 1) 1))
    (%eliza-response-error "incompatible response-policy state; use a fresh session"))
  (case action
    ((copy) (vector (vector-ref state 0) (vector-ref state 1) (vector-ref state 2)
                    (vector-ref state 3) (%eliza-response-copy (vector-ref state 4))
                    (%eliza-response-copy (vector-ref state 5)) (%eliza-response-copy (vector-ref state 6))
                    (vector-ref state 7)))
    ((reset)
     (let ((profile (car args)))
        (and (memq (eliza-profile-id profile) '(original baseline))
             (or (vector-ref state 0) (%eliza-baseline-persona state))
             (%eliza-response-state (vector-ref state 0) (%eliza-profile-script profile)
               (%eliza-response-validate (vector-ref state 3) (%eliza-profile-script profile))
               (and (eq? (eliza-profile-id profile) 'baseline)
                 (begin (%eliza-baseline-validate (%eliza-profile-script profile))
                   (let ((p (%eliza-baseline-persona state)))
                     (if p (%eliza-baseline-reset p) (%eliza-baseline-new)))))))))
    ((select) (apply %eliza-response-select (cons state args)))
    ((accepted)
     (let ((p (%eliza-baseline-persona state)))
       (when p (%eliza-emotion-finish! (vector-ref p 10))
         (%eliza-baseline-conversation-finish! (vector-ref p 11))))
     (when (>= (vector-ref state 7) 2147483647) (%eliza-response-error "source-turn exhausted"))
     (vector-set! state 7 (+ 1 (vector-ref state 7)))
      (vector-set! state 5 (append (list 'unspecified (cadr (vector-ref state 5)) '())
                                  (list-tail (vector-ref state 5) 3))))
    ((bypass)
     (let ((p (%eliza-baseline-persona state)) (reply #f))
       (when (and p (memq (car args) '(fallback memory)))
         (%eliza-emotion-update! (vector-ref p 10) (list-ref args 3) (cadr args)
           (vector-ref state 2) (caddr (vector-ref state 5)) (caddr args))
         (when (and (eq? (car args) 'fallback) (vector-ref p 2))
           (let ((template (%eliza-baseline-conversation-select! (vector-ref p 11) 'fallback
                            (list-ref args 3) (vector-ref state 2) (caddr (vector-ref state 5)) (caddr args))))
             (when template
               (set! reply (car template))
               (vector-set! p 8
                 (list (cons 'version 1) (cons 'profile 'baseline) (cons 'rule 'fallback)
                   (cons 'reason (cdr (assq 'reason (vector-ref (vector-ref p 11) 6))))
                   (cons 'strategy (if (vector-ref (vector-ref p 11) 4) 'clarify 'abstain))
                   (cons 'conversation (%eliza-baseline-copy (vector-ref p 11)))))))))
     (%eliza-response-record! state #f (car args) #f #f #f #f
       (and (vector-ref state 0) (%eliza-response-evidence (cadr args))) (caddr args))
     reply))
    (else (%eliza-response-error "unknown core selection action"))))
