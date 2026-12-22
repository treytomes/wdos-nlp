(require 'test)
(require "../../pet/instance.lisp")
(define (pet-test-refused? thunk) (guard (e (else #t)) (thunk) #f))
(define (pet-test-text instance kind)
  (file-read-utf8 (string-append (pet-instance-domain instance) "/"
    (symbol->string kind) ".kb") 16384))

(define-test private-domain-and-compatible-edits
  (let ((template (map (lambda (kind)
          (file-read-utf8 (string-append "/home/pet/domain/v1/" kind ".kb") 16384))
          '("schema" "rules" "facts")))
        (first-path #f))
    (call-with-pet-instance 42
      (lambda (i)
        (set! first-path (pet-instance-domain i))
        (check (string-prefix? "/tmp/pet-instance-" first-path) #t)
        (check (pet-instance-model i) (pet-model-state (pet-generate 42)))
        (check (length (directory-list first-path)) 3)
        (check (pet-test-refused? (lambda () (pet-instance-open 1))) #t)
        (check (pet-test-refused? (lambda () (pet-instance-reasoning i))) #t)
        (pet-instance-reconcile! i)
        (check (pet-instance-reasoning i) '((needs) (goals)))
        (let* ((schema (pet-test-text i 'schema))
               (facts (pet-test-text i 'facts))
               (rules (pet-test-text i 'rules)))
          (check (pet-instance-replace-component! i 'schema
              (string-append schema "\nlabel(text,text)\n"))
            (string-append first-path "/schema.kb"))
          (check (pet-test-refused? (lambda () (pet-instance-reasoning i))) #t)
          (check (pet-instance-replace-component! i 'facts
              (string-append facts "\nlabel(pet-v1-43,\"test\")\n"))
            (string-append first-path "/facts.kb"))
          (check (pet-instance-replace-component! i 'rules "") (string-append first-path "/rules.kb"))
          (pet-instance-reconcile! i)
          (check (pet-instance-reasoning i) '((needs) (goals)))
          (check (pet-instance-replace-component! i 'rules
            "hungry(?p,false) => energy(?p,?n)\n") (string-append first-path "/rules.kb"))
          (pet-instance-reconcile! i)
          (check (pet-instance-reasoning i) '((needs) (goals)))
          (check (pet-instance-replace-component! i 'rules rules) (string-append first-path "/rules.kb"))
          (pet-instance-reconcile! i)
          (let ((accepted (pet-test-text i 'facts)))
            (check (every (lambda (extra) (pet-test-refused? (lambda ()
              (pet-instance-replace-component! i 'facts (string-append accepted extra)))))
              '("\ngoal(pet-v1-43,feed)" "\nhungry(pet-v1-43,true)"
                "\nhunger(pet-v1-43,999)" "\nprior-hungry(other,false)"
                "\nhas-unit(other,m)" "\nlabel(other,note) ~ 50%"
                "\nlabel(other,note) @ 2026-12-22")) #t)
            (check (pet-test-text i 'facts) accepted))
          (check (pet-test-refused? (lambda () (pet-instance-replace-component! i 'schema
            (string-append schema "\nhunger(text,text)")))) #t)
          (check (pet-test-refused? (lambda () (pet-instance-replace-component! i 'rules
            "hunger(?p,999) => energy(?p,?n)"))) #t)
          (check (pet-test-refused? (lambda () (pet-instance-replace-component! i 'facts
            (make-string 16385 #\x)))) #t)
          (check (pet-instance-reasoning i) '((needs) (goals)))
          (check (pet-instance-model i) (pet-model-state (pet-generate 42))))))
    (check (directory? first-path) #f)
    (check (expert-base-claims) '())
    (check (map (lambda (kind)
        (file-read-utf8 (string-append "/home/pet/domain/v1/" kind ".kb") 16384))
        '("schema" "rules" "facts")) template)
    (let ((i (pet-instance-open 42)))
      (check (string=? (pet-instance-domain i) first-path) #f)
      (check (pet-instance-close! i) #t)
      (check (pet-instance-close! i) #f)
      (check (pet-test-refused? (lambda () (pet-instance-model i))) #t)))
  (check (directory-list "/tmp") '())
  (check (with-output-to-string (lambda () (require "../../pet/instance.lisp"))) ""))

;; Controlled independent template fixtures; never mutate reserved instance inputs.
(define-test singleton-size-equals-complete-canonical-writers
  (check (%pet-instance-canonical-size (expert-domain-read-schema "empty" "")
    expert-domain-write-schema) 0)
  (check (%pet-instance-canonical-size (expert-domain-read-facts "empty" "")
    expert-domain-write-facts) 0)
  (check (%pet-instance-canonical-size (expert-domain-read-rules "empty" "")
    expert-domain-write-rules) 0)
  (let ((doc (expert-domain-read-schema "schema" "label(text,text)\nlabel(text,text)\n")))
    (check (%pet-instance-canonical-size doc expert-domain-write-schema)
      (string-length (expert-domain-write-schema doc))))
  (let ((doc (expert-domain-read-facts "facts" "label(p,note)\nlabel(p,note)\nlabel(q,\"猫\")\n")))
    (check (%pet-instance-canonical-size doc expert-domain-write-facts)
      (string-length (expert-domain-write-facts doc))))
  (let ((doc (expert-domain-read-rules "rules"
    "label(?p,note) => label(?p,text)\nlabel(?p,note) => label(?p,text)\n")))
    (check (%pet-instance-canonical-size doc expert-domain-write-rules)
      (string-length (expert-domain-write-rules doc)))))

(define-test reasoning-positive-controls-and-copies
  (call-with-pet-instance 42
    (lambda (i)
      (let ((facts (pet-test-text i 'facts)))
        (pet-instance-replace-component! i 'facts
          (string-append facts
            "\nobserves-food(pet-v1-43,bowl)\nobserves-bed(pet-v1-43,bed)\n"
            "observes-food(other,foreign-bowl)\n"))
        (check (expert-session-history-count (%pet-instance-session i)) 0)
        (pet-instance-replace-component! i 'rules
          (string-append
            "hungry(?p,true) => energy(?p,?n)\n"
            "exhausted(?p,true) => energy(?p,?n)\n"
            "hungry(other,true) => energy(?p,?n)\n"
            "goal(?p,feed) => hungry(?p,true),observes-food(?p,?food)\n"
            "goal(?p,rest) => exhausted(?p,true),observes-bed(?p,?bed)\n"))
        (check (pet-test-refused? (lambda () (pet-instance-reasoning i))) #t)
        (pet-instance-reconcile! i)
        (check (pet-instance-reasoning i) '((needs hungry exhausted) (goals "feed" "rest")))
        (let ((copy (pet-instance-reasoning i)))
          (set-car! (cdr (assq 'needs copy)) 'changed)
          (string-set! (car (cdr (assq 'goals copy))) 0 #\x)
          (check (pet-instance-reasoning i) '((needs hungry exhausted) (goals "feed" "rest"))))
        (pet-instance-replace-component! i 'facts facts)
        (check (expert-session-history-count (%pet-instance-session i)) 0)
        (pet-instance-reconcile! i)
        (check (pet-instance-reasoning i) '((needs hungry exhausted) (goals)))
        (check (pet-instance-model i) (pet-model-state (pet-generate 42))))))
  (check (expert-base-claims) '()))

(define (pet-test-template-needs h e ph pe)
  (let ((s (expert-session-open)) (path "/tmp/template-test.kb"))
    (dynamic-wind (lambda () #f)
      (lambda ()
        (call-with-output-file path (lambda (p)
          (display (string-append
            "hunger(test," (number->string h) ")\nenergy(test," (number->string e) ")\n"
            "hunger-threshold(test,600)\nenergy-threshold(test,300)\n"
            "hunger-release(test,500)\nenergy-release(test,400)\n"
            "prior-hungry(test," (if ph "true" "false") ")\n"
            "prior-exhausted(test," (if pe "true" "false") ")\n") p)))
        (expert-session-component! s 'schema "/home/pet/domain/v1/schema.kb" #f)
        (expert-session-component! s 'rules "/home/pet/domain/v1/rules.kb" #f)
        (expert-session-component! s 'facts path #f)
        (expert-session-forward! s)
        (vector (pair? (expert-session-query s "hungry(test,true)"))
                (pair? (expert-session-query s "exhausted(test,true)"))
                (null? (expert-session-query s "goal(test,?g)"))))
      (lambda () (expert-session-close! s) (delete-file path)))))
(define-test rule-derived-hysteresis
  (check (map (lambda (args) (apply pet-test-template-needs args))
    '((600 300 #f #f) (599 301 #f #f) (550 350 #t #t)
      (500 400 #t #t) (501 399 #t #t)))
    '(#(#t #t #t) #(#f #f #t) #(#t #t #t) #(#f #f #t) #(#t #t #t)))
  (check (expert-base-claims) '())
  (check (directory-list "/tmp") '()))
(when (main-module?) (run-tests/report))
