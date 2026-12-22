;;; Owned bounded current-fact snapshots. No input owner or world mutation.
(require "../nlp/expert/session/network.lisp")

;; Capture the module path, never resolve components relative to a later caller.
(define %pet-domain-directory
  (string-append
    (string-join (reverse (cdr (reverse (string-split (current-load-path) #\/)))) "/")
    "/domain/"))

(define %pet-snapshot-counter 0)

(define-record-type <pet-cognition>
  (%pet-cognition-new session claims directory baseline snapshots status receipt)
  pet-cognition?
  (session %pet-cognition-session %pet-cognition-session!)
  (claims %pet-cognition-claims %pet-cognition-claims!)
  (directory %pet-cognition-directory)
  (baseline %pet-cognition-baseline)
  (snapshots %pet-cognition-snapshots %pet-cognition-snapshots!)
  (status %pet-cognition-status %pet-cognition-status!)
  (receipt %pet-cognition-receipt %pet-cognition-receipt!))

(define (%pet-new-session)
  (let ((s (expert-session-open)) (ready #f))
    (dynamic-wind
      (lambda () #f)
      (lambda ()
        (for-each (lambda (kind)
                    (expert-session-component! s kind
                      (string-append %pet-domain-directory
                                     (symbol->string kind) ".kb") #f))
                  '(schema rules facts))
        ;; Keep default non-retained publication: each facts snapshot reinstalls
        ;; the bounded domain and discards obsolete derived support graphs.
        ;; Retained incremental mode is a separate, failed qualification path.
        (set! ready #t)
        s)
      (lambda () (unless ready (expert-session-close! s))))))

(define (%pet-reserve-directory)
  (let loop ((attempt 0))
    (when (= attempt 16) (error "pet snapshot directory limit"))
    (set! %pet-snapshot-counter (+ 1 %pet-snapshot-counter))
    (let ((path (string-append "/tmp/pet-cognition-"
                               (number->string %pet-snapshot-counter))))
      (if (or (directory? path) (file-exists? path))
          (loop (+ attempt 1))
          (begin (make-directory path) path)))))

(define (%pet-snapshot-path directory)
  (string-append directory "/current-facts.kb"))

(define (%pet-write-snapshot! path text)
  (when (> (string-length text) 2048) (error "pet snapshot size limit"))
  (let ((port (open-output-file path)) (closed #f))
    (dynamic-wind (lambda () #f)
      (lambda () (display text port))
      (lambda ()
        (unless closed
          (set! closed #t)
          (close-output-port port))))))

(define (%pet-remove-directory! directory)
  (let ((path (%pet-snapshot-path directory)))
    (when (file-exists? path) (delete-file path)))
  ;; Never recursively delete unknown entries or reuse a refused cleanup.
  (delete-file directory))

(define (pet-cognition-open)
  "Acquire one empty VM's session and one private ephemeral snapshot directory.
Foreign/nonempty owners refuse before any file allocation. No concurrent-writer
or filesystem transaction guarantee is made."
  (let ((s (%pet-new-session)) (directory #f) (ready #f))
    (dynamic-wind (lambda () #f)
      (lambda ()
        (set! directory (%pet-reserve-directory))
        (let ((baseline (expert-domain-write-facts (caddr (expert-session-state s)))))
          (%pet-write-snapshot! (%pet-snapshot-path directory) baseline)
          (let ((c (%pet-cognition-new s '() directory baseline 0 'live #f)))
            (set! ready #t)
            c)))
      (lambda ()
        (unless ready
          (expert-session-close! s)
          (when directory (%pet-remove-directory! directory)))))))

(define (%pet-cognition-check c . closing)
  (unless (and (pet-cognition? c) (eq? (%pet-cognition-status c) 'live))
    (error "pet cognition is not live"))
  ;; Public inspection checks the real lease and foreign mutations.
  (let ((s (%pet-cognition-session c)))
    (expert-session-state s)
    (when (and (eq? (expert-session-network s) 'faulted)
               (or (null? closing) (not (car closing))))
      (error "pet cognition inference fault; fresh VM required"))))

(define (pet-cognition-close! c)
  "Close only the owned lease. Cleanup refusal is not permission to reset a VM."
  (%pet-cognition-check c #t)
  (expert-session-close! (%pet-cognition-session c))
  (%pet-cognition-status! c 'closed)
  (%pet-cognition-claims! c '())
  (%pet-cognition-session! c #f)
  (%pet-cognition-receipt! c #f)
  (%pet-remove-directory! (%pet-cognition-directory c)))

(define (pet-cognition-cancel! c)
  "Explicit application cancellation, not a physical Host+C certification.
Cancel once closes only this lease/files. Repeating it is an inert false reply."
  (unless (pet-cognition? c) (error "invalid pet cognition"))
  (if (memq (%pet-cognition-status c) '(closed cancelled)) #f
      (begin
        (pet-cognition-close! c)
        (%pet-cognition-status! c 'cancelled)
        #t)))

(define (call-with-pet-cognition procedure)
  (let ((c (pet-cognition-open)))
    (dynamic-wind (lambda () #f)
      (lambda () (procedure c))
      (lambda () (when (eq? (%pet-cognition-status c) 'live)
                   (pet-cognition-close! c))))))

(define (%pet-level? value)
  (and (integer? value) (exact? value) (<= 0 value 100)))
(define (%pet-observed-object? value)
  (or (eq? value #f)
      (and (string? value) (<= 1 (string-length value) 32)
           (every (lambda (ch) (and (not (char=? ch #\"))
                                   (>= (char->integer ch) 32)
                                   (<= (char->integer ch) 126)))
                  (string->list value)))))
(define (%pet-reading predicate value)
  (list (list "pet" predicate value) #f 1 #f))

(define (%pet-snapshot-text c hunger energy food bed)
  (string-append (%pet-cognition-baseline c) "\n"
    "hunger(pet," (number->string hunger) ")\n"
    "energy(pet," (number->string energy) ")\n"
    (if food (string-append "observes-food(pet,\"" food "\")\n") "")
    (if bed (string-append "observes-bed(pet,\"" bed "\")\n") "")))

(define (pet-cognition-observe! c hunger energy food bed)
  "Inject a complete current observation snapshot, not derived needs.
The public facts-component replacement clears Undo and preserves the lease/rules.
One private /tmp file is replaced, never appended. Source text is data, not Lisp.
No unbounded history, private mutation or arbitrary-effect rollback."
  (%pet-cognition-check c)
  (unless (and (%pet-level? hunger) (%pet-level? energy)
               (%pet-observed-object? food) (%pet-observed-object? bed))
    (error "invalid pet observation snapshot"))
  (let ((next (append (list (%pet-reading 'hunger hunger)
                           (%pet-reading 'energy energy))
                     (if food (list (%pet-reading 'observes-food (string-copy food))) '())
                     (if bed (list (%pet-reading 'observes-bed (string-copy bed))) '()))))
    (if (equal? next (%pet-cognition-claims c)) #f
        (let ((s (%pet-cognition-session c)))
          (let* ((text (%pet-snapshot-text c hunger energy food bed))
                 (facts (expert-domain-read-facts "<pet-snapshot>" text))
                 (state (expert-session-state s)))
            ;; Parse/schema validation precedes scratch file effects. The
            ;; component API revalidates and clears fact Undo after publication.
            (expert-domain-stage (cadr state) facts (cadddr state))
            (let ((path (%pet-snapshot-path (%pet-cognition-directory c))))
              (%pet-write-snapshot! path text)
              (expert-session-component! s 'facts path #f))
            (%pet-cognition-claims! c next)
            (%pet-cognition-snapshots! c (+ 1 (%pet-cognition-snapshots c)))
            #t)))))

(define (pet-cognition-reconcile! c)
  (%pet-cognition-check c)
  (expert-session-forward! (%pet-cognition-session c)))

(define (pet-cognition-goals c)
  "Backward-supported goal names after explicit reconciliation. Not a planner."
  (%pet-cognition-check c)
  (let ((s (%pet-cognition-session c)))
    (unless (eq? (expert-session-network s) 'clean)
      (error "pet cognition requires reconciliation"))
    (let ((goals (sort (map (lambda (env) (expert-walk '?goal env))
                            (expert-session-query s "goal(pet,?goal)")) string<?)))
      (unless (and (<= (length goals) 2)
                   (every (lambda (goal) (member goal '("feed" "rest"))) goals))
        (error "pet goal vocabulary bound"))
      goals)))

(define (pet-cognition-step! c tick hunger energy food bed)
  "One explicit simulation-tick receipt, independent of wall/calendar clocks.
This drives observation/reconciliation only, not physiology or action execution.
Keep one copied receipt; unchanged observations may still advance the tick."
  (%pet-cognition-check c)
  (unless (and (integer? tick) (exact? tick) (<= 0 tick 2147483647)
               (or (not (%pet-cognition-receipt c))
                   (> tick (cdr (assq 'tick (%pet-cognition-receipt c))))))
    (error "pet tick must strictly advance within 0..2147483647"))
  (let ((changed (pet-cognition-observe! c hunger energy food bed)))
    (pet-cognition-reconcile! c)
    (let ((receipt (list (cons 'tick tick) (cons 'changed changed)
                         (cons 'status 'complete)
                         (cons 'goals (pet-cognition-goals c)))))
      ;; Store and return different data graphs; callers cannot mutate the
      ;; internal clock receipt through an inspector result.
      (%pet-cognition-receipt! c
        (list (cons 'tick tick) (cons 'changed changed) (cons 'status 'complete)
              (cons 'goals (map string-copy (cdr (assq 'goals receipt))))))
      receipt)))

(define (pet-cognition-statistics c)
  (%pet-cognition-check c)
  (let ((s (%pet-cognition-session c)))
    (append (list (cons 'epochs 1)
                  (cons 'snapshots (%pet-cognition-snapshots c))
                  (cons 'history (expert-session-history-count s)))
            (expert-session-network-statistics s))))

(define (pet-cognition-reasons c predicate value)
  (%pet-cognition-check c)
  (let ((s (%pet-cognition-session c)))
    (unless (eq? (expert-session-network s) 'clean)
      (error "pet cognition requires reconciliation"))
    (expert-session-network-reasons s (list "pet" predicate value))))
