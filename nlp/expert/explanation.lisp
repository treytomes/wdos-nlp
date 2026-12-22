(require "context-state.lisp")
(expert-state-module
;;; Adapted with owner authorization from 9af692cc77d756cd12ad51c3f05708090f0cb6ed.
;;; explanation.lisp -- explanation, tracing, and missing-fact reporting for the
;;; expert system, and the query report programs print (run-and-display-query).
;;; Generic: works with any KB and rule base.
;;;
;;; A library (specs/00-libraries-and-tests.md).


(require "knowledge-base.lisp")
(require "inference-core.lisp")
(require "backward-chaining.lisp")
(require "names.lisp")

;; Optional adapters preserve the default source proof surface.
(define *expert-proof-facts* (make-parameter (lambda () *expert-spo-kb*)))
(define *expert-proof-fact-node* (make-parameter (lambda (triple env)
  (if (%expert-core-complex? triple)
      (list 'fact triple (cons 'claims
        (filter (lambda (c) (equal? (car c) triple)) (expert-env-claims env))))
      (list 'fact triple)))))
(define *expert-proof-groups?* (make-parameter #f))
(define %expert-proof-selected (make-parameter #f))
(define %expert-proof-refs (make-parameter '()))
(define %expert-proof-root? (make-parameter #t))
(define %expert-proof-scopes (make-parameter '()))
(define (%expert-proof-parts proof)
  "Actual child support routes, excluding constraints as fabricated facts."
  (let ((entry (and (pair? proof) (find (lambda (x)
                  (and (pair? x) (eq? (car x) 'proof-path))) (cdr proof)))))
    (cond (entry (list (cadr entry)))
          ((and (eq? (car proof) 'and) (> (length proof) 3))
           (append-map %expert-proof-parts (cadddr proof)))
          ((and (eq? (car proof) 'or) (pair? (caddr proof))) (%expert-proof-parts (caddr proof)))
          (else (let ((parts (find (lambda (x) (and (pair? x) (eq? (car x) 'evidence-paths))) (cdr proof))))
                  (if parts (cadr parts) '()))))))

;; how deep an explanation follows rules before it gives up
(define %expert-explanation-state-explanation-depth-limit 20)

(define (%expert-explanation-internal-warn-depth)
	"(%expert-explanation-internal-warn-depth)
Warns, on the error port, that an explanation reached its depth limit."
	(display "warning: explanation depth limit exceeded" (current-error-port))
	(newline (current-error-port)))

;;; --- Terms -------------------------------------------------------------------

(define (expert-plain-term term)
	"(expert-plain-term term)
term with each renamed variable as its rule wrote it: ?parent, not the ?parent~531 that freshening named it (variable-origin)."
	(cond ((expert-variable? term) (expert-variable-origin term))
	      ((pair? term) (cons (expert-plain-term (car term)) (expert-plain-term (cdr term))))
	      (else term)))

(define (expert-query-succeeds? pattern)
	"(expert-query-succeeds? pattern)
True if pattern has at least one solution."
	(pair? (expert-eval-query pattern '())))

(define (%expert-explanation-operator? goal operator)
	"(%expert-explanation-operator? goal operator)
True if goal is a list that starts with operator."
	(and (pair? goal) (eq? (car goal) operator)))

(define (%expert-explanation-fact-goal? goal)
	"(%expert-explanation-fact-goal? goal)
True if goal has a fact pattern's shape, three terms."
	(and (pair? goal) (= (length goal) 3)))

;;; --- Missing facts -------------------------------------------------------------
;;; What a goal lacks: (missing-triple context) pairs, the fact patterns that have
;;; no solution and the goal they were needed for. Each collector takes the goal,
;;; env, the context, the depth left and the (goal . env) keys being visited.

(define (%expert-explanation-missing-conjunction goals envs context depth visited acc)
	"(%expert-explanation-missing-conjunction goals envs context depth visited acc)
What a list of goals lacks, each from every solution of those before it; stops at the goal that has none. For each environment it collects, then queries, in order."
	(if (null? goals)
		acc
		(let* ((each (map (lambda (e)
		                    (let ((found (%expert-explanation-internal-collect-missing (car goals) e context depth visited)))
		                      (cons found (expert-eval-query (car goals) e))))
		                  envs))
		       (acc (append acc (append-map car each)))
		       (next (append-map cdr each)))
			(if (null? next) acc (%expert-explanation-missing-conjunction (cdr goals) next context depth visited acc)))))

(define (%expert-explanation-rule-applies? goal env)
	"(%expert-explanation-rule-applies? goal env)
True if some rule's head (freshened) unifies with goal."
	(any (lambda (rule) (and ((*expert-query-unifier*) goal (car (expert-freshen-rule rule)) env) #t)) *expert-rules*))

(define (%expert-explanation-missing-in-rule goal rule env depth visited)
	"(%expert-explanation-missing-in-rule goal rule env depth visited)
What a rule's body lacks, when its head (freshened) unifies with goal; nothing when it does not."
	(let* ((fresh (expert-freshen-rule rule))
	       (env-head ((*expert-query-unifier*) goal (car fresh) env)))
		(if env-head
			(%expert-explanation-missing-conjunction (cadr fresh) (list env-head) goal depth visited '())
			'())))

(define (%expert-explanation-missing-fact goal env context)
	"(%expert-explanation-missing-fact goal env context)
A fact pattern no rule concludes lacks itself, when it has no solution: ((goal context)), walked."
	(if (null? (expert-eval-query goal env))
		(list (list (expert-walk-term goal env) (expert-walk-term context env)))
		'()))

(define (%expert-explanation-collect-missing goal env context depth visited)
	"(%expert-explanation-collect-missing goal env context depth visited)
What goal lacks, by its kind. Other built-ins never lack a fact: no answer makes (< 5 0) or (inherits? dog cat) hold, and count and sum always do."
	(let ((down (- depth 1)))
		(cond ((%expert-explanation-operator? goal 'not) (if (null? (cdr goal)) '() (%expert-explanation-internal-collect-missing (cadr goal) env goal down visited)))
		      ((%expert-explanation-operator? goal 'and) (%expert-explanation-missing-conjunction (cdr goal) (list env) goal down visited '()))
		      ((%expert-explanation-operator? goal 'or) (append-map (lambda (g) (%expert-explanation-internal-collect-missing g env goal down visited)) (cdr goal)))
		      ((and (%expert-explanation-operator? goal 'at) (= (length goal) 3)) (%expert-explanation-internal-collect-missing (caddr goal) env goal down visited))
		      ((expert-builtin-goal? goal) '())
		      ((and (pair? goal) (%expert-explanation-rule-applies? goal env))
		       (append-map (lambda (rule) (%expert-explanation-missing-in-rule goal rule env down visited)) *expert-rules*))
		      ((%expert-explanation-fact-goal? goal) (%expert-explanation-missing-fact goal env context))
		      (else '()))))

(define (%expert-explanation-internal-collect-missing goal env context depth visited)
	"(%expert-explanation-internal-collect-missing goal env context depth visited)
The (missing-triple context) pairs of the fact patterns goal lacks, following rules down to depth; a (goal . env) already being visited lacks nothing more."
	(let ((key (cons goal env)))
		(cond ((<= depth 0) (%expert-explanation-internal-warn-depth) '())
		      ((member key visited) '())
		      (else (%expert-explanation-collect-missing goal env context depth (cons key visited))))))

(define (expert-missing-facts pattern)
	"(expert-missing-facts pattern)
Every (missing-triple context) pair met while trying pattern, once each."
	(delete-duplicates (%expert-explanation-internal-collect-missing pattern '() pattern %expert-explanation-state-explanation-depth-limit '())))

(define (expert-missing-facts-on-failure pattern)
	"(expert-missing-facts-on-failure pattern)
missing-facts, when pattern has no solution; else none."
	(if (expert-query-succeeds? pattern) '() (expert-missing-facts pattern)))

;;; --- The trace -------------------------------------------------------------------
;;; Each tracer prints the rest of its goal's [goal] line and what follows, and
;;; answers whether the goal holds.

(define (%expert-explanation-internal-trace-indent n)
	"(%expert-explanation-internal-trace-indent n)
Writes the indentation of trace level n, two spaces a level."
	(display (make-string (* 2 n) #\space)))

(define (%expert-explanation-report prefix holds)
	"(%expert-explanation-report prefix holds)
Writes prefix and -> success or -> fail, ending the line; answers holds."
	(display prefix)
	(display (if holds "-> success" "-> fail"))
	(newline)
	holds)

(define (%expert-explanation-next-solution goals sols)
	"(%expert-explanation-next-solution goals sols)
Of a goal's solutions, one from which the goals after it hold, if there is one; else the first, or #f."
	(or (find (lambda (s) (pair? (expert-eval-goals goals s))) sols)
	    (and (pair? sols) (car sols))))

(define (%expert-explanation-internal-trace-conjunction goals env depth indent)
	"(%expert-explanation-internal-trace-conjunction goals env depth indent)
Traces goals in turn, each under the bindings of those before it: of a goal's solutions, one from which the rest hold, if there is one. Answers #t if all hold."
	(cond ((null? goals) #t)
	      ((not (%expert-explanation-internal-trace-goal (car goals) env depth indent)) #f)
	      (else (let ((next (%expert-explanation-next-solution (cdr goals) (expert-eval-query (car goals) env))))
	              (and next (%expert-explanation-internal-trace-conjunction (cdr goals) next depth indent))))))

(define (%expert-explanation-trace-comparison goal env depth indent)
	"(%expert-explanation-trace-comparison goal env depth indent)
A comparison of numbers: whether it holds."
	(%expert-explanation-report "" (expert-comparison-holds? goal env)))

(define (%expert-explanation-trace-equal goal env depth indent)
	"(%expert-explanation-trace-equal goal env depth indent)
(equal a b): whether a and b walk to equal values."
	(%expert-explanation-report "" (equal? (expert-walk (cadr goal) env) (expert-walk (caddr goal) env))))

(define (%expert-explanation-trace-negation label subgoal env depth indent)
	"(%expert-explanation-trace-negation label subgoal env depth indent)
A negation: the subgoal traced a level in, then label and the opposite of its outcome."
	(%expert-explanation-report label (not (%expert-explanation-internal-trace-goal subgoal env (- depth 1) (+ indent 1)))))

(define (%expert-explanation-trace-not goal env depth indent)
	"(%expert-explanation-trace-not goal env depth indent)
(not goal): see %trace-negation."
	(%expert-explanation-trace-negation "not " (cadr goal) env depth indent))

(define (%expert-explanation-trace-missing goal env depth indent)
	"(%expert-explanation-trace-missing goal env depth indent)
(missing s p o): the negation of (s p o)."
	(%expert-explanation-trace-negation "missing " (list (cadr goal) (caddr goal) (cadddr goal)) env depth indent))

(define (%expert-explanation-trace-and goal env depth indent)
	"(%expert-explanation-trace-and goal env depth indent)
(and goal ...): the conjunction traced a level in."
	(%expert-explanation-report "and " (%expert-explanation-internal-trace-conjunction (cdr goal) env depth (+ indent 1))))

(define (%expert-explanation-trace-or goal env depth indent)
	"(%expert-explanation-trace-or goal env depth indent)
(or goal ...): each goal traced a level in, until one holds."
	(%expert-explanation-report "or " (and (any (lambda (g) (%expert-explanation-internal-trace-goal g env depth (+ indent 1))) (cdr goal)) #t)))

(define (%expert-explanation-trace-builtin goal env depth indent)
	"(%expert-explanation-trace-builtin goal env depth indent)
The other built-ins (not-equal, inherits?, valid?, at, count, sum): whether the evaluator finds a solution."
	(%expert-explanation-report "" (pair? (expert-eval-query goal env))))

(define (%expert-explanation-trace-line indent text)
	"(%expert-explanation-trace-line indent text)
Writes text as a whole line at trace level indent."
	(%expert-explanation-internal-trace-indent indent)
	(display text)
	(newline))

(define (%expert-explanation-trace-rule goal rule env depth indent)
	"(%expert-explanation-trace-rule goal rule env depth indent)
A rule for a fact goal: skipped when its head (freshened) does not unify; else its head and body traced. Answers skipped, #t or #f."
	(let* ((fresh (expert-freshen-rule rule))
	       (env-head ((*expert-query-unifier*) goal (car fresh) env)))
		(if (not env-head)
			'skipped
			(begin
				(%expert-explanation-internal-trace-indent (+ indent 1))
				(format #t "[rule] ~a~%" (expert-plain-term (expert-walk-term (car fresh) env-head)))
				(let ((ok (%expert-explanation-internal-trace-conjunction (cadr fresh) env-head (- depth 1) (+ indent 2))))
					(%expert-explanation-trace-line (+ indent 1) (if ok "-> rule succeeded" "-> rule failed"))
					ok)))))

(define (%expert-explanation-trace-fact-conclusion goal env indent facts outcomes)
	"(%expert-explanation-trace-fact-conclusion goal env indent facts outcomes)
A fact goal's outcome, from its facts and its rules' outcomes: holds by a fact or a rule, else by the class hierarchy (the evaluator's answer), else fails (some rule applied) or is MISSING (none did)."
	(cond ((or (pair? facts) (memq #t outcomes)) #t)
	      ((pair? (expert-eval-query goal env)) (%expert-explanation-trace-line (+ indent 1) "-> holds, by the class hierarchy") #t)
	      (else (%expert-explanation-trace-line (+ indent 1) (if (any (lambda (o) (not (eq? o 'skipped))) outcomes) "-> fail" "-> MISSING")) #f)))

(define (%expert-explanation-trace-fact goal env depth indent)
	"(%expert-explanation-trace-fact goal env depth indent)
A fact goal: how many facts match it, then each rule that concludes it, its body traced, then the outcome."
	(let ((facts (filter (lambda (f) ((*expert-query-unifier*) goal f env)) (expert-query-facts))))
		(if (pair? facts) (format #t "-> ~a fact(s)~%" (length facts)) (newline))
		(%expert-explanation-trace-fact-conclusion goal env indent facts
		                        (map (lambda (rule) (%expert-explanation-trace-rule goal rule env depth indent)) *expert-rules*))))

(define (%expert-explanation-trace-not-a-goal goal env depth indent)
	"(%expert-explanation-trace-not-a-goal goal env depth indent)
Anything else: not a goal, so it fails."
	(display "-> not a goal")
	(newline)
	#f)

(define (%expert-explanation-tracer goal)
	"(%expert-explanation-tracer goal)
The tracer for goal's kind."
	(cond ((expert-comparison-goal? goal) %expert-explanation-trace-comparison)
	      ((%expert-explanation-operator? goal 'equal) %expert-explanation-trace-equal)
	      ((%expert-explanation-operator? goal 'not) %expert-explanation-trace-not)
	      ((%expert-explanation-operator? goal 'missing) %expert-explanation-trace-missing)
	      ((%expert-explanation-operator? goal 'and) %expert-explanation-trace-and)
	      ((%expert-explanation-operator? goal 'or) %expert-explanation-trace-or)
	      ((expert-builtin-goal? goal) %expert-explanation-trace-builtin)
	      ((%expert-explanation-fact-goal? goal) %expert-explanation-trace-fact)
	      (else %expert-explanation-trace-not-a-goal)))

(define (%expert-explanation-internal-trace-goal goal env depth indent)
	"(%expert-explanation-internal-trace-goal goal env depth indent)
Traces one goal at level indent: a [goal] line, then by its kind its paths and missing leaves. Answers whether it holds; #f past the depth limit."
	(if (<= depth 0)
		(begin (%expert-explanation-internal-warn-depth) #f)
		(begin
			(%expert-explanation-internal-trace-indent indent)
			(format #t "[goal] ~a " (expert-plain-term (expert-walk-term goal env)))
			((%expert-explanation-tracer goal) goal env depth indent))))

(define (expert-trace-query pattern)
	"(expert-trace-query pattern)
Prints the trace of pattern's derivation: its goals, rules and missing facts."
	(format #t "[?] ~a~%" pattern)
	(%expert-explanation-internal-trace-goal pattern '() %expert-explanation-state-explanation-depth-limit 0)
	(newline))

;;; --- Structured proof ---------------------------------------------------------------
;;; The proof search: the first proof of goal under env, found by trying the base
;;; facts and then the rules, and backtracking. Each goal's proof carries its
;;; bindings into the next goal of a body, so a proof is consistent: in
;;; (?parent has-child ?person) (?parent has-child ?sibling) (not-equal ?person
;;; ?sibling) the two parents are one, and the two children two. k receives a
;;; proof and the bindings it made; its answer, if not #f, is the search's.

(define (%expert-explanation-internal-proof-bindings env)
	"(%expert-explanation-internal-proof-bindings env)
env without its internal support provenance, as a proof shows it."
	(filter (lambda (entry) (not (memq (car entry)
	  '(*supports* *claim-supports* *claim-answer*)))) env))

(define (%expert-explanation-justify-builtin goal walked env k)
	"(%expert-explanation-justify-builtin goal walked env k)
A built-in's proof, evaluated as written under env (walked first, (count ?n ...) with ?n bound would be (count 2 ...), no goal): (operator goal success)."
	(let ((selected (expert-env-proof-path env)))
	  (any (lambda (sol)
	    (and (or (not selected) (not (eq? (car selected) 'not))
	             (equal? selected (expert-env-proof-path sol)))
	         (k (append (list (car walked) (expert-walk-term goal sol) 'success)
	              (cond ((and (eq? (car walked) 'not) (expert-env-proof-path sol))
	                     (list (list 'proof-path (expert-env-proof-path sol))))
                    ((and (memq (car walked) '(count sum inherits?)) (assq '*claim-supports* sol))
                     (list (list 'evidence-paths
                       (%expert-explanation-ordered-evidence-parts sol))))
	                    (else '()))) sol)))
	    (expert-eval-query goal env))))
(define (%expert-explanation-ordered-evidence-parts env)
  "Aggregate support order follows the recorded contribution, without dropping any actual evidence."
  (let* ((parts (map %expert-core-path (%expert-core-env-carriers env)))
         (recorded (filter (lambda (ref)
           (any (lambda (part) (%expert-core-path=? ref part)) parts)) (%expert-proof-refs))))
    ;; Use actual paths in recorded order, not wrapped refs: otherwise the
    ;; same fact appearing in a preceding body goal would fail route dedup.
    (append (map (lambda (ref) (find (lambda (part) (%expert-core-path=? ref part)) parts)) recorded)
      (filter (lambda (part)
        (not (any (lambda (ref) (%expert-core-path=? ref part)) recorded))) parts))))

(define (%expert-explanation-justify-by-fact walked env k)
	"(%expert-explanation-justify-by-fact walked env k)
A fact goal's proof by a base fact: (fact triple)."
	(any (lambda (fact)
	       (if (or (%expert-proof-selected) (%expert-core-complex? fact))
                   (any (lambda (claim)
                      (let ((chosen (%expert-proof-selected)))
                        (and (or (not chosen) (member claim (%expert-core-proof-supports chosen)))
                         (let ((sol (%expert-backward-fact-solution (car walked) (cadr walked) (caddr walked)
                                      fact env #f claim)))
                            (and sol (k (append ((*expert-proof-fact-node*) (expert-walk-term walked sol) sol)
                              (list (list 'proof-path (expert-env-proof-path sol)))) sol))))))
                     (%expert-core-base fact))
                   (let ((sol ((*expert-query-unifier*) walked fact env)))
                     (and sol (k ((*expert-proof-fact-node*) (expert-walk-term walked sol) sol) sol)))))
	     ((*expert-proof-facts*))))

(define (%expert-explanation-justify-by-rule walked rule env depth k . indices)
	"(%expert-explanation-justify-by-rule walked rule env depth k)
A fact goal's proof by one rule (freshened): (rule head (bindings env) proofs), its body proved in turn."
	(let* ((authority (or (%expert-proof-selected) env))
	       (selected (assq '*claim-answer* authority))
	       (path (and selected (> (length (cdr selected)) 6) (%expert-core-path (cdr selected))))
	       (compatible (or (not path) (not (equal? (car (cdr selected)) walked))
	                       (not (eq? (car path) 'rule))
	                       (and (equal? (caddr path) rule)
	                            (or (null? indices) (= (cadr path) (car indices))))))
	       (fresh (and compatible (expert-freshen-rule rule)))
	       (head (and fresh (car fresh)))
	       (env-head (and fresh ((*expert-query-unifier*) walked head env)))
	       (scoped (and env-head (assq '*claim-supports* env-head)
	               (or (eq? (*expert-query-unifier*) expert-unify) (*expert-query-symbol-predicates?*))))
	       (body-env (and env-head (if scoped
	         (%expert-core-with-carriers (%expert-backward-with-cf 1 env-head) '()) env-head))))
		(and env-head
		     (%expert-explanation-internal-justify-body-k (cadr fresh) body-env (- depth 1)
		                     (lambda (proofs e)
                                       (let* ((cf (* (caddr fresh) (expert-env-cf e)))
                                              (route (list 'rule (if (null? indices) 0 (car indices)) rule
                                                (delete-duplicates (append-map %expert-proof-parts proofs))
                                                (expert-walk-term walked e) cf))
                                              (exact (and path (eq? (car path) 'rule)
                                                (equal? (car (cdr selected)) walked))))
                                       (and (or (not scoped)
                                                 (not (any (lambda (child)
                                                   (%expert-core-path-contains? child (expert-walk-term walked e) cf)) (cadddr route))))
                                            (or (not exact) (%expert-core-path=? path route))
                                       (k (append (list 'rule head (list 'bindings (%expert-explanation-internal-proof-bindings e)) proofs)
                                         (if (assq '*claim-supports* e)
                                              (list (list 'annotations
                                                 (let ((selected (assq '*claim-answer* authority)))
                                                  (if (and selected
                                                           (equal? (car (cdr selected)) walked))
                                                      (%expert-core-data (cdr selected))
                                                      (expert-env-answer-claim
                                                        (%expert-backward-core-rule-result walked env-head
                                                          (%expert-backward-with-cf cf e)
                                                          (if (null? indices) 0 (car indices)) rule scoped)
                                                        (expert-walk-term walked e)))))) '())
                                          (if (assq '*claim-supports* e) (list (list 'proof-path route)) '())) e))))))))

(define (%expert-explanation-internal-justify-k goal env depth k)
	"(%expert-explanation-internal-justify-k goal env depth k)
The first proof of goal under env that k accepts (see above), or #f. A rule's body is validated when it is defined, so only built-ins and fact goals come here."
	(if (<= depth 0)
		#f
		(let ((walked (expert-walk-term goal env)))
                        (cond
                          ((and (*expert-proof-groups?*) (pair? goal) (eq? (car goal) 'and))
                           (%expert-explanation-internal-justify-body-k (cdr goal) env depth
                             (lambda (proofs e)
                                (k (list 'and (expert-walk-term goal e) (list 'bindings (%expert-explanation-internal-proof-bindings e)) proofs) e))))
                          ((and (*expert-proof-groups?*) (pair? goal) (eq? (car goal) 'or))
                           (any (lambda (g) (%expert-explanation-internal-justify-k g env (- depth 1)
                                              (lambda (proof e) (k (list 'or (expert-walk-term goal e) proof) e))))
                                (cdr goal)))
                          ((or (expert-builtin-goal? goal) (expert-builtin-goal? walked))
				(%expert-explanation-justify-builtin goal walked env k)
                          )
                          (else (or (and (not (%expert-proof-root?)) (%expert-explanation-justify-ref walked env depth k))
                                    (%expert-explanation-justify-inherited walked env k)
                                    (and (not (and (%expert-proof-root?) (%expert-proof-selected)
                                      (eq? (car (%expert-core-path (cdr (assq '*claim-answer* (%expert-proof-selected))))) 'rule)))
                                      (%expert-explanation-justify-by-fact walked env k))
				    (any (lambda (indexed) (%expert-explanation-justify-by-rule walked (cdr indexed) env depth k (car indexed)))
                                 (expert-indexed *expert-rules*))))))))
(define (%expert-explanation-justify-inherited walked env k)
  "Describe the real inherited property claim; the legacy structural class selector is a projection, never an authored fact."
  (let* ((answer (assq '*claim-answer* env)) (claim (and answer (cdr answer)))
         (path (and claim (%expert-core-path claim))))
    (and path (eq? (car path) 'inherited) (equal? (car claim) walked) (%expert-core-supported? claim)
      (k (list 'inherited walked
           (list 'class-projection (caddr path))
           (map (lambda (leaf) (list 'fact (car leaf) (list 'claims (%expert-core-data leaf)))) (list-ref claim 5))
           (list 'annotations (%expert-core-data claim)) (list 'proof-path path)) env))))

(define (%expert-explanation-internal-justify-body-k goals env depth k)
	"(%expert-explanation-internal-justify-body-k goals env depth k)
The proofs of goals in turn, each under the bindings of those before it, given to k as a list."
	(if (null? goals)
		(k '() env)
		(parameterize ((%expert-proof-root? #f))
		(%expert-explanation-internal-justify-k (car goals) env depth
		           (lambda (p e) (%expert-explanation-internal-justify-body-k (cdr goals)
		             (if (assq '*claim-supports* e) (%expert-backward-with-weaker-cf env e) e)
		             (- depth 1) (lambda (ps e2) (k (cons p ps) e2))))))))

(define (%expert-explanation-internal-justify goal env depth)
	"(%expert-explanation-internal-justify goal env depth)
A proof of goal under env, or #f if it cannot be derived."
	(%expert-explanation-internal-justify-k goal env depth (lambda (p e) p)))

(define (%expert-explanation-solutions-to-prove pattern results)
	"(%expert-explanation-solutions-to-prove pattern results)
The solutions prove proves: one for each distinct binding of pattern's variables, or one in all for a pattern without them."
	(let ((vars (expert-query-variables pattern)))
		(cond ((any (lambda (e) (assq '*claim-answer* e)) results)
                       (map cdr (delete-duplicates
                         (map (lambda (e) (cons (list (map (lambda (v) (expert-walk v e)) vars)
                            (let ((a (assq '*claim-answer* e))) (and a (%expert-core-carrier-id (cdr a))))
                            (map %expert-core-claim-id (%expert-core-proof-supports e))) e)) results)
                          (lambda (a b)
                            (let ((left (car a)) (right (car b)))
                              (and (equal? (car left) (car right))
                                (if (and (cadr left) (cadr right))
                                    (%expert-core-carrier-id=? (cadr left) (cadr right))
                                    (equal? (cadr left) (cadr right)))
                                (equal? (caddr left) (caddr right))))))))
                      ((pair? vars) (expert-unique-by-vars vars results))
		      ((pair? results) (list (car results)))
		      (else '()))))

(define (expert-prove pattern . solutions)
	"(expert-prove pattern [solutions])
A proof tree for each solution of pattern: one for each distinct binding of its variables, found along any path, and one in all for a pattern without variables. Given solutions (eval-query's, perhaps filtered), it proves those, and runs no query."
	(let ((results (if (null? solutions) (expert-eval-query pattern '()) (car solutions))))
		(filter-map (lambda (env)
		  (let ((answer (assq '*claim-answer* env)))
		    (if (and answer (%expert-core-summary? (cdr answer)))
		        (%expert-explanation-prove-summary (cdr answer))
		        (parameterize ((%expert-proof-selected (and (assq '*claim-supports* env) env)))
		          (%expert-explanation-internal-justify pattern env %expert-explanation-state-explanation-depth-limit)))))
		            (%expert-explanation-solutions-to-prove pattern results))))
(define (expert-prove-paths pattern . solutions)
  "Enumerate real proof paths in the same engine; supplied evidence skips a fresh top-level query."
  (let ((results (if (null? solutions) (expert-eval-query pattern '()) (car solutions))) (paths '()))
    (for-each (lambda (env)
      (let ((answer (assq '*claim-answer* env)))
      (if (and answer (%expert-core-summary? (cdr answer)))
          (for-each (lambda (c)
            (let ((proof (%expert-explanation-prove-contribution c)))
              (when proof
                (when (>= (length paths) 128) (error "proof path limit"))
                (set! paths (append paths (list (list 'contribution
                  (list 'summary (%expert-core-data (cdr answer)))
                  (list 'strength (caddr c)) proof
                  (list 'all-contributions (map %expert-core-data (%expert-core-contributions (cdr answer)))))))))))
            (%expert-core-contributions (cdr answer)))
      (parameterize ((%expert-proof-selected (and (assq '*claim-supports* env) env)))
      (%expert-explanation-internal-justify-k pattern env %expert-explanation-state-explanation-depth-limit
        (lambda (proof solved)
          (when (>= (length paths) 128) (error "proof path limit"))
          (set! paths (append paths (list proof))) #f))))))
      (%expert-explanation-solutions-to-prove pattern results))
    paths))
(define (%expert-explanation-prove-contribution c)
  "A real rule/assumption proof at its own strength, never relabeled with the consensus confidence."
  (if (eq? (car (%expert-core-path c)) 'legacy-derived)
      (list 'assumption (%expert-core-data c) (list 'reason (cadr (%expert-core-path c))))
      (let* ((bindings (if (> (length c) 7) (list-ref c 7) '()))
             (env (%expert-core-answer-env (%expert-core-with-carriers
               (%expert-backward-with-cf (caddr c) bindings) (list c)) c)))
        (parameterize ((%expert-proof-selected env)
                       (*expert-proof-groups?* #t)
                       (%expert-proof-refs (if (> (length c) 8) (list-ref c 8) '()))
                       (%expert-proof-root? #t))
          (%expert-explanation-internal-justify (car c) env %expert-explanation-state-explanation-depth-limit)))))
(define (%expert-explanation-prove-summary summary)
  (let* ((scope (%expert-core-scope summary))
         (contributions (%expert-core-contributions summary)))
    (if (member scope (%expert-proof-scopes))
        (list 'reference scope (caddr summary) (list 'proof-path (list 'summary scope (caddr summary))))
        (parameterize ((%expert-proof-scopes (cons scope (%expert-proof-scopes))))
          (let ((proofs (map %expert-explanation-prove-contribution contributions)))
            (and (every (lambda (p) p) proofs)
              (if (null? (cdr proofs))
                  (append (filter (lambda (x) (not (and (pair? x) (eq? (car x) 'proof-path)))) (car proofs))
                    (list (list 'summary (%expert-core-data summary))
                    (list 'proof-path (list 'summary scope (caddr summary)))))
                  (list 'consensus (%expert-core-data summary)
                    (list 'scope scope) (list 'strengths (map caddr contributions))
                    proofs (list 'proof-path (list 'summary scope (caddr summary)))))))))))
(define (%expert-explanation-justify-ref walked env depth k)
  "Resolve a recorded summary edge through the same engine; base edges still use ordinary fact proof selection."
  (any (lambda (ref)
    (and (eq? (car ref) 'summary)
      (let* ((scope (cadr ref))
             (next ((*expert-query-unifier*) walked (car scope) env))
             (stored (and next (find (lambda (c) (equal? (%expert-core-scope c) scope))
                          (%expert-core-carriers (car scope)))))
             (summary (or stored (and next
               (find (lambda (c) (equal? (%expert-core-scope c) scope))
                 (filter-map (lambda (e) (let ((a (assq '*claim-answer* e))) (and a (cdr a))))
                   (expert-eval-query* (car scope) '() 0 '() #f)))))))
        (and summary (= (caddr summary) (caddr ref))
          (let ((proof (%expert-explanation-prove-summary summary)))
            (and proof (k proof (%expert-core-answer-env
              (%expert-core-with-carrier (%expert-backward-with-cf (caddr summary) next) summary) summary))))))))
    (%expert-proof-refs)))

;;; --- Textual explanation ---------------------------------------------------------------

(define (%expert-explanation-display-missing-pairs prefix pairs)
	"(%expert-explanation-display-missing-pairs prefix pairs)
Writes each (missing-triple context) pair on a line after prefix: the triple, then what it was needed for."
	(for-each (lambda (pair) (format #t "~a~a  (needed for ~a)~%" prefix (expert-plain-term (car pair)) (expert-plain-term (cadr pair))))
	          pairs))

(define (expert-explain pattern)
	"(expert-explain pattern)
The trace of pattern as a string, followed by the facts it lacks, if any."
	(with-output-to-string
		(lambda ()
			(expert-trace-query pattern)
			(let ((missing (expert-missing-facts pattern)))
				(when (pair? missing)
					(display "Missing facts:")
					(newline)
					(%expert-explanation-display-missing-pairs "  " missing))))))

(define (expert-explain-query pattern mode)
	"(expert-explain-query pattern mode)
Explains pattern in mode: text (explain), structured (prove), pretty (format-proof), or both (text and structured)."
	(case mode
		((text) (expert-explain pattern))
		((structured) (expert-prove pattern))
		((pretty) (expert-format-proof (expert-prove pattern)))
		((both) (list (expert-explain pattern) (expert-prove pattern)))
		(else (error "explain-query: unknown mode" mode))))

;;; --- Interactive / non-interactive querying ---------------------------------------------

(define (%expert-explanation-internal-assert-if-triple x)
	"(%expert-explanation-internal-assert-if-triple x)
Asserts x when it has a triple's shape. Answers whether it did."
	(and (%expert-explanation-fact-goal? x)
	     (begin (expert-assert-spo (car x) (cadr x) (caddr x)) #t)))

(define (expert-non-interactive-query pattern answers)
	"(expert-non-interactive-query pattern answers)
pattern's solutions, asserting answers (triples, or #f to skip one) one at a time while it has none and lacks facts."
	(let loop ((ans answers))
		(let ((results (expert-eval-query pattern '())))
			(if (or (pair? results) (null? (expert-missing-facts pattern)) (null? ans))
				results
				(begin
					(if (car ans) (%expert-explanation-internal-assert-if-triple (car ans)))
					(loop (cdr ans)))))))

(define (expert-interactive-query pattern . port)
	"(expert-interactive-query pattern [port])
Runs pattern, asking for each fact it lacks on port (the current input), until it has solutions or no fact is given; then prints its report. Answers its solutions."
	(%expert-explanation-interactive-query pattern (if (null? port) (current-input-port) (car port))))

(define (%expert-explanation-blank-line? line)
	"(%expert-explanation-blank-line? line)
True if line is the end of input or holds nothing but spaces."
	(or (eof-object? line) (string=? (string-trim line) "")))

(define (%expert-explanation-ask-for-missing! pair in)
	"(%expert-explanation-ask-for-missing! pair in)
Asks for the fact a (missing-triple context) pair lacks, reading a line from in, and asserts it if it is a triple. Answers whether it did."
	(format #t "Missing: ~a~%" (car pair))
	(display "Assert a fact (or blank to skip): ")
	(let ((line (read-line in)))
		(and (not (%expert-explanation-blank-line? line))
		     (%expert-explanation-internal-assert-if-triple (read (open-input-string line))))))

(define (%expert-explanation-report-results pattern results)
	"(%expert-explanation-report-results pattern results)
Prints pattern's report (run-and-display-query) and answers results."
	(%expert-explanation-render-results pattern results *expert-cf-threshold*)
	results)

(define (%expert-explanation-interactive-query pattern in)
	"(%expert-explanation-interactive-query pattern in)
interactive-query's loop, reading its answers from in."
	(let ((results (expert-eval-query pattern '())))
		(if (pair? results)
			(%expert-explanation-report-results pattern results)
			(let ((missing (expert-missing-facts pattern)))
				(if (memq #t (map (lambda (pair) (%expert-explanation-ask-for-missing! pair in)) missing))
					(%expert-explanation-interactive-query pattern in)
					(%expert-explanation-report-results pattern results))))))

;;; --- Pretty-printed structured proof -------------------------------------------------------

(define (%expert-explanation-internal-pprint-indent n w)
	"(%expert-explanation-internal-pprint-indent n w)
Writes the indentation of proof level n, w spaces a level."
	(display (make-string (* n w) #\space)))

(define (%expert-explanation-pprint-rule proof indent w)
	"(%expert-explanation-pprint-rule proof indent w)
A rule node, (rule head (bindings env) proofs): its head, then its bindings and its proofs a level in."
	(format #t "rule: ~a~%" (expert-plain-term (cadr proof)))
	(%expert-explanation-internal-pprint-indent (+ indent 1) w)
	(format #t "bindings: ~a~%" (expert-plain-term (cadr (caddr proof))))
	(for-each (lambda (p) (%expert-explanation-internal-pprint-proof p (+ indent 1) w)) (cadddr proof)))

(define (%expert-explanation-internal-pprint-proof proof indent w)
	"(%expert-explanation-internal-pprint-proof proof indent w)
Writes a proof tree as indented text: fact, rule and bindings nodes; anything else as it is."
	(%expert-explanation-internal-pprint-indent indent w)
	(cond ((%expert-explanation-operator? proof 'fact) (format #t "fact: ~a~%" (cadr proof)))
	      ((%expert-explanation-operator? proof 'rule) (%expert-explanation-pprint-rule proof indent w))
	      ((%expert-explanation-operator? proof 'bindings) (format #t "bindings: ~a~%" (expert-plain-term (cadr proof))))
	      (else (display proof) (newline))))

(define (%expert-explanation-proof-tree? proof)
	"(%expert-explanation-proof-tree? proof)
True if proof is one tree (it starts with its kind), not a list of them."
	(and (pair? proof) (symbol? (car proof))))

(define (expert-format-proof proof . width)
	"(expert-format-proof proof [width])
A proof tree, or prove's list of them, as indented text, width (2) spaces a level."
	(let ((w (if (null? width) 2 (car width))))
		(with-output-to-string
			(lambda ()
				(for-each (lambda (p) (%expert-explanation-internal-pprint-proof p 0 w))
				          (if (%expert-explanation-proof-tree? proof) (list proof) proof))))))

;;; --- The query report ----------------------------------------------------------------------

(define (%expert-explanation-display-binding v env)
	"(%expert-explanation-display-binding v env)
Writes a variable's line of a solution: its value, and the value's display name."
	(let ((binding (expert-walk v env)))
		(format #t "\t~a = ~a (~a)~%" v binding (if (symbol? binding) (expert-symbol->display-name binding) binding))))

(define (%expert-explanation-display-solution env target-vars)
	"(%expert-explanation-display-solution env target-vars)
Writes one solution: Yes for a query without variables, else each variable's value; then its CF."
	(format #t "  Solution:~%")
	(if (null? target-vars)
		(format #t "\tYes (CF = ~a)~%" (expert-env-cf env))
		(for-each (lambda (v) (%expert-explanation-display-binding v env)) target-vars))
	(format #t "\tCF = ~a~%" (expert-env-cf env))
	(format #t "~%"))

(define (%expert-explanation-report-solutions query-pattern threshold)
	"(%expert-explanation-report-solutions query-pattern threshold)
The solutions a report shows: distinct in the query's variables, each with a CF of magnitude threshold or more."
	(filter (lambda (env) (>= (abs (expert-env-cf env)) threshold))
	        (expert-unique-by-vars (expert-query-variables query-pattern) (expert-eval-query query-pattern '()))))

(define (expert-run-and-display-query query-pattern . threshold-arg)
	"(expert-run-and-display-query query-pattern [threshold])
Runs a query and prints its report: each solution with a CF of magnitude threshold (*cf-threshold*) or more, or No solutions found, then the facts it lacks."
	(%expert-explanation-render-results query-pattern (expert-eval-query query-pattern '())
          (if (null? threshold-arg) *expert-cf-threshold* (car threshold-arg))))

(define (%expert-explanation-render-results query-pattern raw threshold)
        "Renders already selected/scored query results without a second top-level query."
	(let* (
	       (target-vars (expert-query-variables query-pattern))
	       (results (filter (lambda (env) (>= (abs (expert-env-cf env)) threshold))
                                (expert-unique-by-vars target-vars raw)))
	       (missing (if (pair? raw) '() (expert-missing-facts query-pattern))))
		(format #t "--- Query results for ~a ---~%" query-pattern)
		(if (null? results)
			(format #t "  No solutions found.~%")
			(for-each (lambda (env) (%expert-explanation-display-solution env target-vars)) results))
		(when (pair? missing)
			(format #t "  Missing facts:~%")
			(%expert-explanation-display-missing-pairs "\t" missing))
		(newline)))
)
