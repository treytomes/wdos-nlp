;;; ELIZA-inspired toy. No models, network, data writes or input on require.
;;;
;;; Read ../profiles/original.lisp for the base policy and matcher.lisp for the pure
;;; text operations. This file supplies state and orchestration, not inference.
;;; See GUIDE.md for a complete trace from input text to a returned response.
(library eliza-core
  (export make-eliza eliza-session? eliza-reply eliza-response eliza-reflect
          eliza-reset! eliza-memory-count eliza-quit? eliza-session-profile
          eliza-choice-offer eliza-choice-input eliza-dismiss-choice!))
(require "rules.lisp")
(require "validation.lisp")
(require "matcher.lisp")
(require "profile.lisp")

(define-record-type <eliza-session>
  (%make-eliza choices memory stats scorer script profile turns offer offer-id selector selection)
  eliza-session?
  (choices %eliza-choices %eliza-set-choices!)
  (memory %eliza-memory %eliza-set-memory!)
  (stats %eliza-stats %eliza-set-stats!)
  (scorer %eliza-scorer %eliza-set-scorer!)
  (script %eliza-script %eliza-set-script!)
  (profile eliza-session-profile %eliza-set-profile!)
  (turns %eliza-turns %eliza-set-turns!)
  (offer %eliza-offer %eliza-set-offer!)
  (offer-id %eliza-offer-id %eliza-set-offer-id!)
  (selector %eliza-response-selector %eliza-set-response-selector!)
  (selection %eliza-response-selection %eliza-set-response-selection!))
;; choices maps a trusted rule id to its NEXT response index. memory is a FIFO
;; list of rendered topic strings, oldest first. Neither holds a transcript.
;; define-record-type generates the constructor, predicate and accessors above.
;; The % names are a convention, not namespaces or a security boundary in wdos.
;; Retaining the type as a private global keeps canonical record identity rooted.
(define %eliza-session-type <eliza-session>)
;; Optional caller-owned adapter seam; no topic/Expert dependency or default change.
;; The root excludes reentrant calls on another session, even when Phase28 clones.
(define %eliza-reply-extension (make-parameter #f))
(define %eliza-reply-root (make-parameter #f))
(define (%eliza-extension action session . args)
  (let ((hook (%eliza-reply-extension)))
    (and hook (hook 'owns session) (apply hook (append (list action session) args)))))
(define (%eliza-session-copy session)
  (let ((choices (hash-table-copy (%eliza-choices session))))
    (%make-eliza choices (%eliza-memory session) (%eliza-stats session)
      (%eliza-scorer session) (%eliza-script session) (eliza-session-profile session)
      (%eliza-turns session) (%eliza-offer session) (%eliza-offer-id session)
      (%eliza-response-selector session)
      (and (%eliza-response-selector session)
        ((%eliza-response-selector session) 'copy (%eliza-response-selection session))))))
(define (%eliza-session-publish! target work)
  (%eliza-set-choices! target (%eliza-choices work))
  (%eliza-set-memory! target (%eliza-memory work))
  (%eliza-set-stats! target (%eliza-stats work))
  (%eliza-set-turns! target (%eliza-turns work))
  (%eliza-set-offer! target (%eliza-offer work))
  (%eliza-set-offer-id! target (%eliza-offer-id work))
  (%eliza-set-response-selection! target (%eliza-response-selection work)))

(define (make-eliza . profiles)
  "(make-eliza) -- return a new ELIZA session with independent counters and empty memory.
There is no shared default session, random seed, input wait or I/O. An optional
registered profile id/current descriptor selects policy; default is ORIGINAL."
  (when (> (length profiles) 1) (error "ELIZA: expected at most one profile"))
   (let ((profile (%eliza-profile-resolve (if (null? profiles) 'original (car profiles)))))
     (let ((session (%make-eliza (make-hash-table) '() #f #f (%eliza-profile-script profile) profile 0 #f 0 #f #f)))
       (%eliza-seed-initial-choice! session) session)))

(define (%eliza-seed-initial-choice! session)
  ;; Initialization metadata only: no invented input, matcher/scorer/rotation,
  ;; recall turn or history entry. Cancel/reopen never calls this helper.
  (let* ((profile (eliza-session-profile session)) (id (%eliza-profile-initial profile)))
    (when id
      (when (>= (%eliza-offer-id session) 2147483647) (error "ELIZA: choice receipt exhausted"))
      (let ((rule (find (lambda (r) (eq? (vector-ref r 0) id))
                        (vector->list (vector-ref (%eliza-profile-script profile) 0)))))
        (%eliza-set-offer! session (%eliza-choice-copy (car (vector-ref rule 4))))
        (%eliza-set-offer-id! session (+ (%eliza-offer-id session) 1))))))
(define (%eliza-empty-stats)
  "(%eliza-empty-stats) -- return a fresh fixed-size zero-turn optional accumulator."
  ;; Optional integration's fixed-size accumulator: count, sum, positive,
  ;; neutral, negative, latest scores. No VADER names/dependency in the core.
  (vector 0 0 0 0 0 #f))
(define (%eliza-session-check session)
  "(%eliza-session-check session) -- reject values not made by this library's record type.
This checks identity, not the internals of a session forged through private names."
  (unless (eliza-session? session) (error "ELIZA: expected an ELIZA session")))
(define (eliza-reset! session . profiles)
  "(eliza-reset! session) -- refresh its selected profile and clear rotation, topics and statistics.
Other sessions and response strings already held by callers are unchanged.
Retains the optional integration's enabled/disabled choice. This is a logical
reset, not a secure memory-erasure operation. An optional profile id/descriptor
explicitly switches-and-resets; invalid selection changes nothing."
  (%eliza-session-check session)
  (when (> (length profiles) 1) (error "ELIZA: expected at most one reset profile"))
  ;; Resolve first: an invalid switch changes no state. No argument refreshes
  ;; the selected profile, never silently changes a custom session to ORIGINAL.
    (let* ((profile (%eliza-profile-resolve
                     (if (null? profiles) (eliza-profile-id (eliza-session-profile session)) (car profiles))))
           (selection (and (%eliza-response-selector session)
                           ((%eliza-response-selector session) 'reset
                            (%eliza-response-selection session) profile))))
    (when (and (%eliza-profile-initial profile) (>= (%eliza-offer-id session) 2147483647))
      (error "ELIZA: choice receipt exhausted"))
    (%eliza-set-profile! session profile)
    (%eliza-set-script! session (%eliza-profile-script profile))
    (%eliza-set-response-selection! session selection)
    (unless selection (%eliza-set-response-selector! session #f)))
  (%eliza-set-choices! session (make-hash-table))
  (%eliza-set-offer! session #f)
   (%eliza-set-memory! session '())
   (%eliza-set-turns! session 0)
   (when (%eliza-stats session)
     (%eliza-set-stats! session (%eliza-empty-stats)))
  (%eliza-seed-initial-choice! session)
  ;; In this Lisp, if with no selected branch returns the unspecified value.
  ;; It avoids returning/printing the record or a hash table at the prompt.
  (if #f #f))
(define (eliza-memory-count session)
  "(eliza-memory-count session) -- return 0..8 queued topics, not total conversation turns.
Does not expose topic strings, consume them or change response counters."
  (%eliza-session-check session)
  (length (%eliza-memory session)))
(define (eliza-reflect text . profiles)
  "(eliza-reflect text) -- return normalized, simultaneously reflected words with no session effects.
Contractions expand, punctuation disappears and clauses are joined with spaces.
Original neighboring words guide limited pronoun/verb heuristics; this is not
grammatical parsing. The same input bounds as eliza-reply apply. An optional
profile selects its normalization/reflection maps; default is ORIGINAL."
  (when (> (length profiles) 1) (error "ELIZA: expected at most one reflection profile"))
  (let* ((profile (%eliza-profile-resolve (if (null? profiles) 'original (car profiles))))
         (script (%eliza-profile-script profile)))
    (string-join (%eliza-reflect-tokens (apply append (%eliza-clauses text (vector-ref script 3)))
                                      (vector-ref script 4)) " ")))
(define (%eliza-quit-clauses? clauses . commands)
  "(%eliza-quit-clauses? clauses) -- return a truthy matching list or #f for normalized clauses.
Only one complete command clause qualifies; a quit word inside a sentence does not."
  (and (= (length clauses) 1)
        (or (member (car clauses) (if (pair? commands) (car commands)
                                     (%eliza-profile-quits (%eliza-original)))) #f)))
(define (eliza-quit? text . profiles)
  "(eliza-quit? text) -- return exactly #t or #f for a complete normalized quit command.
Case and surrounding punctuation are ignored. This does not halt the VM or
change any session; the interactive loop decides whether to return. An optional
profile selects its complete quit-command list; default is ORIGINAL."
  ;; member returns a matching tail, not a Boolean. Normalize the public result.
  (when (> (length profiles) 1) (error "ELIZA: expected at most one quit profile"))
  (let* ((profile (%eliza-profile-resolve (if (null? profiles) 'original (car profiles))))
         (script (%eliza-profile-script profile)))
    (if (%eliza-quit-clauses? (%eliza-clauses text (vector-ref script 3)) (%eliza-profile-quits profile)) #t #f)))

(define (%eliza-rotate session id templates . observers)
  "(%eliza-rotate session id templates) -- select this id's next template and advance its counter.
Trusted templates must be nonempty. Indices stay within the fixed template list.
Successful script installation makes old sessions stale; reset or create a
session instead of migrating old indices into changed response lists."
  (let* ((choices (%eliza-choices session))
         (index (hash-table-ref/default choices id 0)))
    ;; Return the OLD index's template, while storing the NEXT index modulo N.
    ;; Different ids rotate independently. This is cyclic choice, not randomness.
    (let ((next (modulo (+ index 1) (length templates))))
      (hash-table-set! choices id next)
      (let ((template (list-ref templates index)))
        (when (and (pair? observers) (car observers))
          ((car observers) 'rotation (list id index next (length templates) template)))
        template))))
(define (%eliza-enqueue! session text)
  "(%eliza-enqueue! session text) -- remember a rendered topic once, keeping at most eight.
Equal normalized messages are duplicates. A repeat does not refresh a topic's
age: this is FIFO, not a least-recently-used cache."
  (let ((memory (%eliza-memory session)))
    (unless (member text memory)
      ;; append is appropriate for a queue capped at eight; remove oldest first.
      (%eliza-set-memory! session
        (append (if (= (length memory) 8) (cdr memory) memory) (list text))))))
(define (%eliza-find rule clauses)
  "(%eliza-find rule clauses) -- find this rule's first acceptable clause match, or #f.
Literal words do not create captures; wildcards and synonym groups do. Required
indices are one-based and must contain at least one word. A syntactic match with
an empty required tail is skipped rather than rendered into a broken question."
  (%eliza-find/observe rule clauses #f))

(define (%eliza-find/observe rule clauses emit . groups)
  "(%eliza-find/observe rule clauses emit) -- observe the actual first-acceptable-clause search.
Clause numbers and capture references are one-based. Preserve every's original
short-circuit behavior, including which invalid private edit would fail first."
  (let ((hook (%eliza-match-extension))
        (table (if (pair? groups) (car groups) (%eliza-active-groups))))
    (if (and hook (hook 'owns rule))
        (hook 'find rule clauses emit)
        (%eliza-find-native rule clauses emit table))))

(define (%eliza-find-native rule clauses emit groups)
  (let loop ((clauses clauses) (number 1))
    (and (pair? clauses)
          (let ((captures (%eliza-match (vector-ref rule 2) (car clauses)
                                        groups)))
           ;; Only #f is false here. A match with zero captures can be '(), which
           ;; is still a successful match; never use null? to detect failure.
            (let* ((missing #f)
                   (accepted
                     (and captures
                          (every (lambda (index)
                                   (let ((present (pair? (list-ref captures (- index 1)))))
                                     (unless present (set! missing index))
                                     present))
                                 (vector-ref rule 3)))))
              (when emit
                (if captures
                    (emit (if accepted 'match 'required-empty)
                          (list (vector-ref rule 0) (vector-ref rule 1) number
                                (vector-ref rule 2) captures missing))
                    (emit 'pattern-miss (list (vector-ref rule 0) number))))
              (if accepted captures (loop (cdr clauses) (+ number 1))))))))

(define (eliza-reply session text)
  "(eliza-reply session text) -- return one response, updating only this session.
Normalize/validate all input first. Empty text and complete quit commands do not
rotate, score or collect topics; accepted input invalidates any old choice offer.
Otherwise the highest matching rule priority wins; declaration order
breaks ties, and each rule uses its first acceptable clause. Matching MY topics
are queued even when another topic wins. Optional topic ids group ordered
decompositions; only their first accepted match participates. Each decomposition
owns its rotation counter. Delegation rematches original clauses with fresh
captures; target misses use fallback. Unmatched input consumes one queued topic
when the profile's immediate/default or periodic-4 recall policy permits it.
Only successful nonblank/nonquit turns advance the four-state recall clock.
No user text is read/evaluated as Lisp.
Input validation and optional scoring errors leave state unchanged. Optional
statistics are committed only after a successful nonblank/nonquit response.
Scripts are validated/copied before installation. A successful installation
makes old sessions stale: reset explicitly before replying. Unsupported tampering
with private internals is not transactional. This is not an understanding
model, a therapist, or a source of factual/medical advice."
   (%eliza-reply-engine session text #f))

(define (%eliza-response-payload template captures emit script)
  (let ((text (%eliza-render/observe template captures emit 'reply (vector-ref script 4))))
    (if (eliza-choice-template? template) (vector text (%eliza-choice-copy template)) text)))

(define (%eliza-rule-reply session rule captures clauses script emit . selection-input)
  "(%eliza-rule-reply ...) -- bounded delegation; rematch original clauses, never reuse the caller's captures.
Stage rotation updates locally. Target misses fall back, not to the next keyword.
Each visited decomposition owns its counter; priority does not change on a link.
Targets do not collect memory. Commit counters only after successful rendering."
  (let ((updates '()))
    (define (rotate id replies)
      (let* ((index (hash-table-ref/default (%eliza-choices session) id 0))
             (next (modulo (+ index 1) (length replies))) (reply (list-ref replies index)))
        (set! updates (cons (cons id next) updates))
        (when emit (emit 'rotation (list id index next (length replies) reply)))
        reply))
    (define (resolve rule captures steps)
      (when (>= steps 16) (error "ELIZA: delegation exceeds 16 rules"))
      (let ((template
              (or (and (%eliza-response-selector session) (pair? selection-input)
                       ((%eliza-response-selector session) 'select
                        (%eliza-response-selection session) rule captures
                        (car selection-input) (cadr selection-input) script emit))
                  (rotate (vector-ref rule 0) (vector-ref rule 4)))))
        (if (%eliza-delegate? template)
            (let* ((target (find (lambda (r) (eq? (vector-ref r 0) (cadr template)))
                                 (vector->list (vector-ref script 0))))
                   (matched (and target (%eliza-find/observe target clauses emit (vector-ref script 1)))))
              (unless target (error "ELIZA: missing delegation target"))
              (when emit
                (emit 'delegation
                  (list (vector-ref rule 0) (cadr template) (+ steps 1) (if matched 'matched 'miss))))
               (if matched (resolve target matched (+ steps 1))
                   (begin
                     (when emit (emit 'failure (list 'target-miss (cadr template))))
                     (when emit (emit 'decision '(fallback)))
                     (%eliza-response-payload (rotate 'fallback (vector-ref script 2)) '() emit script))))
             (%eliza-response-payload template captures emit script))))
    (let ((result (resolve rule captures 0)))
      (for-each (lambda (entry) (hash-table-set! (%eliza-choices session) (car entry) (cdr entry))) updates)
      result)))

(define (%eliza-reply-engine session text emit)
  (parameterize ((%eliza-reply-root session))
    (%eliza-reply-engine-body session text emit)))
(define (%eliza-reply-engine-body session text emit)
  "(%eliza-reply-engine session text emit) -- one shared decision pass, with optional private observation.
The normal path allocates no trace events. The trace path observes the SAME
matches, rotation, reflection and effects; never call the responder twice."
  (%eliza-session-check session)
  (unless (and (%eliza-profile-current? (eliza-session-profile session))
               (eq? (%eliza-script session) (%eliza-profile-script (eliza-session-profile session))))
    (error "ELIZA: script changed; call eliza-reset! or make-eliza before replying"))
   (if (%eliza-response-selector session)
       ;; The optional policy runs on a private staged session. Selector/render/
       ;; scoring failure cannot publish topics, counters, offers or policy state.
       ;; Legacy sessions keep their existing path and table identity.
       (let* ((choices (make-hash-table))
              (copied (for-each (lambda (p) (hash-table-set! choices (car p) (cdr p)))
                                (hash-table->alist (%eliza-choices session))))
              (work (%make-eliza choices (%eliza-memory session) (%eliza-stats session)
                      (%eliza-scorer session) (%eliza-script session) (eliza-session-profile session)
                      (%eliza-turns session) (%eliza-offer session) (%eliza-offer-id session)
                      (%eliza-response-selector session)
                      ((%eliza-response-selector session) 'copy (%eliza-response-selection session))))
              (reply (%eliza-reply-snapshot-pass work text emit)))
         (%eliza-set-choices! session (%eliza-choices work))
         (%eliza-set-memory! session (%eliza-memory work))
         (%eliza-set-stats! session (%eliza-stats work))
         (%eliza-set-turns! session (%eliza-turns work))
         (%eliza-set-offer! session (%eliza-offer work))
         (%eliza-set-offer-id! session (%eliza-offer-id work))
         (%eliza-set-response-selection! session (%eliza-response-selection work))
         reply)
       (%eliza-reply-snapshot-pass session text emit)))

(define (%eliza-reply-snapshot-pass session text emit)
  ;; Commit choice metadata only AFTER the same decision/scoring pass succeeds.
  ;; Failed input/scoring retains the previous offer. No duplicated response.
  (when (and (memq 'regex-context (%eliza-profile-requires (eliza-session-profile session)))
             (let ((hook (%eliza-match-extension)))
               (not (and hook (hook 'active session)))))
    (error "ELIZA: regex-context profile requires its explicit adapter"))
  (when (>= (%eliza-offer-id session) 2147483647) (error "ELIZA: choice receipt exhausted"))
  (let ((payload (%eliza-reply-snapshot-body session text emit)))
    (%eliza-set-offer-id! session (+ (%eliza-offer-id session) 1))
    (%eliza-set-offer! session (and (vector? payload) (vector-ref payload 1)))
    (when (and emit (%eliza-offer session))
      (emit 'choice (list (%eliza-offer-id session) (cadr (%eliza-offer session))
                         (length (caddr (%eliza-offer session))))))
    (if (vector? payload) (vector-ref payload 0) payload)))

(define (eliza-choice-offer session)
  "(eliza-choice-offer session) -- copied (receipt title options text) or#f.
One bounded current offer per session. Receipts are session-local; profile reset/
replacement or the next accepted turn invalidates old offers. No UI authority."
  (%eliza-session-check session)
  (and (%eliza-offer session) (%eliza-profile-current? (eliza-session-profile session))
       (let ((c (%eliza-choice-copy (%eliza-offer session))))
         (list (%eliza-offer-id session) (cadr c) (caddr c) (if (= (length c) 4) (cadddr c) "")))))
(define (eliza-choice-input session receipt index)
  "(eliza-choice-input session receipt index) -- copy a current option's input.
Zero-based index; no evaluation, dispatch, rotation or scoring. Stale receipts
refuse before effects. The adapter submits this through ordinary eliza-reply."
  (let ((offer (eliza-choice-offer session)))
    (unless (and offer (exact-integer? receipt) (= receipt (car offer))
                 (exact-integer? index) (<= 0 index) (< index (length (caddr offer))))
      (error "ELIZA: stale/invalid choice"))
    (string-copy (cadr (list-ref (caddr offer) index)))))
(define (eliza-dismiss-choice! session receipt)
  "(eliza-dismiss-choice! session receipt) -- Cancel the current offer only.
No reply, scoring, rotation or input effects. Stale receipts refuse."
  (eliza-choice-input session receipt 0)
  (%eliza-set-offer! session #f) (if #f #f))

(define (%eliza-reply-snapshot-body session text emit)
  "(%eliza-reply-snapshot-pass session text emit) -- shared engine for a trusted validated snapshot.
Private authoring seam: caller owns a fresh session with no scorer and detached
validated profile. Public replies ALWAYS perform current-profile checks first.
No registry swapping, alternate matching algorithm or migration permission."
  ;; Validate the entire input before changing any conversation state.
  (let* ((profile (eliza-session-profile session)) (script (%eliza-script session))
         (clauses (%eliza-clauses text (vector-ref script 3))) (chosen #f) (chosen-captures #f)
         (matched-topics '()))
    (when emit
      (emit 'profile (list (eliza-profile-id profile) (eliza-profile-version profile)))
      (emit 'normalized clauses)
      (emit 'memory-count (list 'before (eliza-memory-count session))))
    (cond
      ;; Blank/quit input bypasses both memory collection and response rotation.
      ((%eliza-quit-clauses? clauses (%eliza-profile-quits profile))
       (when (%eliza-response-selector session)
         ((%eliza-response-selector session) 'bypass (%eliza-response-selection session) 'quit #f emit))
       (when emit (emit 'decision '(quit)))
       (string-copy (%eliza-profile-farewell profile)))
      ((null? clauses)
       (when (%eliza-response-selector session)
         ((%eliza-response-selector session) 'bypass (%eliza-response-selection session) 'blank #f emit))
       (when emit (emit 'decision '(blank)))
       (string-copy (%eliza-profile-blank profile)))
      (else
        ;; Optional scoring is staged from ORIGINAL text after input validation,
        ;; before ANY choice/memory mutation. A scoring refusal rejects this turn;
        ;; it cannot turn a successful reply into an error that invites replay.
        ;; The integration is pure and returns a fresh accumulator. Only commit
        ;; it after response construction succeeds (trusted rule edits can fail).
        (let ((pending-stats
                (and (%eliza-scorer session)
                      ((%eliza-scorer session) text (%eliza-stats session)))))
          (when (and emit pending-stats) (emit 'scoring '(staged)))
          ;; Scan EVERY rule, even after a high-priority match. This separates
          ;; topic collection from response selection: MY can lose to FAMILY and
          ;; still leave a topic for a later unmatched turn.
          (for-each
            (lambda (rule)
                (let* ((suppressed (memq (%eliza-rule-topic rule) matched-topics))
                       (captures (and (not suppressed)
                                     (%eliza-find/observe rule clauses emit (vector-ref script 1)))))
                (if captures
                     (begin
                       (set! matched-topics (cons (%eliza-rule-topic rule) matched-topics))
                      (when (and (not (%eliza-extension 'active session))
                                 (eq? (%eliza-profile-memory profile) 'fifo) (vector-ref rule 5))
                        (let ((topic (%eliza-render/observe (vector-ref rule 5) captures emit 'topic (vector-ref script 4)))
                              (before (%eliza-memory session)))
                          (%eliza-enqueue! session topic)
                          (when emit
                            (emit 'memory
                              (if (member topic before) (list 'duplicate topic)
                                  (list 'queued topic (and (= (length before) 8) (car before))))))))
                      ;; Strict > retains the earlier declared rule on equal priority.
                      (if (or (not chosen) (> (vector-ref rule 1) (vector-ref chosen 1)))
                          (begin
                            (when emit
                              (emit 'selected
                                (list (vector-ref rule 0) (vector-ref rule 1)
                                      (and chosen (vector-ref chosen 0))
                                      (if chosen 'higher-priority 'first-match))))
                            (set! chosen rule) (set! chosen-captures captures))
                        (when emit
                          (emit 'not-selected
                            (list (vector-ref rule 0) (vector-ref chosen 0)
                                  (if (= (vector-ref rule 1) (vector-ref chosen 1))
                                      'declaration-order 'lower-priority))))))
                    (when emit
                      (if suppressed
                          (emit 'ordered-skip (list (vector-ref rule 0) (%eliza-rule-topic rule)))
                          (emit 'rule-miss (list (vector-ref rule 0) (length clauses))))))))
            (vector->list (vector-ref script 0)))
            (%eliza-extension 'prepare session text clauses chosen emit)
            (when (and emit (not chosen)) (emit 'failure '(no-candidate)))
            (when (and emit (not chosen) (not (%eliza-extension 'active session)))
              (cond
                ((not (eq? (%eliza-profile-memory profile) 'fifo))
                 (emit 'failure '(policy-disabled-recall)))
                ((and (pair? (%eliza-memory session))
                      (eq? (%eliza-profile-recall profile) 'periodic-4)
                      (not (= (modulo (+ (%eliza-turns session) 1) 4) 0)))
                 (emit 'failure '(recall-not-due)))
                ((null? (%eliza-memory session)) (emit 'failure '(memory-empty)))))
           ;; Reply precedence is: selected rule > optional adapter > FIFO > fallback.
          ;; Recalling memory does NOT advance the fallback's response counter.
          (let ((reply
                  (cond
                    (chosen
                      (when emit (emit 'decision (list 'rule (vector-ref chosen 0) (vector-ref chosen 1))))
                        (%eliza-rule-reply session chosen chosen-captures clauses script emit text pending-stats))
                      ((%eliza-extension 'recall session emit)
                       => (lambda (remembered)
                            (when (%eliza-response-selector session)
                              ((%eliza-response-selector session) 'bypass
                                (%eliza-response-selection session) 'memory pending-stats emit text))
                            (when emit (emit 'decision '(memory)))
                            remembered))
                      ((and (not (%eliza-extension 'active session))
                            (eq? (%eliza-profile-memory profile) 'fifo) (pair? (%eliza-memory session))
                           (or (eq? (%eliza-profile-recall profile) 'immediate)
                               (= (modulo (+ (%eliza-turns session) 1) 4) 0)))
                      (let ((memory (%eliza-memory session)))
                         (when (%eliza-response-selector session)
                           ((%eliza-response-selector session) 'bypass
                            (%eliza-response-selection session) 'memory pending-stats emit text))
                        (%eliza-set-memory! session (cdr memory))
                        (when emit
                          (emit 'decision '(memory))
                          (emit 'memory (list 'recalled (car memory))))
                        (car memory)))
                      (else
                        (let ((selected-fallback
                          (and (%eliza-response-selector session)
                            ((%eliza-response-selector session) 'bypass
                             (%eliza-response-selection session) 'fallback pending-stats emit text))))
                       (when emit (emit 'decision '(fallback)))
                        (if (string? selected-fallback)
                            (%eliza-response-payload (list selected-fallback) '() emit script)
                          (%eliza-response-payload
                            (%eliza-rotate session 'fallback (vector-ref script 2) emit) '() emit script)))))))
             (%eliza-set-turns! session (modulo (+ (%eliza-turns session) 1) 4))
              (when (%eliza-response-selector session)
                ((%eliza-response-selector session) 'accepted (%eliza-response-selection session)))
             (when emit (emit 'recall-policy (list (%eliza-profile-recall profile) (%eliza-turns session))))
             (when pending-stats (%eliza-set-stats! session pending-stats))
            (when emit
              (when pending-stats (emit 'scoring '(committed)))
              (emit 'memory-count (list 'after (eliza-memory-count session))))
            reply))))))

(define (eliza-response text . profiles)
  "(eliza-response text) -- return the first response from a newly created session.
Useful for demonstrations and deterministic one-shot tests. Unlike eliza-reply,
successive calls do not retain topics or rotate responses. An optional profile
selects policy; default is ORIGINAL."
  (when (> (length profiles) 1) (error "ELIZA: expected at most one response profile"))
  (eliza-reply (if (null? profiles) (make-eliza) (make-eliza (car profiles))) text))
