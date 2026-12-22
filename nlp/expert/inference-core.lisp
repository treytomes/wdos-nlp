(require "context-state.lisp")
(expert-state-module
;;; Adapted with owner authorization from 9af692cc77d756cd12ad51c3f05708090f0cb6ed.
;;; inference-core.lisp -- shared inference machinery for the expert system: the
;;; rule base, defrule and its validation, unification and environments, support
;;; provenance, the conflict-resolution comparator, and solution dedup. Used by
;;; both backward-chaining.lisp and forward-chaining.lisp. Generic: no I/O and no
;;; domain-specific facts or rules.
;;;
;;; A library (specs/00-libraries-and-tests.md): the inference modules that cache
;;; results from the rules register with on-rules-changed.



(require "knowledge-base.lisp")

;;; --- The rule base ------------------------------------------------------------

;; Rule base entries are (head body-goals cf salience).
(define *expert-rules* '())

;; the procedures to call when the rules change (backward-chaining's memo,
;; forward-chaining's compiled network)
(define %expert-core-rules-listeners '())

(define (expert-on-rules-changed proc)
	"(expert-on-rules-changed proc)
Calls proc, with no arguments, whenever the rules change. Answers proc."
	(set! %expert-core-rules-listeners (append %expert-core-rules-listeners (list proc)))
	proc)

(define (%expert-core-rules-changed)
	"(%expert-core-rules-changed)
Calls every procedure registered with on-rules-changed."
	(for-each (lambda (proc) (proc)) %expert-core-rules-listeners))

(define (expert-set-rules! rules)
	"(expert-set-rules! rules)
Replaces the rule base with rules, a list of (head body cf salience), and tells the caches. Answers rules."
	(set! *expert-rules* rules)
	(%expert-core-rules-changed)
	rules)

(define (expert-reset-rules)
	"(expert-reset-rules)
Empties the rule base."
	(expert-set-rules! '()))

(define (%expert-core-rule-cf rule)
	"(%expert-core-rule-cf rule)
A rule's certainty factor, 1.0 when it has none."
	(if (>= (length rule) 3) (list-ref rule 2) 1.0))

(define (expert-rule-salience rule)
	"(expert-rule-salience rule)
A rule's salience, 0 when it has none."
	(if (>= (length rule) 4) (list-ref rule 3) 0))

;;; --- Built-in goals ------------------------------------------------------------

;; specs/02-comparisons.md: the four goals that compare numbers
(define %expert-core-comparison-operators (list '< '<= '> '>=))

;; every built-in goal's operator: the one list of them (a new built-in goes here,
;; in the evaluator, and in validate-rule-goal!)
(define %expert-core-builtin-operators
	(append (list 'and 'or 'not 'missing 'equal 'not-equal 'inherits? 'valid? 'at 'count 'sum) %expert-core-comparison-operators))

;; Optional packages register distinct operators; never replace legacy semantics.
(define %expert-core-extension-validators '())
(define %expert-core-extension-rule-checks '())
(define (expert-register-rule-check! checker)
	"(expert-register-rule-check! checker)
Registers a pure additional rule safety check (head body cf salience)."
	(set! %expert-core-extension-rule-checks (append %expert-core-extension-rule-checks (list checker)))
	checker)
(define (expert-register-goal-validator! operator validator)
	"(expert-register-goal-validator! operator validator)
Registers an optional built-in's safety validator. Does not mutate knowledge."
	(if (memq operator %expert-core-builtin-operators)
		(error "built-in operator already registered" operator))
	(set! %expert-core-builtin-operators (append %expert-core-builtin-operators (list operator)))
	(set! %expert-core-extension-validators (cons (cons operator validator) %expert-core-extension-validators))
	operator)

(define (expert-builtin-goal? goal)
	"(expert-builtin-goal? goal)
True if goal is a built-in goal (and, or, not, missing, equal, not-equal, a comparison, inherits?, valid?, at, count, sum), not a fact pattern, whatever its length."
	(and (pair? goal) (memq (car goal) %expert-core-builtin-operators) #t))

(define (expert-comparison-goal? goal)
	"(expert-comparison-goal? goal)
True if goal compares numbers: (< a b), (<= a b), (> a b) or (>= a b)."
	(and (pair? goal) (memq (car goal) %expert-core-comparison-operators) #t))

(define (%expert-core-compare operator a b)
	"(%expert-core-compare operator a b)
Applies a comparison operator (<, <=, > or >=) to two numbers."
	(case operator ((<) (< a b)) ((<=) (<= a b)) ((>) (> a b)) (else (>= a b))))

(define (expert-comparison-holds? goal env)
	"(expert-comparison-holds? goal env)
True if a comparison goal holds under env: both sides, walked, are numbers in that order. A side that is no number, or still a variable, makes it false (R-2); a goal without exactly two sides is an error."
	(if (not (= (length goal) 3)) (error "comparison goal requires two terms" goal))
	(let ((a (expert-walk (cadr goal) env)) (b (expert-walk (caddr goal) env)))
		(and (real? a) (real? b) (%expert-core-compare (car goal) a b))))

;;; --- Validating rules -------------------------------------------------------------
;;; Each validator checks one kind of goal and answers the variables it binds,
;;; given those bound before it.

(define (%expert-core-internal-rule-vars-difference left right)
	"(%expert-core-internal-rule-vars-difference left right)
The variables of left that are not in right."
	(remove (lambda (v) (memq v right)) left))

(define (%expert-core-internal-every-branch-binds? variable branches)
	"(%expert-core-internal-every-branch-binds? variable branches)
True if every branch (a list of the variables it binds) binds variable."
	(every (lambda (branch) (memq variable branch)) branches))

(define (%expert-core-goal-arity goal)
	"(%expert-core-goal-arity goal)
The number of terms after a goal's operator."
	(- (length goal) 1))

(define (%expert-core-require-arity! goal n message)
	"(%expert-core-require-arity! goal n message)
Raises message unless goal has exactly n terms after its operator."
	(if (not (= (%expert-core-goal-arity goal) n)) (error message goal)))

(define (%expert-core-require-bound! variables bound message goal)
	"(%expert-core-require-bound! variables bound message goal)
Raises message, with the first of variables that is not in bound, if there is one."
	(let ((unbound (find (lambda (v) (not (memq v bound))) variables)))
		(if unbound (error message unbound goal))))

(define (%expert-core-validate-test goal bound)
	"(%expert-core-validate-test goal bound)
A test (equal, not-equal or a comparison): two terms, every variable bound before it. Binds nothing."
	(%expert-core-require-arity! goal 2 "rule goal has wrong arity")
	(%expert-core-require-bound! (expert-query-variables (cdr goal)) bound "rule test uses an unbound variable" goal)
	'())

(define (%expert-core-validate-not goal bound)
	"(%expert-core-validate-not goal bound)
(not subgoal): one valid subgoal, every variable bound before it. Binds nothing."
	(%expert-core-require-arity! goal 1 "not goal requires exactly one subgoal")
	(%expert-core-internal-validate-rule-goal! (cadr goal) bound)
	(%expert-core-require-bound! (expert-query-variables (cadr goal)) bound "negated goal uses an unbound variable" goal)
	'())

(define (%expert-core-validate-missing goal bound)
	"(%expert-core-validate-missing goal bound)
(missing s p o): three terms, every variable bound before it. Binds nothing."
	(%expert-core-require-arity! goal 3 "missing goal requires three terms")
	(%expert-core-require-bound! (expert-query-variables (cdr goal)) bound "negated goal uses an unbound variable" goal)
	'())

(define (%expert-core-validate-and goal bound)
	"(%expert-core-validate-and goal bound)
(and goal ...): each goal valid given those before it. Binds what its goals bind."
	(if (< (%expert-core-goal-arity goal) 1) (error "and goal cannot be empty" goal))
	(let ((known (fold (lambda (g known) (append (%expert-core-internal-validate-rule-goal! g known) known)) bound (cdr goal))))
		(%expert-core-internal-rule-vars-difference (delete-duplicates known eq?) bound)))

(define (%expert-core-validate-or goal bound)
	"(%expert-core-validate-or goal bound)
(or goal ...): each branch valid on its own. Binds what every branch binds."
	(if (< (%expert-core-goal-arity goal) 1) (error "or goal cannot be empty" goal))
	(let ((branches (map (lambda (g) (append (%expert-core-internal-validate-rule-goal! g bound) bound)) (cdr goal))))
		(filter (lambda (v) (%expert-core-internal-every-branch-binds? v (cdr branches)))
		        (%expert-core-internal-rule-vars-difference (car branches) bound))))

(define (%expert-core-validate-inherits goal bound)
	"(%expert-core-validate-inherits goal bound)
(inherits? x y): two terms, both bound before it. Binds nothing."
	(%expert-core-require-arity! goal 2 "inherits? goal requires two terms")
	(%expert-core-require-bound! (expert-query-variables (cdr goal)) bound "inherits? uses an unbound variable" goal)
	'())

(define (%expert-core-validate-valid goal bound)
	"(%expert-core-validate-valid goal bound)
(valid? s p o time): four terms. Binds the fact's variables."
	(%expert-core-require-arity! goal 4 "valid? goal requires four terms")
	(append (expert-query-variables (list (cadr goal) (caddr goal) (cadddr goal))) bound))

(define (%expert-core-validate-at goal bound)
	"(%expert-core-validate-at goal bound)
(at time subgoal): the time bound before it, the subgoal valid. Binds what the subgoal binds."
	(%expert-core-require-arity! goal 2 "at goal requires a time and a subgoal")
	(%expert-core-require-bound! (expert-query-variables (cadr goal)) bound "at goal uses an unbound time variable" goal)
	(%expert-core-internal-validate-rule-goal! (caddr goal) bound))

(define (%expert-core-binds-result result bound)
	"(%expert-core-binds-result result bound)
What an aggregate binds: its result variable, unless it was bound already."
	(if (memq result bound) '() (list result)))

(define (%expert-core-validate-count goal bound)
	"(%expert-core-validate-count goal bound)
(count ?n subgoal): a result variable and a valid subgoal. Binds ?n."
	(%expert-core-require-arity! goal 2 "count goal requires a result variable and a subgoal")
	(if (not (expert-variable? (cadr goal))) (error "count result must be a variable" goal))
	(%expert-core-internal-validate-rule-goal! (caddr goal) '())
	(%expert-core-binds-result (cadr goal) bound))

(define (%expert-core-validate-sum goal bound)
	"(%expert-core-validate-sum goal bound)
(sum ?total ?value subgoal): two variables and a subgoal that binds ?value. Binds ?total."
	(%expert-core-require-arity! goal 3 "sum goal requires a result variable, value variable, and subgoal")
	(if (not (and (expert-variable? (cadr goal)) (expert-variable? (caddr goal)))) (error "sum result and value must be variables" goal))
	(if (not (memq (caddr goal) (%expert-core-internal-validate-rule-goal! (cadddr goal) '())))
		(error "sum value variable must be bound by its subquery" (caddr goal) goal))
	(%expert-core-binds-result (cadr goal) bound))

(define (%expert-core-validate-fact goal bound)
	"(%expert-core-validate-fact goal bound)
A fact pattern, (s p o). Binds its variables."
	(if (not (= (%expert-core-goal-arity goal) 2)) (error "unknown rule goal or wrong SPO arity" goal))
	(append (expert-query-variables goal) bound))

(define (%expert-core-goal-validator operator)
	"(%expert-core-goal-validator operator)
The validator for goals with operator; fact patterns' for any other."
	(case operator
		((equal not-equal < <= > >=) %expert-core-validate-test)
		((not) %expert-core-validate-not)
		((missing) %expert-core-validate-missing)
		((and) %expert-core-validate-and)
		((or) %expert-core-validate-or)
		((inherits?) %expert-core-validate-inherits)
		((valid?) %expert-core-validate-valid)
		((at) %expert-core-validate-at)
		((count) %expert-core-validate-count)
		((sum) %expert-core-validate-sum)
		(else (let ((entry (assoc operator %expert-core-extension-validators)))
			(if entry (cdr entry) %expert-core-validate-fact)))))

(define (%expert-core-internal-validate-rule-goal! goal bound)
	"(%expert-core-internal-validate-rule-goal! goal bound)
Checks a rule's goal, given the variables bound before it, and answers the variables it guarantees to bind once it succeeds. A bad goal is an error."
	(if (not (and (pair? goal) (list? goal))) (error "rule goal must be a nonempty list" goal))
	((%expert-core-goal-validator (car goal)) goal bound))

(define (%expert-core-validate-rule-form! head body cf salience)
	"(%expert-core-validate-rule-form! head body cf salience)
Checks a rule's parts: the head a triple, the body a list, cf a real in [-1, 1], salience an integer."
	(if (not (and (list? head) (= (length head) 3))) (error "rule head must be an SPO triple" head))
	(if (not (and (list? body) (real? cf) (>= cf -1) (<= cf 1))) (error "rule :cf must be a finite real number in [-1, 1]" cf))
	(if (not (integer? salience)) (error "rule :salience must be an integer" salience)))

(define (%expert-core-body-bindings body)
	"(%expert-core-body-bindings body)
Every variable a rule body binds, checking each goal given those before it."
	(fold (lambda (goal bound) (append (%expert-core-internal-validate-rule-goal! goal bound) bound)) '() body))

(define (expert-validate-rule! head body cf salience)
	"(expert-validate-rule! head body cf salience)
Checks a rule before it is registered: its parts, every body goal, and that the body binds every variable of the head. Answers #t; a bad rule is an error."
	(%expert-core-validate-rule-form! head body cf salience)
	(%expert-core-require-bound! (expert-query-variables head) (%expert-core-body-bindings body) "rule head contains an unbound variable" head)
	(for-each (lambda (checker) (checker head body cf salience)) %expert-core-extension-rule-checks)
	#t)

(define (%expert-core-internal-register-rule! head body cf salience)
	"(%expert-core-internal-register-rule! head body cf salience)
Validates a rule, appends it to the rule base, and tells the caches. Answers head."
	(expert-validate-rule! head body cf salience)
	(set! *expert-rules* (append *expert-rules* (list (list head body cf salience))))
	(%expert-core-rules-changed)
	head)

(define (%expert-core-same-rule? rule head body cf salience)
	"(%expert-core-same-rule? rule head body cf salience)
True if rule has this head and body, and a CF and salience equal as numbers (:cf 1 is CF 1.0)."
	(and (equal? (car rule) head)
	     (equal? (cadr rule) body)
	     (= (%expert-core-rule-cf rule) cf)
	     (= (expert-rule-salience rule) salience)))

(define (expert-rule-defined? head body cf salience)
	"(expert-rule-defined? head body cf salience)
True if the rule base holds this rule already (%same-rule?)."
	(any (lambda (rule) (%expert-core-same-rule? rule head body cf salience)) *expert-rules*))

(define (expert-define-rule-once! head body . options)
	"(expert-define-rule-once! head body [cf [salience]])
Defines a rule as defrule does, unless the rule base holds it already (rule-defined?). cf is 1.0 and salience 0 by default. Answers #t if it defined it, #f if not."
	(let ((cf (if (pair? options) (car options) 1.0))
	      (salience (if (and (pair? options) (pair? (cdr options))) (cadr options) 0)))
		(if (expert-rule-defined? head body cf salience)
			#f
			(begin (%expert-core-internal-register-rule! head body cf salience) #t))))

(define-syntax expert-defrule
	"(expert-defrule (head-pattern) (body-goal) ... [:cf n] [:salience n])
Defines a logical inference rule for both inference directions."
	(syntax-rules (:cf :salience)
		((_ head body ... :cf cf :salience salience) (%expert-core-internal-register-rule! 'head (list 'body ...) cf salience))
		((_ head body ... :salience salience :cf cf) (%expert-core-internal-register-rule! 'head (list 'body ...) cf salience))
		((_ head body ... :cf cf) (%expert-core-internal-register-rule! 'head (list 'body ...) cf 0))
		((_ head body ... :salience salience) (%expert-core-internal-register-rule! 'head (list 'body ...) 1.0 salience))
		((_ head body ...) (%expert-core-internal-register-rule! 'head (list 'body ...) 1.0 0))))

;;; --- Variables, environments and unification ------------------------------------

(define (expert-variable? sym)
	"(expert-variable? sym)
True if sym is a logic variable: a symbol whose name starts with ?."
	(and (symbol? sym) (char=? (string-ref (symbol->string sym) 0) #\?)))

(define (expert-walk var env)
	"(expert-walk var env)
Follows var's bindings in env to a value, or to a variable that is unbound."
	(let ((binding (and (symbol? var) (assoc var env))))
		(if binding (expert-walk (cdr binding) env) var)))

(define (%expert-core-internal-occurs? var term env)
	"(%expert-core-internal-occurs? var term env)
True if var occurs anywhere in term, its bindings walked."
	(let ((term (expert-walk term env)))
		(cond ((equal? var term) #t)
		      ((pair? term) (or (%expert-core-internal-occurs? var (car term) env) (%expert-core-internal-occurs? var (cdr term) env)))
		      (else #f))))

(define (%expert-core-bind var value env)
	"(%expert-core-bind var value env)
env with var bound to value, or #f when value contains var (the occur check)."
	(and (not (%expert-core-internal-occurs? var value env)) (expert-extend-env var value env)))

(define (%expert-core-unify-pairs x y env)
	"(%expert-core-unify-pairs x y env)
Unifies two pairs: their cars, then their cdrs in the environment that gives."
	(let ((env2 (expert-unify (car x) (car y) env)))
		(and env2 (expert-unify (cdr x) (cdr y) env2))))

(define (expert-unify x y env)
	"(expert-unify x y env)
The environment that makes x and y equal, extending env, or #f if none does. Has an occur check."
	(%expert-context-charge! 1)
	(let ((x (expert-walk x env)) (y (expert-walk y env)))
		(cond ((equal? x y) env)
		      ((expert-variable? x) (%expert-core-bind x y env))
		      ((expert-variable? y) (%expert-core-bind y x env))
		      ((and (pair? x) (pair? y)) (%expert-core-unify-pairs x y env))
		      (else #f))))

(define (expert-extend-env var val env)
	"(expert-extend-env var val env)
env with var bound to val, at the front."
	(cons (cons var val) env))

(define (expert-env-cf env)
	"(expert-env-cf env)
The certainty factor env carries, 1.0 when it has none."
	(let ((b (assoc '*cf* env)))
		(if b (cdr b) 1.0)))

;;; --- Fresh variables ------------------------------------------------------------------

;; the count behind every fresh variable's name
(define %expert-core-state-fresh-counter 0)

(define (expert-fresh-var . prefix)
	"(expert-fresh-var [prefix])
A new logic variable, its name prefix (?v) and the next count."
	(set! %expert-core-state-fresh-counter (+ %expert-core-state-fresh-counter 1))
	(let ((p (if (null? prefix) "?v" (car prefix))))
		(string->symbol (string-append p (number->string %expert-core-state-fresh-counter)))))

(define (expert-rename-var v)
	"(expert-rename-var v)
A fresh variable named after v: ?parent becomes ?parent~531, the ~ between the name and the count, so variable-origin can tell ?x1~7 from ?x2~8."
	(expert-fresh-var (string-append (symbol->string v) "~")))

(define (expert-variable-origin v)
	"(expert-variable-origin v)
The variable rename-var named v after: ?parent for ?parent~531, and for ?parent~531~602, renamed again; any other variable as itself."
	(let ((cut (string-index (symbol->string v) #\~)))
		(if cut (string->symbol (substring (symbol->string v) 0 cut)) v)))

;; Renaming a term threads a mapping, ((variable . fresh) ...), through it, so a
;; variable met twice gets the same fresh name. Each answers (term . mapping).

(define (%expert-core-rename-variable var mapping)
	"(%expert-core-rename-variable var mapping)
var's fresh name and the mapping: the one it has, or a new one (rename-var) added to it."
	(let ((b (assoc var mapping)))
		(if b
			(cons (cdr b) mapping)
			(let ((fresh (expert-rename-var var)))
				(cons fresh (cons (cons var fresh) mapping))))))

(define (%expert-core-rename-pair pair mapping)
	"(%expert-core-rename-pair pair mapping)
A pair renamed: its car, then its cdr with the mapping that gives."
	(let* ((head (%expert-core-rename-term (car pair) mapping))
	       (tail (%expert-core-rename-term (cdr pair) (cdr head))))
		(cons (cons (car head) (car tail)) (cdr tail))))

(define (%expert-core-rename-term term mapping)
	"(%expert-core-rename-term term mapping)
term with each variable replaced by its fresh name, and the mapping grown with any new ones."
	(cond ((expert-variable? term) (%expert-core-rename-variable term mapping))
	      ((pair? term) (%expert-core-rename-pair term mapping))
	      (else (cons term mapping))))

(define (expert-freshen-rule rule)
	"(expert-freshen-rule rule)
The rule with every logic variable renamed to a fresh one, consistently (head first, then the body in order), so applying it never captures the caller's variables. Answers (head body cf salience)."
	(let* ((head (%expert-core-rename-term (car rule) '()))
	       (body (%expert-core-rename-term (cadr rule) (cdr head))))
		(list (car head) (car body) (%expert-core-rule-cf rule) (expert-rule-salience rule))))

;;; --- Support provenance ------------------------------------------------------------------

(define (expert-walk-term term env)
  "(expert-walk-term term env) Recursively apply bindings; shared by core inference and optional proofs."
  (cond ((expert-variable? term)
         (let ((v (expert-walk term env))) (if (expert-variable? v) v (expert-walk-term v env))))
        ((pair? term) (cons (expert-walk-term (car term) env) (expert-walk-term (cdr term) env)))
        (else term)))

(define (expert-env-supports env)
	"(expert-env-supports env)
The fact triples an inference environment records as its support."
	(let ((entry (assoc '*supports* env)))
		(if entry (cdr entry) '())))

(define (expert-public-env env)
	"(expert-public-env env)
env without its support provenance, as callers see it."
	(alist-delete '*supports* env eq?))

(define (expert-with-support env triple)
	"(expert-with-support env triple)
env with triple added to its support, once."
	(let ((supports (expert-env-supports env)))
		(if (member triple supports)
			env
			(cons (cons '*supports* (cons triple supports)) (alist-delete '*supports* env eq?)))))

(define (expert-with-supports env triples)
	"(expert-with-supports env triples)
env with each of triples added to its support."
	(fold (lambda (triple result) (expert-with-support result triple)) env triples))

(define (expert-support-recency env)
	"(expert-support-recency env)
The newest assertion time among env's supporting facts, 0 when it has none."
	(fold (lambda (triple newest) (max newest (expert-fact-recency triple))) 0 (expert-env-supports env)))

;;; --- Conflict resolution --------------------------------------------------------------------

(define (expert-indexed items)
	"(expert-indexed items)
items paired with their places from 0: ((0 . first) (1 . second) ...). Rules and their matches are numbered this way for the agenda's tie-breakers."
	(let loop ((items items) (i 0) (acc '()))
		(if (null? items)
			(reverse acc)
			(loop (cdr items) (+ i 1) (cons (cons i (car items)) acc)))))

(define (%expert-core-activation-keys activation)
	"(%expert-core-activation-keys activation)
The keys an activation is ordered by, each smaller first: salience, specificity and recency negated (the highest first), then its two stable tie-breakers."
	(list (- (list-ref activation 1)) (- (list-ref activation 2)) (- (list-ref activation 3))
	      (list-ref activation 4) (list-ref activation 5)))

(define (%expert-core-keys-before? a b)
	"(%expert-core-keys-before? a b)
True if the key list a sorts before b: the first key that differs decides, the smaller first; the last key decides alone."
	(cond ((null? (cdr a)) (< (car a) (car b)))
	      ((< (car a) (car b)) #t)
	      ((> (car a) (car b)) #f)
	      (else (%expert-core-keys-before? (cdr a) (cdr b)))))

(define (%expert-core-internal-activation-before? a b)
	"(%expert-core-internal-activation-before? a b)
True if activation a fires before b: higher salience, then specificity, then recency, then the stable tie-breakers."
	(%expert-core-keys-before? (%expert-core-activation-keys a) (%expert-core-activation-keys b)))

(define (expert-sort-activations activations)
	"(expert-sort-activations activations)
The activations in firing order (activation-before?; a stable sort)."
	(sort activations %expert-core-internal-activation-before?))

;;; --- Solutions -----------------------------------------------------------------------------------

(define (expert-extract-query-variable query-pattern)
	"(expert-extract-query-variable query-pattern)
The first logic variable in query-pattern, or #f."
	(find expert-variable? query-pattern))

(define (%expert-core-internal-env-equal? a b)
	"(%expert-core-internal-env-equal? a b)
True if environments a and b bind the same variables to equal values, walked."
	(and (= (length a) (length b))
	     (every (lambda (binding)
	              (let ((var (car binding)))
	                (and (assoc var b) (equal? (expert-walk var a) (expert-walk var b)))))
	            a)))

(define (expert-unique-solutions results)
	"(expert-unique-solutions results)
results without repeated environments (env-equal?), the first of each kept."
	(delete-duplicates results (lambda (kept env) (%expert-core-internal-env-equal? env kept))))

(define (%expert-core-internal-collect-vars pattern)
	"(%expert-core-internal-collect-vars pattern)
Every logic variable in pattern, repeats too, in the order met."
	(cond ((expert-variable? pattern) (list pattern))
	      ((pair? pattern) (append (%expert-core-internal-collect-vars (car pattern)) (%expert-core-internal-collect-vars (cdr pattern))))
	      (else '())))

(define (expert-query-variables pattern)
	"(expert-query-variables pattern)
The distinct logic variables in pattern, in first-occurrence order."
	(delete-duplicates (%expert-core-internal-collect-vars pattern) eq?))

(define (%expert-core-solution-key vars env)
	"(%expert-core-solution-key vars env)
What a solution says about vars: their walked values, in order."
	(map (lambda (v) (expert-walk v env)) vars))

(define (expert-unique-by-vars vars results)
	"(expert-unique-by-vars vars results)
results without solutions that agree on vars (their walked values), the first of each kept. With no vars, without repeated environments (unique-solutions)."
	(if (null? vars)
		(expert-unique-solutions results)
		(map cdr (delete-duplicates (map (lambda (env) (cons (%expert-core-solution-key vars env) env)) results)
		                            (lambda (kept keyed) (equal? (car kept) (car keyed)))))))
)
