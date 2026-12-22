;;; Optional data-only observation of the same responder pass. Quiet on require.
;;; Not a new matching engine, an LLM reasoning trace or an external callback API.
(library eliza-trace
  (export eliza-reply/trace eliza-trace-copy eliza-trace-lines
          eliza-trace-pretty eliza-trace-syntax eliza-trace-rows))
(require "../core/eliza.lisp")
(require "syntax.lisp")

(define %eliza-trace-event-limit 128)
(define %eliza-trace-character-limit 16384)
(define %eliza-trace-node-limit 4096)

(define (%eliza-trace-copy-data value budget depth limit)
  "(%eliza-trace-copy-data value budget depth limit) -- bounded copies of plain trace data.
Budget is #(remaining-string-scalars remaining-data-nodes truncated?). No opaque
records, ports, procedures or other authority are copied. Cdr traversal does not
increase nesting depth; node exhaustion also terminates accidental cyclic lists."
  (define (cut marker)
    (vector-set! budget 2 #t)
    marker)
  (if (or (> depth limit) (= (vector-ref budget 1) 0))
      (cut 'truncated)
      (begin
        (vector-set! budget 1 (- (vector-ref budget 1) 1))
        (cond
          ((string? value)
           (let* ((room (vector-ref budget 0)) (length (string-length value))
                  (used (min room length)))
             (vector-set! budget 0 (- room used))
             (cond ((<= length room) (string-copy value))
                   ((>= room 3) (cut (string-append (substring value 0 (- room 3)) "...")))
                   ((> room 0) (cut (substring value 0 room)))
                   (else (cut 'truncated)))))
          ((pair? value)
           (cons (%eliza-trace-copy-data (car value) budget (+ depth 1) limit)
                 (%eliza-trace-copy-data (cdr value) budget depth limit)))
          ((or (null? value) (symbol? value) (boolean? value) (number? value)) value)
          (else (cut 'unsupported))))))

(define (eliza-reply/trace session text)
  "(eliza-reply/trace session text) -- return ((reply . string) (trace . data)) from ONE decision pass.
Same input validation, reply, rotation, topic and scoring effects as eliza-reply.
Trace API version 1 contains decision/rule/priority, chronological events, event
counts and explicit truncation metadata. At most 128 events, 16384 copied string
scalars, 4096 copied data nodes and depth 8, plus fixed event/schema wrappers.
Optional failures contains bounded actual-path reason counts, even when detail
is truncated. Per-clause pattern misses are aggregated, not chronological events.
Full reply and compact final decision survive detail truncation. No transcript
is saved, and no trace is kept in the ELIZA session. Invalid input/scoring throws
as usual; no partial trace is returned. Invalid script installation changes no
active policy/session state. Tampering with private internals is unsupported."
  (%eliza-reply/trace-pass session text %eliza-reply-engine))

(define (%eliza-reply/trace-pass session text engine)
  "Private collector seam: observe one trusted engine pass, never rerun it.
The public entry uses the stale-checking engine; authoring uses its validated
detached snapshot with a fresh unscored session."
  (let ((events '()) (total 0) (omitted 0) (retained 0)
         (decision #f) (rule #f) (priority #f) (profile #f) (profile-version #f)
          (response-selection #f) (topic-selection #f) (failures '())
        (budget (vector %eliza-trace-character-limit %eliza-trace-node-limit #f)))
    (define (emit kind data)
      ;; Fixed vocabulary/counts survive detail truncation; no user text here.
      (let ((reason (case kind
                      ((pattern-miss required-empty ordered-skip) kind)
                      ((failure) (car data))
                      (else #f))))
        (when reason
          (let ((entry (assq reason failures)))
            (if entry (set-cdr! entry (+ (cdr entry) 1))
                (set! failures (append failures (list (cons reason 1))))))))
      ;; Compact actual selection survives the ordinary chronological event quota.
      (when (eq? kind 'response-selection)
        (set! response-selection
           (%eliza-trace-copy-data data (vector 1024 512 #f) 0 8)))
      (when (eq? kind 'structured-topics)
        ;; Compact scalar fields + actual bounded leaf supports, not a truncated
        ;; whole alist whose tail could become improper after a large proof.
        (let* ((entry (assq 'eligibility data)) (row (and entry (cdr entry)))
               (compact (append
                 (filter (lambda (p) (memq (car p) '(version source-turn input-source storage
                   extraction-rule stored-id reason selected-id source-id source-excerpt rank hits age))) data)
                 (list (cons 'eligibility-supports (and row (caddr row)))))))
          (set! topic-selection (%eliza-trace-copy-data compact (vector 2048 1024 #f) 0 12))))
      (when (eq? kind 'profile)
        (set! profile (car data)) (set! profile-version (cadr data)))
      ;; The final route is fixed-size trusted policy data. Keep it even after
      ;; the detailed trace fills up; never lose "why fallback/memory/rule".
      (when (eq? kind 'decision)
        (set! decision (car data))
         (if (eq? decision 'rule)
          ;; Compact fields bypass detail truncation, never the authority/type
          ;; boundary. Tampering with private active data remains unsupported.
           (begin
             (unless (and (symbol? (cadr data)) (number? (caddr data)))
               (error "ELIZA trace: invalid trusted rule identity or priority"))
             (set! rule (cadr data)) (set! priority (caddr data)))
           (begin (set! rule #f) (set! priority #f))))
      ;; Per-clause misses are counted only. Keeping them all would evict the
      ;; existing match/delegation evidence in large profiles; rule-miss retains
      ;; the chronological rule-level witness. Detail quotas remain unchanged.
      (unless (eq? kind 'pattern-miss)
        (set! total (+ total 1))
        (if (or (= retained %eliza-trace-event-limit)
                (= (vector-ref budget 0) 0) (= (vector-ref budget 1) 0))
            (begin (set! omitted (+ omitted 1)) (vector-set! budget 2 #t))
            (begin
              (set! events (cons (list kind (%eliza-trace-copy-data data budget 0 8)) events))
              (set! retained (+ retained 1))))))
    (let ((reply (engine session text emit)))
      (list
        (cons 'reply (string-copy reply))
        (cons 'trace
          (append (list (cons 'version 1) (cons 'decision decision) (cons 'rule rule) (cons 'priority priority)
                (cons 'profile profile) (cons 'profile-version profile-version)
                 (cons 'response-selection response-selection)
                 (cons 'failures failures)
                (cons 'events (reverse events)) (cons 'event-count total) (cons 'omitted-events omitted)
                (cons 'truncated? (vector-ref budget 2))
                (cons 'characters (- %eliza-trace-character-limit (vector-ref budget 0)))
                (cons 'data-nodes (- %eliza-trace-node-limit (vector-ref budget 1))))
            (if topic-selection (list (cons 'topic-selection topic-selection)) '())))))))

(define (%eliza-trace-check trace)
  "(%eliza-trace-check trace) -- require the version-1 schema, not arbitrary executable objects."
  (unless (and (list? trace)
               (equal? (assq 'version trace) '(version . 1))
               (assq 'events trace) (list? (cdr (assq 'events trace)))
               (<= (length (cdr (assq 'events trace))) %eliza-trace-event-limit)
                (assq 'decision trace)
                (or (not (assq 'message-id trace))
                    (let ((id (cdr (assq 'message-id trace))))
                      (and (exact-integer? id) (<= 1 id 2147483647))))
               (memq (cdr (assq 'decision trace)) '(rule memory fallback blank quit))
               (every (lambda (key) (assq key trace))
                      '(rule priority event-count omitted-events truncated? characters data-nodes))
               (or (not (assq 'profile trace))
                   (and (symbol? (cdr (assq 'profile trace))) (assq 'profile-version trace)
                        (exact-integer? (cdr (assq 'profile-version trace)))
                        (> (cdr (assq 'profile-version trace)) 0)))
               (if (eq? (cdr (assq 'decision trace)) 'rule)
                   (and (symbol? (cdr (assq 'rule trace))) (number? (cdr (assq 'priority trace))))
                   (and (not (cdr (assq 'rule trace))) (not (cdr (assq 'priority trace)))))
               (boolean? (cdr (assq 'truncated? trace)))
               (every (lambda (key)
                        (let ((value (cdr (assq key trace))))
                          (and (exact-integer? value) (>= value 0))))
                      '(event-count omitted-events characters data-nodes))
               (= (cdr (assq 'event-count trace))
                  (+ (length (cdr (assq 'events trace))) (cdr (assq 'omitted-events trace))))
               (<= (cdr (assq 'characters trace)) %eliza-trace-character-limit)
                (<= (cdr (assq 'data-nodes trace)) %eliza-trace-node-limit)
                (or (not (assq 'failures trace))
                    (let ((failures (cdr (assq 'failures trace))))
                       (and (list? failures) (<= (length failures) 9)
                           (every (lambda (entry)
                             (and (pair? entry) (memq (car entry)
                                    '(pattern-miss required-empty ordered-skip target-miss
                                       no-candidate policy-disabled-recall recall-not-due memory-empty unaligned-reflection))
                                  (exact-integer? (cdr entry)) (> (cdr entry) 0))) failures)
                           (= (length (delete-duplicates (map car failures))) (length failures)))))
               (every (lambda (event)
                        (and (list? event) (= (length event) 2)
                             (memq (car event)
                                '(profile normalized match required-empty pattern-miss ordered-skip failure rule-miss selected not-selected
                                     insertion raw-insertion assembled rotation memory memory-count scoring decision delegation recall-policy choice
                                      study-policy study-keyword study-clock study-hash study-replay response-selection structured-topics personality emotion
                                      regex-match regex-work))))
                      (cdr (assq 'events trace))))
    (error "ELIZA trace: expected version-1 decision data")))

(define (eliza-trace-copy trace)
  "(eliza-trace-copy trace) -- independent copy of a returned trace, including strings.
The larger copy-node/depth allowances include the original event/schema wrappers.
It never calls the responder/scorer or keeps a session reference. Not a general
untrusted-data deserializer; pass a trace produced by eliza-reply/trace."
  (%eliza-trace-check trace)
  (%eliza-trace-copy-data trace (vector %eliza-trace-character-limit 8192 #f) 0 12))

(define (%eliza-trace-text value)
  "(%eliza-trace-text value) -- bounded human-readable rendering of already bounded data.
Printing data does not read/evaluate it as Lisp. Trace line width/reflow is a UI concern."
  (let ((text (with-output-to-string (lambda () (write value)))))
    (if (> (string-length text) 2048) (string-append (substring text 0 2045) "...") text)))

(define (eliza-trace-lines trace)
  "(eliza-trace-lines trace) -- fresh explanatory lines, without replaying any conversation.
Numbers in match events are one-based clauses/captures; rotation indices are
zero-based used/next values. Events are observations, not speculative reasoning.
Each datum display is capped at 2048 characters. Trace text can contain user data."
  (%eliza-trace-check trace)
  (let ((decision (cdr (assq 'decision trace)))
        (rule (cdr (assq 'rule trace))) (priority (cdr (assq 'priority trace))))
    (append
      (%eliza-trace-summary-lines trace)
      (map
        (lambda (event)
          (string-append
            (case (car event)
              ((profile) "Profile (id version): ")
              ((normalized) "Normalized clauses: ")
               ((match) "Match (id priority clause pattern captures missing): ")
               ((regex-match) "Regex match (normalized clause,names and scalar spans): ")
               ((regex-work) "Regex conservative work budget: ")
              ((required-empty) "Rejected empty required capture: ")
              ((pattern-miss) "Pattern missed (rule clause): ")
              ((ordered-skip) "Ordered decomposition not tested (rule topic): ")
              ((failure) "Selection/recall failure reason: ")
              ((rule-miss) "No accepted match (id clauses tried): ")
              ((selected) "Selected candidate (id priority previous reason): ")
              ((not-selected) "Candidate lost (id winner reason): ")
               ((insertion) "Insertion (purpose capture original reflected): ")
               ((raw-insertion) "Raw insertion (purpose capture original inserted): ")
              ((assembled) "Reassembly (purpose template text): ")
               ((rotation) "Rotation (id used next count template): ")
               ((delegation) "Delegation (source target step result): ")
                ((recall-policy) "Recall timing (policy completed-turn state): ")
                 ((choice) "Choice offer (receipt title option-count): ")
               ((study-policy) "Research policy (kind storage deduplicate? capacity): ")
               ((study-keyword) "Historical scan (raw substituted rank topic selection): ")
               ((study-clock) "Historical LIMIT (before after boundary): ")
               ((study-hash) "Historical memory hash and index: ")
               ((study-replay) "Explicit raw replay (no scoring/collection): ")
              ((memory) "Topic memory action: ")
              ((memory-count) "Topic memory count: ")
              ((scoring) "Optional scoring: ")
               ((decision) "Final reply route: ")
                ((response-selection) "Actual wording-based reply selection: ")
                 ((personality) "Actual task strategy / authored traits: ")
                 ((emotion) "Fictional emotion transition (not user emotion): ")
                ((structured-topics) "Structured topic decision (eligibility separate from rank): ")
              (else "Event: "))
            (%eliza-trace-text (cadr event))))
        ;; Keep the readable view focused; the structured event list still has
        ;; every chronological no-match record for detailed inspection.
        (let keep ((events (cdr (assq 'events trace))) (out '()))
          (if (null? events) (reverse out)
              (keep (cdr events) (if (memq (caar events) '(rule-miss pattern-miss)) out (cons (car events) out))))))
      (list
        (string-append "Rules without an accepted match: "
          (%eliza-trace-text
            (let misses ((events (cdr (assq 'events trace))) (out '()))
              (if (null? events) (reverse out)
                  (misses (cdr events)
                    (if (eq? (caar events) 'rule-miss) (cons (cadar events) out) out))))))))))

(define (%eliza-trace-summary-lines trace)
  "(%eliza-trace-summary-lines trace) -- fixed summary without rendering all detailed events."
  (let ((selection (and (assq 'response-selection trace)
                         (cdr (assq 'response-selection trace))))
        (topics (and (assq 'topic-selection trace) (cdr (assq 'topic-selection trace)))))
   (append (list (string-append "Actual ELIZA rule trace - not LLM reasoning"
           (if (assq 'message-id trace)
               (string-append " | message #" (number->string (cdr (assq 'message-id trace)))) "")
          (if (assq 'profile trace)
              (string-append " | " (%eliza-trace-text (cdr (assq 'profile trace)))
                             " v" (%eliza-trace-text (cdr (assq 'profile-version trace)))) ""))
        (if (eq? (cdr (assq 'decision trace)) 'rule)
            (string-append "Decision: rule " (%eliza-trace-text (cdr (assq 'rule trace)))
                            ", priority " (%eliza-trace-text (cdr (assq 'priority trace)))
                            (if selection
                                (string-append " | "
                                  (%eliza-trace-text (cdr (assq 'reason selection)))
                                  (if (cdr (assq 'template-id selection))
                                      (string-append " / " (%eliza-trace-text (cdr (assq 'template-id selection)))) ""))
                                ""))
            (string-append "Decision: " (%eliza-trace-text (cdr (assq 'decision trace)))))
        (string-append "Events: " (%eliza-trace-text (cdr (assq 'event-count trace)))
                       " | omitted: " (%eliza-trace-text (cdr (assq 'omitted-events trace)))
                         " | truncated: " (%eliza-trace-text (cdr (assq 'truncated? trace)))))
      (if (assq 'failures trace)
          (list (string-append "Failure observations (counts, not understanding): "
                  (%eliza-trace-text (cdr (assq 'failures trace))))) '())
     (if topics
       (list (string-append "Structured topics: " (%eliza-trace-text (cdr (assq 'reason topics)))
         " | topic " (%eliza-trace-text (cdr (assq 'selected-id topics)))
         " | source " (%eliza-trace-text (cdr (assq 'source-id topics))))
         "Expert eligibility support is separate from conversational relevance.") '()))))

;;; Presentation below operates on copied data, never on executable source.
;;; Its shared token colors are display-only, not trusted REPL prompt metadata.

(define (eliza-trace-pretty value width)
  "(eliza-trace-pretty value width) -- indented display lines for copied plain Lisp data.
Width is 8..512 cells. Prefer a flat form when it fits; otherwise hang list
children under their head and align closing parentheses. Long atoms are display-
wrapped, not evaluated or promised as round-trip source. Per block: 2048 copied
string scalars, 4096 data nodes, 96 output rows, depth 10. No opaque objects."
  (unless (and (exact-integer? width) (<= 8 width 512))
    (error "ELIZA trace: invalid pretty width"))
  (let* ((budget (vector 2048 4096 #f))
         (data (%eliza-trace-copy-data value budget 0 8))
         (remaining 95) (characters 8100) (clipped? (vector-ref budget 2)))
    (define (line text)
      (if (or (= remaining 0) (<= characters 1))
          (begin (set! clipped? #t) '())
          (let ((used (min (string-length text) (- characters 1))))
            (when (< used (string-length text)) (set! clipped? #t))
            (set! remaining (- remaining 1)) (set! characters (- characters used 1))
            (list (substring text 0 used)))))
    (define (atom text indent)
      (let ((indent (min indent (- width 1))))
        (let loop ((start 0) (out '()))
          (if (>= start (string-length text)) out
              (let ((end (min (string-length text) (+ start (- width indent)))))
                (if (= remaining 0)
                    (begin (set! clipped? #t) out)
                    (loop end (append out (line (string-append (make-string indent #\space)
                                                              (substring text start end)))))))))))
    (define (render datum indent depth)
      (let* ((indent (min indent (- width 1))) (flat (%eliza-trace-text datum)))
        (cond ((= remaining 0) (set! clipped? #t) '())
              ((> depth 10) (set! clipped? #t) (atom "..." indent))
              ((<= (+ indent (string-length flat)) width)
               (line (string-append (make-string indent #\space) flat)))
              ((and (pair? datum) (list? datum))
               (let* ((head (car datum))
                      (hang? (and (not (pair? head)) (not (null? head))
                                  (< (+ indent 1 (string-length (%eliza-trace-text head))) width)))
                      (open (string-append (make-string indent #\space) "("
                                           (if hang? (%eliza-trace-text head) "")))
                      (children (if hang? (cdr datum) datum))
                      (rows (append (line open)
                              (apply append
                                (map (lambda (child) (render child (+ indent 2) (+ depth 1))) children)))))
                 (append rows (line (string-append (make-string indent #\space) ")")))))
              (else (atom flat indent)))))
    (let ((rows (render data 2 0)))
      (if clipped? (append rows (list (if (>= width 25) "; display details clipped" "; ...")))
          rows))))

(define (%eliza-trace-list-prefix values count)
  "(%eliza-trace-list-prefix values count) -- bounded list prefix without take/drop dependencies."
  (let loop ((values values) (left count) (out '()))
    (if (or (null? values) (= left 0)) (reverse out)
        (loop (cdr values) (- left 1) (cons (car values) out)))))

(define (%eliza-trace-code-rows value width)
  "(%eliza-trace-code-rows value width) -- project lexical spans onto pretty physical rows.
Lex the whole block first, preserving string/escape colors across display wraps."
  (let* ((lines (eliza-trace-pretty value width))
         (text (string-join lines "\n"))
         (spans (eliza-trace-syntax text)))
    (let loop ((lines lines) (start 0) (out '()))
      (if (null? lines) (reverse out)
          (let* ((line (car lines)) (end (+ start (string-length line)))
                 (local
                   (let project ((spans spans) (out '()))
                     (if (null? spans) (reverse out)
                         (let ((span (car spans)))
                           (project (cdr spans)
                             (if (and (< (car span) end) (> (cadr span) start))
                                 (cons (list (- (max start (car span)) start)
                                             (- (min end (cadr span)) start) (caddr span)) out)
                                 out)))))))
            (loop (cdr lines) (+ end 1) (cons (list 'trace-code line local) out)))))))

(define (%eliza-trace-text-rows role text width)
  "(%eliza-trace-text-rows role text width) -- bounded display wraps for headings/notes."
  (let loop ((start 0) (out '()))
    (if (>= start (string-length text)) (if (null? out) (list (list role "")) (reverse out))
        (let ((end (min (string-length text) (+ start width))))
          (loop end (cons (list role (substring text start end)) out))))))

(define (%eliza-trace-event-fields event)
  "(%eliza-trace-event-fields event) -- readable labeled data, not invented explanations.
Incomplete/truncated payloads remain visible as original data."
  (let* ((kind (car event)) (data (cadr event))
         (names (case kind
                  ((match required-empty) '(rule priority clause pattern captures empty-required-capture))
                  ((selected) '(rule priority previous reason))
                  ((not-selected) '(rule winner reason))
                  ((rotation) '(rule used-index next-index template-count template))
                   ((insertion) '(purpose capture original reflected))
                   ((raw-insertion) '(purpose capture original inserted))
                  ((assembled) '(purpose template result))
                  ((memory-count) '(phase topics))
                   ((scoring) '(status)) ((profile) '(profile version))
                   ((study-policy) '(kind storage deduplicate? capacity))
                   ((study-keyword) '(raw substituted rank topic selection))
                   ((study-clock) '(before after boundary))
                   ((study-replay) '(storage scoring collection))
                  (else #f))))
    (cond
      ((and names (list? data) (= (length data) (length names)))
       (let zip ((names names) (values data) (out '()))
         (if (null? names) (reverse out)
             (zip (cdr names) (cdr values) (cons (list (car names) (car values)) out)))))
      ((and (eq? kind 'memory) (list? data) (<= 2 (length data) 3))
       (append (list (list 'action (car data)) (list 'topic (cadr data)))
               (if (= (length data) 3) (list (list 'evicted (caddr data))) '())))
      (else (list data)))))

(define (eliza-trace-rows trace width)
  "(eliza-trace-rows trace width) -- sectioned, pretty, syntax-colored trace rows.
Rows are (role text [spans]); spans are scalar (start end kind), not executable
callbacks. At most 2048 display rows. Structured trace data, replies and all
session effects remain unchanged. This is a data display, not REPL highlighting."
  (%eliza-trace-check trace)
  (unless (and (exact-integer? width) (<= 8 width 512))
    (error "ELIZA trace: invalid presentation width"))
  (let* ((summary (%eliza-trace-summary-lines trace))
         (rows
           (append
             (%eliza-trace-text-rows 'trace-title (car summary) width)
             (%eliza-trace-text-rows 'trace-summary (cadr summary) width)
              (%eliza-trace-text-rows 'trace-note (caddr summary) width)
              (apply append (map (lambda (line) (%eliza-trace-text-rows 'trace-summary line width))
                                (cdddr summary)))
             (apply append
               (map
                 (lambda (event)
                    (cond ((memq (car event) '(rule-miss pattern-miss)) '())
                         ((memq (car event) '(memory-count scoring profile))
                          (%eliza-trace-text-rows 'trace-note
                            (string-append (case (car event) ((scoring) "Scoring: ") ((profile) "Profile: ") (else "Topics: "))
                                           (%eliza-trace-text (cadr event))) width))
                         (else
                          (append (list (list 'trace-note ""))
                         (%eliza-trace-text-rows 'trace-heading
                           (case (car event)
                             ((profile) "CONVERSATION PROFILE")
                              ((normalized) "NORMALIZED INPUT") ((match) "MATCHED RULE")
                              ((regex-match) "REGEX CLAUSE / NAMED SCALAR CAPTURES")
                              ((regex-work) "CONSERVATIVE REGEX WORK BUDGET")
                              ((required-empty) "REJECTED EMPTY CAPTURE") ((selected) "RULE SELECTED")
                              ((ordered-skip) "ORDERED DECOMPOSITION NOT TESTED")
                              ((failure) "SELECTION / RECALL FAILURE")
                             ((not-selected) "CANDIDATE NOT SELECTED") ((rotation) "RESPONSE ROTATION")
                              ((insertion) "CAPTURE REFLECTION")
                              ((raw-insertion) "RAW CAPTURE INSERTION") ((assembled) "REASSEMBLY")
                             ((memory) "TOPIC MEMORY") ((memory-count) "TOPIC COUNT")
                              ((scoring) "OPTIONAL SCORING") ((decision) "FINAL REPLY ROUTE")
                               ((response-selection) "VADER-AWARE REPLY SELECTION")
                               ((personality) "TASK STRATEGY / AUTHORED TRAITS")
                               ((emotion) "FICTIONAL EMOTION DRIFT / NOT USER EMOTION")
                               ((structured-topics) "EXPERT TOPIC MEMORY / RELEVANCE")
                              ((study-policy) "RESEARCH MEMORY POLICY") ((study-keyword) "HISTORICAL KEYWORD SCAN")
                              ((study-clock) "HISTORICAL LIMIT") ((study-hash) "HISTORICAL HASH")
                              ((study-replay) "EXPLICIT RAW REPLAY")
                             (else "DETAIL"))
                           width)
                         (apply append
                           (map (lambda (datum) (%eliza-trace-code-rows datum width))
                                (%eliza-trace-event-fields event)))))))
                 (cdr (assq 'events trace)))))))
    (if (> (length rows) 2048)
        (append (%eliza-trace-list-prefix rows 2047) (list (list 'trace-note "; display rows clipped")))
        rows)))
