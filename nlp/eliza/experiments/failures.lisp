;;; Phase16: finite authored-policy evidence. No registration, I/O or scoring.
(library eliza-failure-study
  (export eliza-coverage-report eliza-two-session-study eliza-repetition-study
          eliza-study-lines))
(require "../authoring/model.lisp")

(define (%eliza-study-profile source)
  (if (eliza-author? source) (%eliza-author-snapshot source)
      (%eliza-profile-resolve source)))

(define (%eliza-study-session profile)
  (let ((s (%make-eliza (make-hash-table) '() #f #f
             (%eliza-profile-script profile) profile 0 #f 0 #f #f)))
    (%eliza-seed-initial-choice! s)
    s))

(define (%eliza-study-input text profile)
  ;; Deliberately smaller than the responder's bounds, unchanged globally.
  (unless (and (string? text) (<= (string-length text) 256))
    (error "ELIZA study: input exceeds256 scalars or is not text"))
  (let ((clauses (%eliza-clauses text (vector-ref (%eliza-profile-script profile) 3))))
    (unless (and (<= (length clauses) 4) (<= (length (apply append clauses)) 32))
      (error "ELIZA study: input exceeds32 expanded words/4 clauses"))
    clauses))

(define (%eliza-study-pass session text)
  ;; No ambient topic adapter, VADER or user callback is invited into the study.
  (parameterize ((%eliza-reply-extension #f))
    (%eliza-reply/trace-pass session text %eliza-reply-snapshot-pass)))

(define (%eliza-study-field data key) (cdr (assq key data)))

(define (%eliza-study-evidence result)
  ;; Bounded compact evidence, never a session/callback or a second decision.
  (let ((trace (%eliza-study-field result 'trace)))
    (map (lambda (key) (cons key (%eliza-study-field trace key)))
         '(decision rule priority failures truncated? omitted-events))))

(define (eliza-coverage-report source inputs)
  "(eliza-coverage-report profile-or-author inputs) -- fixture-based report, not complete coverage.
1..16 inputs, each<=256 scalars/32 expanded words/4 clauses. Each fixture runs
ONCE in its own fresh unscored session. Validates all fixtures/profile first.
Reports observed matches, ordered skips, equal-priority losses and repeated
outputs with witness text. Exact duplicate ordered patterns/requirements are a
narrow static shadow check; other unobserved rules are NOT proven unreachable.
Replies clipped to256 scalars with original lengths; full cumulative outputs
must fit8192 scalars. Incomplete traces visibly limit coverage. Exact repetitive
rule templates report at most64 references plus total/truncation metadata.
No installation, live session effects, VADER, I/O or network."
  (let* ((profile (%eliza-study-profile source))
         (rules (vector->list (vector-ref (%eliza-profile-script profile) 0)))
         (rows '()) (static '()) (total 0) (templates '())
         (duplicates '()) (duplicate-count 0))
    (%eliza-script-list "coverage fixtures" inputs 16)
    (when (null? inputs) (error "ELIZA study: needs1..16 fixtures"))
    (for-each (lambda (text) (%eliza-study-input text profile)) inputs)
    ;; Only identical decomposition/requirements in the SAME ordered topic.
    (let scan ((rest rules) (prior '()))
      (unless (null? rest)
        (let* ((rule (car rest))
               (shadow (find (lambda (earlier)
                 (and (eq? (%eliza-rule-topic earlier) (%eliza-rule-topic rule))
                      (equal? (vector-ref earlier 2) (vector-ref rule 2))
                      (equal? (vector-ref earlier 3) (vector-ref rule 3)))) (reverse prior))))
          (when shadow
            (set! static (cons (list (vector-ref rule 0) (vector-ref shadow 0)
                                    'identical-ordered-pattern-and-required) static)))
          (scan (cdr rest) (cons rule prior)))))
    (for-each
      (lambda (rule)
        (let scan ((replies (vector-ref rule 4)) (index 0))
          (unless (null? replies)
            (let* ((key (car replies)) (prior (assoc key templates))
                   (location (list (vector-ref rule 0) index)))
              (if prior
                  (begin
                    (set! duplicate-count (+ duplicate-count 1))
                    (when (< (length duplicates) 64)
                      (set! duplicates (cons (list location (cdr prior) 'exact-template-duplicate) duplicates))))
                  (set! templates (cons (cons key location) templates)))
              (scan (cdr replies) (+ index 1))))))
      rules)
    (for-each
      (lambda (text)
        (let* ((result (%eliza-study-pass (%eliza-study-session profile) text))
               (trace (%eliza-study-field result 'trace))
               (reply (%eliza-study-field result 'reply))
               (events (%eliza-study-field trace 'events))
               (row (append (list (cons 'input (string-copy text))
                                  (cons 'reply (substring reply 0 (min 256 (string-length reply))))
                                  (cons 'reply-length (string-length reply)))
                            (%eliza-study-evidence result)
                            (list (cons 'matches (map (lambda (e) (caadr e))
                                           (filter (lambda (e) (eq? (car e) 'match)) events)))
                                  (cons 'ordered-skips (map cadr
                                           (filter (lambda (e) (eq? (car e) 'ordered-skip)) events)))
                                  (cons 'priority-ties (map cadr
                                           (filter (lambda (e) (and (eq? (car e) 'not-selected)
                                             (eq? (caddr (cadr e)) 'declaration-order))) events)))))))
          (set! total (+ total (string-length reply)))
          (when (> total 8192) (error "ELIZA study: coverage exceeds8192 full output scalars"))
          ;; Equality of full replies, not falsely equal clipped prefixes.
          (let ((earlier (find (lambda (r) (equal? (car r) reply)) rows)))
            (when earlier (set! row (append row (list (cons 'repeated-output-witness
                                            (%eliza-study-field (cdr earlier) 'input)))))))
          (set! rows (cons (cons reply row) rows))))
      inputs)
    (let ((witnesses (map cdr (reverse rows))))
      (list (cons 'version 1) (cons 'kind 'coverage)
            (cons 'profile (eliza-profile-id profile))
            (cons 'profile-version (eliza-profile-version profile))
            (cons 'complete-coverage? #f)
            (cons 'trace-incomplete? (any (lambda (r) (%eliza-study-field r 'truncated?)) witnesses))
            (cons 'exact-ordered-shadows (reverse static))
            (cons 'repetitive-templates (reverse duplicates))
            (cons 'template-duplicate-count duplicate-count)
            (cons 'template-details-truncated? (> duplicate-count 64))
            (cons 'rules
              (map (lambda (r)
                (let* ((id (vector-ref r 0))
                       (selected (filter (lambda (w) (eq? (%eliza-study-field w 'rule) id)) witnesses))
                       (matched (filter (lambda (w) (memq id (%eliza-study-field w 'matches))) witnesses))
                       (skipped (filter (lambda (w) (assq id (%eliza-study-field w 'ordered-skips))) witnesses)))
                  (list (cons 'id id) (cons 'selected (length selected))
                        (cons 'accepted-match-witnesses (map (lambda (w) (%eliza-study-field w 'input)) matched))
                        (cons 'not-tested-witnesses (map (lambda (w) (%eliza-study-field w 'input)) skipped))
                        (cons 'status (if (pair? selected) 'selected-in-fixtures 'not-selected-in-fixtures)))))
                rules))
            (cons 'fixtures witnesses) (cons 'full-output-scalars total)))))

(define (%eliza-study-limit value maximum label)
  (unless (and (exact-integer? value) (<= 1 value maximum))
    (error (string-append "ELIZA study: invalid " label))))

(define (eliza-two-session-study left right start turns input-limit output-limit)
  "(eliza-two-session-study left right start turns input-limit output-limit) -- finite alternating toy.
Profile ids/current descriptors or validated author stages; TWO fresh independent
unscored sessions even for the same profile. A starts with explicit text. Limits:
1..16 turns,1..4096 total input scalars,1..8192 total output scalars; each next
input<=256 scalars/32 words/4 clauses. Stops on blank/quit, oversize next input,
budget, or observed repeated (speaker,input,reply) exchange. Recurrence is NOT
proof of a whole-state cycle. Each accepted exchange retains its actual single-
pass trace; rendering never replies/scores. Generated text is not human sentiment.
Output budget clips retained reply and visibly stops; no network or autonomous loop."
  (%eliza-study-limit turns 16 "turn limit")
  (%eliza-study-limit input-limit 4096 "input limit")
  (%eliza-study-limit output-limit 8192 "output limit")
  (let* ((a (%eliza-study-profile left)) (b (%eliza-study-profile right))
         (sa (%eliza-study-session a)) (sb (%eliza-study-session b)))
    (%eliza-two-session-study sa sb start turns input-limit output-limit)))

;; Shared finite driver; callers must supply fresh private, unscored sessions.
;; Personality studies attach their selector explicitly rather than passing a
;; profile id that would silently exercise legacy replies.
(define (%eliza-two-session-study sa sb start turns input-limit output-limit)
  (%eliza-study-limit turns 16 "turn limit")
  (%eliza-study-limit input-limit 4096 "input limit")
  (%eliza-study-limit output-limit 8192 "output limit")
  (let* ((a (eliza-session-profile sa)) (b (eliza-session-profile sb))
         (rows '()) (seen '()) (used-in 0) (used-out 0)
         (stop 'turn-limit) (repeats '()))
    (%eliza-study-input start a)
    (let loop ((text start) (at 0))
      (when (< at turns)
        (let* ((speaker (if (even? at) 'a 'b)) (s (if (even? at) sa sb))
               (profile (if (even? at) a b))
               (valid (guard (e ((error-object? e) #f)) (%eliza-study-input text profile) #t)))
          (cond
            ((not valid) (set! stop 'next-input-limit))
            ((> (+ used-in (string-length text)) input-limit) (set! stop 'input-budget))
            (else
              (let* ((result (%eliza-study-pass s text)) (reply (%eliza-study-field result 'reply))
                     (trace (%eliza-study-field result 'trace))
                     (room (- output-limit used-out)) (size (string-length reply))
                     (key (list speaker text reply)) (previous (assoc key seen))
                     (repeat-output (find (lambda (r) (and
                       (eq? (%eliza-study-field r 'speaker) speaker)
                       (string=? (%eliza-study-field r 'reply) reply))) rows))
                     (row (list (cons 'turn (+ at 1)) (cons 'speaker speaker)
                                (cons 'input (string-copy text))
                                (cons 'reply (substring reply 0 (min room size)))
                                (cons 'reply-length size) (cons 'reply-truncated? (> size room))
                                (cons 'trace trace))))
                (set! used-in (+ used-in (string-length text)))
                (set! used-out (+ used-out (min room size)))
                (when repeat-output (set! repeats (cons (list 'output (+ at 1)
                     (%eliza-study-field repeat-output 'turn) speaker) repeats)))
                (set! rows (cons row rows))
                (cond
                  ((> size room) (set! stop 'output-budget))
                  ((memq (%eliza-study-field trace 'decision) '(blank quit))
                   (set! stop (%eliza-study-field trace 'decision)))
                  (previous (set! stop 'observed-exchange-recurrence)
                    (set! repeats (cons (list 'exchange (+ at 1) (cdr previous) speaker) repeats)))
                  ((= used-out output-limit) (set! stop 'output-budget))
                  (else (set! seen (cons (cons key (+ at 1)) seen)) (loop reply (+ at 1))))))))))
    (list (cons 'version 1) (cons 'kind 'two-session) (cons 'stop stop)
          (cons 'profiles (list (eliza-profile-id a) (eliza-profile-id b)))
          (cons 'profile-versions (list (eliza-profile-version a) (eliza-profile-version b)))
          (cons 'limits (list turns input-limit output-limit))
          (cons 'input-scalars used-in) (cons 'output-scalars used-out)
          (cons 'repetitions (reverse repeats)) (cons 'turns (reverse rows)))))

(define (eliza-repetition-study source inputs)
  "(eliza-repetition-study profile-or-author inputs) -- compare rotation with opt-in identical-input rejection.
1..16 bounded fixtures; two fresh independent unscored sessions. Rotation runs
normally. The experiment rejects immediately repeated NORMALIZED nonblank/nonquit
input before replying, retains the last accepted input, and does not advance any
counter. Blank/quit bypasses retain that comparison input. Rejected rows have no
trace. Combined full replies must fit8192 scalars. No installation/default change."
  (let* ((profile (%eliza-study-profile source)) (normal (%eliza-study-session profile))
         (rejecting (%eliza-study-session profile)) (last #f) (output 0))
    (%eliza-script-list "repetition fixtures" inputs 16)
    (when (null? inputs) (error "ELIZA study: needs1..16 fixtures"))
    (for-each (lambda (text) (%eliza-study-input text profile)) inputs)
    (let ((rows
        (map (lambda (text)
          (let* ((clauses (%eliza-study-input text profile))
                 (eligible (and (pair? clauses) (not (%eliza-quit-clauses? clauses (%eliza-profile-quits profile)))))
                 (duplicate (and eligible last (equal? clauses last)))
                 (result (%eliza-study-pass normal text))
                 (comparison (if duplicate
                    (list (cons 'rejected? #t) (cons 'reason 'identical-normalized-input))
                    (begin (when eligible (set! last clauses))
                           (%eliza-study-pass rejecting text)))))
            (set! output (+ output (string-length (%eliza-study-field result 'reply))
              (if duplicate 0 (string-length (%eliza-study-field comparison 'reply)))))
            (when (> output 8192) (error "ELIZA study: repetition exceeds8192 full output scalars"))
            (list (cons 'input (string-copy text)) (cons 'rotation result)
                  (cons 'reject-identical comparison))))
          inputs)))
    (list (cons 'version 1) (cons 'kind 'repetition)
      (cons 'profile (eliza-profile-id profile))
      (cons 'profile-version (eliza-profile-version profile))
      (cons 'full-output-scalars output)
      (cons 'fixtures
        rows)))))

(define (eliza-study-lines report)
  "(eliza-study-lines report) -- bounded copied-data summary; never runs either session.
Use the structured report for full witnesses/traces. Not an untrusted deserializer."
  (unless (and (list? report) (equal? (assq 'version report) '(version . 1))
               (memq (%eliza-study-field report 'kind) '(coverage two-session repetition)))
    (error "ELIZA study: expected version1 report"))
  (append (list "Finite authored-rule study; not understanding or human sentiment.")
          (eliza-trace-pretty report 80)))
