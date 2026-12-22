(require 'test)
(require "../../../nlp/expert/domain/init.lisp")
(define-test quiet-import
  (check *expert-spo-kb* '())
  (check *expert-working-memory* '())
  (check *expert-rules* '())
  (check (guard (e (#t 'unloaded)) expert-run-inference) 'unloaded))
(define (%expert-test-domain-stage s f r)
  "(%expert-test-domain-stage s f r) Pure three-string staging fixture."
  (expert-domain-stage (expert-domain-read-schema "schema.kb" s)
                       (expert-domain-read-facts "facts.kb" f)
                       (expert-domain-read-rules "rules.kb" r)))
(define (%expert-test-domain-refused thunk)
  "(%expert-test-domain-refused thunk) A caught refusal, not a success-shaped empty result."
  (guard (e (#t #t)) (thunk) #f))
(define (%expert-test-domain-message thunk)
  "(%expert-test-domain-message thunk) Exact refusal diagnostics."
  (guard (e (#t (error-object-message e))) (thunk) "NO REFUSAL"))
(define (%expert-test-domain-answers query)
  "(%expert-test-domain-answers query) Sorted independent answer sets for ?x."
  (sort (map (lambda (e) (expert-walk '?x e)) (expert-domain-query query "2026-12-16")) string<?))

(define-test reader-lines-and-values
  (let ((doc (expert-domain-read-facts "sample.kb"
               "// comment\r\n\r\np(\"https://a/(,)=>\", \"?x\") // tail\r\np(\r\n alpha,\r\n \"24\")\r\np(beta, 24)")))
    (check (map car (caddr doc)) '(3 4 7))
    (check (map cadr (caddr doc)) '(("https://a/(,)=>" p "?x") ("alpha" p "24") ("beta" p 24))))
  (check (map (lambda (s) (%expert-domain-term s 0)) '("false" "\"false\"" "true" "?x" "\"?x\"" "-.5" "1e3" "1E-2" "+2" "1e" "1.2.3"))
         '("false" "false" "true" ?x "?x" -0.5 1000.0 0.01 "+2" "1e" "1.2.3"))
  (check (expert-variable? (%expert-domain-term "\"?x\"" 0)) #f)
  (check (symbol? (%expert-domain-term "untrusted-value" 0)) #f)
  (check (caddr (expert-domain-read-rules "r.kb" "p(?x, ?y) =>\n q(?x, ?y), not(r(?x, ?z))"))
         '((1 ((?x p ?y) ((and (?x q ?y) (domain-not (?x r ?z)))) 1 0))))
  (check (%expert-domain-body "or(and(p(?x, a), q(?x, b)), r(?x, c))" 0)
         '(or (and (?x p "a") (?x q "b")) (?x r "c")))
  (check (%expert-domain-body "less-than-or-equal(2, 3)" 0) '(domain-less-equal 2 3))
  (check (caddr (expert-domain-read-facts "empty" "// only\n\n")) '()))

(define-test reader-refusals
  (for-each
    (lambda (text) (check (%expert-test-domain-refused (lambda () (expert-domain-read-facts "bad.kb" text))) #t))
    '("P(a,b)" "18(a,b)" "p(a)" "p(a,b,c)" "p(,b)" "p(a,)" "p(a,b" "p(a,b))"
      "p(a,\"unterminated)" "p(\"multi\nline\", b)" "p(a,b) garbage" "p(a,b) q(c,d)"
      "p(?x,b)" "p(a, add(1,2))" "p(a, eval(1,2))"
      "p(a,b) @ 2026-02-30" "p(a,b) ~ 101%" "p(a,b) # service/endpoint not-a-moment"
      "p(a,b)\n((set! *expert-spo-kb* '()) x)" ))
  (for-each
    (lambda (text) (check (%expert-test-domain-refused (lambda () (expert-domain-read-rules "bad-rules.kb" text))) #t))
    '("p(?x,a)" "p(?x,a) =>" "p(?x,a) => q(?x,b) => r(?x,c)"
      "p(?x,a) => and()" "p(?x,a) => not(q(?x,b),r(?x,c))"
      "p(?x,a) @ 2026-01-01 => q(?x,b)" "p(?x,a) => q(?x,b) ~ 50%"
      "p(?x,a) => equal(?x, execute(1,2))"))
  (check (%expert-test-domain-refused
           (lambda () (expert-domain-read-facts "large.kb" (make-string (+ %expert-domain-document-limit 1) #\a)))) #t)
  (check (%expert-test-domain-refused
           (lambda () (expert-domain-read-facts "entry.kb" (string-append "p(a," (make-string %expert-domain-entry-limit #\a) ")")))) #t)
  (check (%expert-test-domain-refused
           (lambda () (expert-domain-read-rules "deep.kb"
                        (string-append "p(?x,a) => " (apply string-append (make-list 26 "and(")) "q(?x,b)" (make-string 26 #\)))))) #t))

(define-test schema-and-calendar
  (for-each
    (lambda (type-value)
      (check (%expert-domain-fits? (cadr type-value) (car type-value) #f) (caddr type-value)))
    '((number 24 #t) (number "24" #f) (text 24 #f) (text "24" #t)
      (boolean "false" #t) (boolean "true" #t) (boolean #f #f) (boolean "False" #f)
      (date "2000-02-29" #t) (date "1900-02-29" #f) (date "2024-02-29" #t)
      (date "2023-02-29" #f) (date "0000-01-01" #f) (date "2026-1-01" #f)
      (date "2026-04-31" #f) (time "23:59:59" #t) (time "24:00:00" #f)
      (time "09:60:00" #f) (time "9:00:00" #f)
      (datetime "2026-12-16 00:00:00" #t) (datetime "2026-02-30 00:00:00" #f)
      ((enum "child" "adult") "child" #t) ((enum "child" "adult") "other" #f)))
  (check (%expert-domain-fits? '?x 'number #t) #t)
  (check (%expert-domain-schema-map (expert-domain-read-schema "s" "p(text, number)\np(text, text)"))
         '((p text text)))
  (check (car (%expert-test-domain-stage "p(text,number)\np(text,text)" "p(a,word)\nunknown(a,word)" "")) '((p text text)))
  (for-each (lambda (s) (check (%expert-test-domain-refused (lambda () (expert-domain-read-schema "schema.kb" s))) #t))
            '("p(text)" "p(text,)" "p(text,a|)" "p(text,unique(unique(number)))" "P(text,text)"))
  (check (%expert-test-domain-refused (lambda () (%expert-test-domain-stage "p(text,number)" "p(a,\"24\")" ""))) #t)
  (check (%expert-test-domain-refused (lambda () (%expert-test-domain-stage "p(text,number)" "" "p(?x,word) => q(?x,a)"))) #t)
  (for-each (lambda (sample) (check (expert-domain-years-since (car sample) (cadr sample)) (caddr sample)))
    '(("2000-12-16" "2026-12-15" 25) ("2000-12-16" "2026-12-16" 26) ("2000-12-16" "2026-12-17" 26)
      ("2000-02-29" "2025-02-28" 24) ("2000-02-29" "2025-03-01" 25)
      ("2000-02-29" "2024-02-29" 24) ("2027-01-01" "2026-12-16" #f)
      ("1900-02-29" "2026-12-16" #f))))

(define-test expression-and-binding-semantics
  (for-each
    (lambda (sample) (check (%expert-domain-value (%expert-domain-term (car sample) 0) '() 0) (cadr sample)))
    '(("add(2,multiply(3,4))" (14)) ("subtract(2,3)" (-1)) ("divide(9,2)" (9/2))
      ("round(2.567,2)" (2.57)) ("round(-2.567,2)" (-2.57))
      ("round(1.5,0)" (2.0)) ("round(-1.5,0)" (-2.0)) ("round(125,-1)" (130))
      ("round(1,0.5)" #f) ("round(1,99)" #f) ("add(?x,2)" #f) ("add(word,2)" #f)
      ("divide(1,0)" #f) ("false" ("false"))))
  (let* ((alias (expert-domain-equal-env '?x '?y '()))
         (bound (expert-domain-equal-env '?y 7 alias)))
    (check (expert-walk '?x bound) 7)
    (check (expert-domain-equal-env '?x 8 bound) #f)
    (check (expert-domain-equal-env '?x '(?x) '()) #f)
    (check (expert-domain-equal-env "24" 24 '()) #f)
    (check (expert-domain-equal-env "false" "false" '()) '())
    (check (expert-domain-equal-env '?x '(domain-expression add ?x 1) '()) #f))
  (check (expert-eval-query '(equal ?x 7) '()) '())
  (check (expert-builtin-goal? '(domain-equal ?x 7)) #t)
  (check (expert-builtin-goal? '(domain-years-since "2000-01-01" ?n)) #t)
  (check (%expert-test-domain-refused (lambda () (expert-validate-rule! '(?x p ?y) '((not (?x q ?y))) 1 0))) #t)
  (check (%expert-test-domain-refused (lambda () (%expert-test-domain-stage "" "" "p(?x,a) => equal(?x,?y)"))) #t)
  (check (length (caddr (cadddr (%expert-test-domain-stage "" "" "p(?x,a) => equal(?x,?y), q(?y,a)")))) 1)
  (check (%expert-test-domain-refused (lambda () (%expert-test-domain-stage "" "" "p(?x,a) => not(q(?x,a))"))) #t))

(define-test uniqueness-and-atomic-refusal
  (check (%expert-test-domain-refused (lambda () (%expert-test-domain-stage "p(text,unique(number))" "p(a,1)\np(a,2)" ""))) #t)
  (check (%expert-test-domain-refused (lambda () (%expert-test-domain-stage "p(unique(text),number)" "p(a,1)\np(b,1)" ""))) #t)
  (check (length (caddr (caddr (%expert-test-domain-stage "p(text,unique(number))" "p(a,1)\np(a,1)\np(b,2)" "")))) 3)
  (check (%expert-test-domain-refused (lambda () (%expert-test-domain-stage "p(text,unique(number))" "" "p(?x,1) => q(?x,a)"))) #t)
  (check (expert-domain-unique-clash? '((p text (unique number))) '(("a" p 1) "2026-01-01") '(("a" p 2) "2026-01-01")) #t)
  (check (expert-domain-unique-clash? '((p text (unique number))) '(("a" p 1) "2026-01-01") '(("a" p 2) "2026-01-02")) #f)
  (check (expert-domain-unique-clash? '((p text (unique number))) '(("a" p 1) "2026-1-1") '(("a" p 2) "2026-01-01")) #f)
  (check (expert-domain-unique-clash? '((p text (unique number))) '(("a" p 1) #f) '(("a" p 2) "2026-01-01")) #f)
  (expert-domain-install! (%expert-test-domain-stage "p(text,unique(number))" "p(a,1)" "q(?x,?y) => p(?x,?y)"))
  (expert-domain-query "q(a,?x)" "2026-12-16")
  (let ((facts *expert-spo-kb*) (rules *expert-rules*) (schema *expert-domain-schema*)
        (listeners %expert-kb-listeners) (memo %expert-backward-state-memo-table)
        (document *expert-domain-document*) (clock *expert-assertion-clock*))
    (check (%expert-test-domain-refused (lambda () (expert-domain-install!
             (%expert-test-domain-stage "p(text,number)" "p(b,2)\np(c,bad)" "")))) #t)
    (check (eq? facts *expert-spo-kb*) #t)
    (check (eq? rules *expert-rules*) #t)
    (check (eq? schema *expert-domain-schema*) #t)
    (check (eq? document *expert-domain-document*) #t)
    (check (eq? memo %expert-backward-state-memo-table) #t)
    (check (eq? listeners %expert-kb-listeners) #t)
    (check *expert-assertion-clock* clock)
    (check (%expert-test-domain-refused (lambda () (expert-domain-assert! "p(a,2)"))) #t)
    (check (eq? facts *expert-spo-kb*) #t)
    (check (%expert-test-domain-refused (lambda () (expert-domain-query "p(a,word)" "2026-12-16"))) #t)))

(define-test frozen-family-answers
  (expert-domain-load! "/home/nlp/expert/domains/family")
  (check (length *expert-domain-schema*) 50)
  (check (length *expert-spo-kb*) 54)
  (check (length *expert-rules*) 18)
  (for-each
    (lambda (sample) (check (%expert-test-domain-answers (car sample)) (cadr sample)))
    '(("is-sibling-of(bill,?x)" ("george" "henry"))
      ("is-sibling-of(anna,?x)" ("mark"))
      ("is-sibling-of(oliver,?x)" ("clara" "jack" "nina"))
      ("is-sibling-of(tim,?x)" ())
      ("is-uncle-of(?x,tim)" ("george" "henry"))
      ("is-aunt-of(?x,tim)" ())
      ("is-grandpa-of(?x,tim)" ("walter"))
      ("is-grandma-of(?x,tim)" ("doris"))
      ("is-only-child-of(tim,?x)" ("bill" "susan"))
      ("is-only-child-of(anna,?x)" ())
      ("married-to(doris,?x)" ("walter"))
      ("belongs-to-age-group(?x,child)" ("clara" "jack" "mark" "nina" "oliver"))
      ("belongs-to-age-group(?x,adult)" ("anna" "bill" "diane" "doris" "george" "henry" "rachel" "susan" "tim" "walter"))
      ("shares-age-group-with(oliver,?x)" ("clara" "jack" "mark" "nina"))))
  (for-each
    (lambda (person) (check (map (lambda (e) (expert-walk '?n e))
                                 (expert-domain-query (string-append "has-age(" (car person) ",?n)") "2026-12-16"))
                           (list (cadr person))))
    '(("walter" 78) ("doris" 76) ("bill" 54) ("george" 51) ("henry" 47) ("susan" 52)
      ("diane" 49) ("rachel" 45) ("tim" 24) ("anna" 21) ("mark" 18) ("clara" 15) ("jack" 13) ("nina" 10) ("oliver" 7)))
  (check (%expert-test-domain-refused (lambda () (expert-domain-query "has-age(tim,?n)" #f))) #t)
  (check (map (lambda (e) (expert-walk '?n e)) (expert-domain-query "has-age(tim,?n)" "2025-12-16")) '(23))
  (check (assoc '?q (car (expert-domain-query "is-only-child-of(tim,?x)" "2026-12-16"))) #f)
  (let ((facts *expert-spo-kb*))
    (expert-domain-query "shares-age-group-with(oliver,?x)" "2026-12-16")
    (check (eq? facts *expert-spo-kb*) #t)
    (check *expert-working-memory* '())
    (check (guard (e (#t 'unloaded)) expert-run-inference) 'unloaded)))

(define-test injected-temperature-conversions
  (expert-domain-load! "/home/nlp/expert/domains/family")
  (for-each (lambda (text) (expert-domain-assert! text))
            '("has-temperature-2m(zero,0)" "has-temperature-2m(warm,10.4)" "has-temperature-2m(cold,-40)"))
  (for-each
    (lambda (sample)
      (let ((f (expert-domain-query (string-append "has-fahrenheit-value(" (car sample) ",?n)") "2026-12-16"))
            (c (expert-domain-query (string-append "has-celsius-value(" (car sample) ",?n)") "2026-12-16")))
        (check (length f) 1)
        (check (< (abs (- (expert-walk '?n (car f)) (cadr sample))) 0.000001) #t)
        (check (length c) 1)
        (check (< (abs (- (expert-walk '?n (car c)) (caddr sample))) 0.000001) #t)))
    '(("zero" 32 0) ("warm" 50.72 10.4) ("cold" -40 -40)))
  (check *expert-working-memory* '()))

(define-test focused-hardening-and-extension-contracts
  (check (%expert-test-domain-message
           (lambda () (expert-domain-read-facts "bad.kb" "// comment\np(\n a,\n)")))
         "bad.kb:2: call requires exactly two nonempty fields")
  (check (%expert-test-domain-message
           (lambda () (%expert-test-domain-stage "" "" "// header\np(?x,a) => less-than(?x,2)")))
         "rules.kb:2: domain comparison is unbound")
   ;; Phase 4 admits the frozen fixture without discarding its metadata.
   (check (cadr (car (caddr (expert-domain-read-facts "annotations.kb"
                         (expert-domain-read-file "/home/tests/expert/test/domain-fixtures/annotations.kb")))))
          '(domain-claim ("place" has-temperature-2m 10.4)
                         "[2026-12-16 09:00:00, 2026-12-16 10:00:00]" 4/5
                         ("weather/hourly" "2026-12-16")))
  (check (%expert-test-domain-message
           (lambda () (expert-domain-read-rules "rule-annotation.kb"
                        (expert-domain-read-file "/home/tests/expert/test/domain-fixtures/rule-annotation.kb"))))
          "rule-annotation.kb:2: annotations (@, ~, #) are disallowed here; quote literal text")
  (check (%expert-test-domain-message
           (lambda () (expert-domain-stage (expert-domain-read-schema "schema.kb" "p(text,number)")
                        (expert-domain-read-facts "late-failure.kb"
                          (expert-domain-read-file "/home/tests/expert/test/domain-fixtures/late-failure.kb"))
                        (expert-domain-read-rules "rules.kb" ""))))
         "late-failure.kb:3: p: object fails schema")
  (for-each (lambda (name) (check (%expert-test-domain-refused (lambda () (expert-domain-read-facts "p" (string-append name "(a,b)")))) #t))
            '("p-" "p--q" "-p" "?p" "p_q"))
  (check (caddr (expert-domain-read-facts "q" "p(\"literal @ ~ # // => (,)\", \"(set! *expert-spo-kb* 99)\")"))
         '((1 ("literal @ ~ # // => (,)" p "(set! *expert-spo-kb* 99)"))))
  (let ((facts *expert-spo-kb*) (rules *expert-rules*) (memo %expert-backward-state-memo-table)
        (listeners %expert-kb-listeners) (validators %expert-core-extension-validators))
    (expert-domain-read-facts "code-is-text.kb" "p(a,\"(set! *expert-spo-kb* 99)\")")
    (check (eq? facts *expert-spo-kb*) #t)
    (check (%expert-test-domain-refused
             (lambda () (expert-domain-load! "/home/tests/expert/test/domain-fixtures/no-such-domain"))) #t)
    (check (eq? facts *expert-spo-kb*) #t)
    (check (%expert-test-domain-refused
             (lambda () (expert-domain-install!
               (list '() '(schema "s" ()) '(facts "f" ((1 ("a" p)))) '(rules "r" ()))))) #t)
    (check (eq? facts *expert-spo-kb*) #t)
    (require "../../../nlp/expert/domain/init.lisp")
    (check (eq? facts *expert-spo-kb*) #t)
    (check (eq? rules *expert-rules*) #t)
    (check (eq? memo %expert-backward-state-memo-table) #t)
    (check (eq? listeners %expert-kb-listeners) #t)
    (check (eq? validators %expert-core-extension-validators) #t))
  (check (%expert-test-domain-refused (lambda () (expert-domain-equal-env '?x 1 '((?x . ?y) (?y . ?x))))) #t)
  (check (expert-domain-equal-env 24 24.0 '()) '())
  (check (expert-domain-years-since "2000-2-29" "2025-03-01") 25)
  (check (expert-domain-years-since "2000-2" "2025-02-01") 25)
  (check (car (%expert-test-domain-stage "p(text,single)" "p(a,single)" "")) '((p text (enum "single"))))
  (for-each
    (lambda (r) (check (%expert-test-domain-refused (lambda () (%expert-test-domain-stage "p(text,number)\nq(text,text)" "" r))) #t))
    '("p(?x,?v) => q(?x,?v)" "p(?x,?v) => q(?x,?w), equal(?v,?w)"
      "p(?x,?v) => q(?x,a), equal(?v,word)"
      "p(?x,?v) => q(?x,a), equal(?v,add(?u,1))"))
  (check (%expert-test-domain-refused
           (lambda () (expert-domain-read-facts "count.kb" (apply string-append (make-list 1025 "p(a,b)\n"))))) #t)
  (check (%expert-test-domain-refused (lambda () (expert-domain-read-facts "num.kb" "p(a,1e101)"))) #t)
  (check (%expert-test-domain-refused (lambda () (expert-domain-read-facts "quote.kb" "p(a,b\"x\")"))) #t)
   (check (%expert-test-domain-refused (lambda () (expert-domain-query "p(a,b) @ 2026-02-30" "2026-12-16"))) #t)
  (check (expert-domain-query "less-than(1,2)" #f) '(()))
  (check (expert-domain-query "less-than(2,1)" #f) '())
  (check (expert-domain-query "greater-than-or-equal(2,2)" #f) '(()))
  (check (expert-domain-query "less-than(word,2)" #f) '())
  (check (expert-domain-query "not-equal(?x,2)" #f) '())
  (check (expert-domain-query "equal(?x,divide(1,0))" #f) '())
  (check (map (lambda (e) (expert-walk '?x e)) (expert-domain-query "equal(?x,false)" #f)) '("false"))
  (check (*expert-domain-as-of*) #f)
  (check (hash-table-count %expert-backward-state-memo-table) 0)
  (check (length (expert-domain-query "has-age(tim,24.0)" "2026-12-16")) 1)
  (expert-domain-assert! "numeric-test(a,24)")
  (expert-domain-assert! "numeric-test(a,24.0)")
  (check (length (expert-domain-query "numeric-test(a,24.0)" #f)) 1)
  (check (length (filter (lambda (f) (eq? (cadr f) 'numeric-test)) *expert-spo-kb*)) 1)
  (check (expert-unify 24 24.0 '()) #f)
  (check (%expert-test-domain-refused
           (lambda () (expert-validate-rule! '(?x p "a") '((domain-equal ?x ?y)) 1 0))) #t)
  (check (expert-validate-rule! '(?x p "a") '((domain-equal ?x ?y) (?y q "a")) 1 0) #t)
  (expert-domain-install! (%expert-test-domain-stage "" "q(person,a)" "p(?x,a) => equal(?x,?y), q(?y,a)"))
  (check (%expert-test-domain-answers "p(?x,a)") '("person"))
  (check (expert-domain-query "not(q(missing,?local))" #f) '(()))
  (check *expert-working-memory* '()))
(when (main-module?) (run-tests/report))
