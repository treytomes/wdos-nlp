;;; Phase19 shared independent corpus. NOT implementations of the named bots.
(library eliza-traditions
  (export eliza-tradition-cases eliza-tradition-baseline eliza-tradition-features))
(require "failures.lisp")

(define %eliza-tradition-corpus
  '((repetition ("I feel ready" "I feel ready" "I feel ready"))
    (ambiguity ("I need rest. I want help."))
    (off-topic ("quartz lantern"))
    (context-shift ("My garden grows herbs" "I want to repair a chair" "garden"))
    (contradiction ("My garden grows herbs" "My garden does not grow herbs" "garden"))
    (code-as-text ("(display \"a harmless phrase\")"))
    (blank-and-quit ("" "bye"))
    (malformed-input (oversized-scalars 4097))
    (bot-pair ("Hello" 6 1024 2048))))

(define (eliza-tradition-cases)
  "(eliza-tradition-cases) -- copied nine-case independent comparison corpus, API1.
Cases are authored here, not historical transcripts or collected conversations.
Malformation is a finite generator recipe, never code from an input string.
They ask comparison questions; no PARRY/Jabberwacky/A.L.I.C.E. outputs are known."
  (%eliza-author-owned %eliza-tradition-corpus))

(define %eliza-tradition-feature-plan
  '(((id . categories) (source . A2) (status . reuse-existing) (target . eliza)
     (mechanism . "Versioned Lisp rules and author validation, not AIML categories.")
     (witness . "Reject invalid declarations before changing an independent profile."))
    ((id . captures) (source . A1) (status . reuse-existing) (target . eliza)
     (mechanism . "Existing matcher captures and capture-local reflection.")
     (witness . "Inspect numbered captures without claiming AIML wildcard parity."))
    ((id . precedence) (source . A1) (status . reuse-existing) (target . eliza)
     (mechanism . "Explicit ELIZA rank and ordered decomposition, not Graphmaster ordering.")
     (witness . "Show both competing rules and why the actual winner was selected."))
    ((id . previous-reply) (source . A2) (status . proposed) (target . opt-in-eliza)
     (mechanism . "One copied last successful reply plus its rule id, scoped to one session.")
     (witness . "A fragment follows the last reply only in that session; reset clears it."))
    ((id . topic-context) (source . A2) (status . proposed) (target . opt-in-eliza)
     (mechanism . "Explicit conversation topic, separate from Phase27 recalled user records.")
     (witness . "Topic shift and explicit clear remove eligibility, not a global KB."))
    ((id . redirects) (source . A2) (status . proposed) (target . opt-in-eliza)
     (mechanism . "Reuse delegation; distinguish target rematching from new text normalization.")
     (witness . "A bounded redirect cycle refuses without a second score or state commit."))
    ((id . predicates) (source . A2) (status . proposed) (target . opt-in-eliza)
     (mechanism . "Allowlisted session slots for authored data, not inferred user traits.")
     (witness . "Explicit correction and forgetting affect only the owning session."))
    ((id . conditions) (source . A2) (status . proposed) (target . opt-in-eliza)
     (mechanism . "Finite declarative slot tests; proof-bearing inference stays in nlp/expert.")
     (witness . "Missing and false differ; record the branch without evaluating input."))
    ((id . alternatives) (source . A2) (status . reuse-existing) (target . eliza)
     (mechanism . "Existing deterministic rotation/choice; no AIML random distribution claim.")
     (witness . "Identical inputs rotate in one session and restart independently in another."))
    ((id . history) (source . A2) (status . proposed) (target . opt-in-eliza)
     (mechanism . "Bounded explicit copied turn history, not transcript collection or training.")
     (witness . "Overflow and reset have declared behavior; no implicit file write."))
    ((id . external-effects) (source . A2) (status . excluded) (target . documentation-only)
     (mechanism . "No AIML parser, scripting, entities, applets, executable input or network effects.")
     (witness . "Code-looking input stays text; no compatibility or historical output claim."))))

(define (eliza-tradition-features)
  "(eliza-tradition-features) -- copied API1 AIML-inspired native feature PLAN, not an interpreter.
Eleven source-labeled ideas distinguish existing mechanisms, proposed opt-in work
and excluded effects. Witnesses are future acceptance requirements, not observed
results. No rules are installed, conversation state changed or input evaluated.
See docs/eliza/TRADITION-FEATURES.md for bounds, failure ordering and sibling plans."
  (list (cons 'version 1) (cons 'evidence 'design)
        (cons 'implemented? #f) (cons 'aiml-compatible? #f)
        (cons 'features (%eliza-author-owned %eliza-tradition-feature-plan))))

(define (eliza-tradition-baseline source)
  "(eliza-tradition-baseline profile-or-author) -- observed LOCAL ELIZA baseline, not a historical comparison.
Each of nine fixed cases owns fresh unscored sessions; sequential conversational
cases preserve within-case state only. Normal inputs use Phase16's256-scalar/
32-word/4-clause limits. One generated4097-scalar input observes the unchanged
core refusal; no exception is disguised as a reply. Bot pair uses two independent
sessions and explicit6/1024/2048 limits. Reports contain actual single-pass traces,
clipped256-scalar replies with lengths and an8192 full-output budget across normal
cases. No registry changes, scorer, topic adapter, network, archived execution,
training or stored transcript. Other traditions are explicitly not-observed."
  (let* ((profile (%eliza-study-profile source)) (total 0)
         (rows
          (map
            (lambda (case)
              (let ((id (car case)) (inputs (cadr case))
                    (session (%eliza-study-session profile)))
                (list (cons 'id id) (cons 'evidence 'local-observed)
                  (cons 'result
                    (cond
                      ((eq? id 'malformed-input)
                       (let ((rejection
                         (guard (e ((error-object? e)
                           (list (cons 'rejected? #t)
                                 (cons 'error (string-copy (error-object-message e))))))
                           (%eliza-study-pass session (make-string (cadr inputs) #\x)) #f)))
                         (unless rejection (error "ELIZA traditions: oversized core input unexpectedly accepted"))
                         rejection))
                      ((eq? id 'bot-pair)
                       (eliza-two-session-study source source (car inputs) (cadr inputs)
                                                (caddr inputs) (cadddr inputs)))
                      (else
                        (map (lambda (text)
                          (%eliza-study-input text profile)
                          (let* ((result (%eliza-study-pass session text))
                                 (reply (%eliza-study-field result 'reply))
                                 (size (string-length reply)))
                            (set! total (+ total size))
                            (when (> total 8192) (error "ELIZA traditions: full replies exceed8192 scalars"))
                            (set-cdr! (assq 'reply result) (substring reply 0 (min size 256)))
                            (append (list (cons 'input (string-copy text))
                                          (cons 'reply-length size) (cons 'reply-truncated? (> size 256)))
                                    result))) inputs)))))))
            (eliza-tradition-cases))))
    (list (cons 'version 1) (cons 'corpus-version 1)
          (cons 'profile (eliza-profile-id profile))
          (cons 'profile-version (eliza-profile-version profile))
          (cons 'evidence 'local-observed)
          (cons 'other-systems '((parry . not-observed) (jabberwacky . not-observed) (alice . not-observed)))
          (cons 'replication? #f) (cons 'cases rows))))
