;;; Adapted with owner authorization from 9af692cc77d756cd12ad51c3f05708090f0cb6ed.
;;; data.lisp -- the family the demos and the tests reason about: OAV frames,
;;; turned into SPO facts, and the family rules (has-parent, has-sibling,
;;; has-uncle, has-aunt). A library (specs/00-libraries-and-tests.md): a program or
;;; a test calls (load-family-data), as often as it needs a fresh family. A second
;;; call adds nothing the first did not: each value and each rule goes in once.


(require "knowledge-base.lisp")
(require "inference-core.lisp")

;; The family, as frames: (person (attribute value ...) ...). The order is the
;; order the values go in, which is the order the facts come out in.
(define %expert-data-family
	'((grandparent-a (age 70) (gender male) (child parent-a parent-b parent-c))
	  (grandparent-b (age 66) (gender female) (child parent-a parent-b parent-c))
	  (parent-c (age 40) (gender male) (child child-c))
	  (partner-c (age 38) (gender female) (child child-c))
	  (child-c (age 0) (gender female))
	  (parent-b (age 42) (gender male) (child child-b1 child-b2 child-b3 child-b4))
	  (partner-b (age 41) (gender female) (child child-b1 child-b2 child-b3 child-b4))
	  (child-b1 (age 8) (gender female))
	  (child-b2 (age 6) (gender male))
	  (child-b3 (age 4) (gender female))
	  (child-b4 (age 1) (gender male))
	  (parent-a (age 44) (gender male) (child child-a))
	  (partner-a (age 42) (gender female) (child child-a))
	  (child-a (age 5) (gender female))))

;; The family rules, each (head body-goal ...), with defrule's defaults: CF 1.0, salience 0.
(define %expert-data-family-rules
	'(((?child has-parent ?parent) (?parent has-child ?child))
	  ((?person has-sibling ?sibling) (?parent has-child ?person) (?parent has-child ?sibling) (not-equal ?person ?sibling))
	  ((?nephew-niece has-uncle ?uncle) (?nephew-niece has-parent ?parent) (?parent has-sibling ?uncle) (?uncle has-gender male))
	  ((?nephew-niece has-aunt ?aunt) (?nephew-niece has-parent ?parent) (?parent has-sibling ?aunt) (?aunt has-gender female))))

(define (%expert-data-holds-value? current value)
	"(%expert-data-holds-value? current value)
True if a slot's current value is value, or a list that has it."
	(if (list? current) (member value current) (equal? current value)))

(define (%expert-data-add-oav-once subject attribute value)
	"(%expert-data-add-oav-once subject attribute value)
add-oav, unless the slot already holds value."
	(if (not (%expert-data-holds-value? (expert-get-oav subject attribute) value))
		(expert-add-oav subject attribute value)))

(define (%expert-data-add-slot-once subject slot)
	"(%expert-data-add-slot-once subject slot)
Adds each value of a slot, (attribute value ...), to subject's frame, once each, in order."
	(for-each (lambda (value) (%expert-data-add-oav-once subject (car slot) value)) (cdr slot)))

(define (%expert-data-add-frame-once frame)
	"(%expert-data-add-frame-once frame)
Adds a frame, (subject slot ...), to the OAV store, slot by slot."
	(for-each (lambda (slot) (%expert-data-add-slot-once (car frame) slot)) (cdr frame)))

(define (%expert-data-assert-triple triple)
	"(%expert-data-assert-triple triple)
Asserts a triple as a base fact."
	(apply expert-assert-spo triple))

(define (expert-load-family-data)
	"(expert-load-family-data)
Asserts the family's facts (its frames, as SPO triples) and defines the family rules, adding to what the knowledge base and the rules hold; calling it again adds nothing more. Answers #t."
	(for-each %expert-data-add-frame-once %expert-data-family)
	(for-each %expert-data-assert-triple (expert-oav->spo expert-attribute->predicate))
	;; each as defrule defines it, unless the rules already hold it
	(for-each (lambda (rule) (expert-define-rule-once! (car rule) (cdr rule))) %expert-data-family-rules)
	#t)
