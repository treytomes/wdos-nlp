;;; snowball-english.lisp -- Snowball English / Porter2 stemming.
;;;
;;; Public API:
;;;   (require "nlp/snowball/snowball-english.lisp") ; from the project root
;;;   (snowball-english-stem "building")         ; => "build"
;;;   (snowball-english-stem-list '("builds" "built"))
;;;
;;; COMPATIBILITY TARGET: NLTK 3.9.2's EnglishStemmer, with its default
;;; ignore_stopwords=False. This is the classic Porter2/Snowball 2.x rule
;;; set, NOT the revised English rules introduced in Snowball 3.x.
;;;
;;; Primary implementation source (version pinned):
;;; https://github.com/nltk/nltk/blob/3.9.2/nltk/stem/snowball.py
;;; Classes EnglishStemmer and _StandardStemmer.
;;; Copyright (C) 2001-2025 NLTK Project. Authors include Peter Michael Stahl
;;; and Peter Ljunglof. Algorithm by Dr Martin Porter.
;;; Adapted under Apache-2.0; see snowball-english-LICENSE.txt.
;;;
;;; Algorithm specification / historical Snowball source:
;;; https://snowballstem.org/algorithms/english/stemmer.html
;;; https://github.com/snowballstem/snowball/blob/v2.2.0/algorithms/english.sbl
;;; The live specification now includes newer rules; use the pinned sources
;;; above when comparing outputs from this implementation.
;;;
;;; Contract:
;;; - Input is one string token; result is a lowercased stem string.
;;; - No tokenization, stop-word removal, dictionary or grammatical analysis.
;;; - Empty strings and strings of length <= 2 return lowercased unchanged.
;;; - Normalize U+2018/U+2019/U+201B apostrophes on longer, nonexception words.
;;; - Never mutate the caller's string. Each call has its own working state.
;;; - English rules only: arbitrary Unicode is accepted, not linguistically
;;;   interpreted. Lowercasing uses wdos's string-downcase.
;;; - Stems need not be dictionary words; e.g. "studies" becomes "studi".
;;;
;;; Implementation notes:
;;; The state vector holds word, R1 and R2 as strings, following NLTK rather
;;; than recalculating regions after each edit. A region begins immediately
;;; AFTER a vowel followed by a consonant; R2 repeats that search inside R1.
;;; Marked uppercase Y is a consonant. Region edits preserve NLTK's boundary
;;; behavior, including its special R2 "e" fallbacks in step 2.
;;; Suffix lists are longest-first. A matched suffix blocks shorter matches,
;;; even when its region/preceding-letter condition fails.

(library snowball-english
	(export snowball-english-stem snowball-english-stem-list))

(define %sb-vowels (string->list "aeiouy"))
(define %sb-li-letters (string->list "cdeghkmnrt"))
(define %sb-doubles '("bb" "dd" "ff" "gg" "mm" "nn" "pp" "rr" "tt"))

; NLTK checks this expanded exception table before apostrophe normalization.
(define %sb-exceptions
	(alist->hash-table
		'(("skis" . "ski") ("skies" . "sky") ("dying" . "die")
		  ("lying" . "lie") ("tying" . "tie") ("idly" . "idl")
		  ("gently" . "gentl") ("ugly" . "ugli") ("early" . "earli")
		  ("only" . "onli") ("singly" . "singl") ("sky" . "sky")
		  ("news" . "news") ("howe" . "howe") ("atlas" . "atlas")
		  ("cosmos" . "cosmos") ("bias" . "bias") ("andes" . "andes")
		  ("inning" . "inning") ("innings" . "inning")
		  ("outing" . "outing") ("outings" . "outing")
		  ("canning" . "canning") ("cannings" . "canning")
		  ("herring" . "herring") ("herrings" . "herring")
		  ("earring" . "earring") ("earrings" . "earring")
		  ("proceed" . "proceed") ("proceeds" . "proceed")
		  ("proceeded" . "proceed") ("proceeding" . "proceed")
		  ("exceed" . "exceed") ("exceeds" . "exceed")
		  ("exceeded" . "exceed") ("exceeding" . "exceed")
		  ("succeed" . "succeed") ("succeeds" . "succeed")
		  ("succeeded" . "succeed") ("succeeding" . "succeed"))))

(define (%sb-vowel? c) (if (memv c %sb-vowels) #t #f))
(define (%sb-has-vowel? text) (any %sb-vowel? (string->list text)))
(define (%sb-word state) (vector-ref state 0))
(define (%sb-r1 state) (vector-ref state 1))
(define (%sb-r2 state) (vector-ref state 2))

(define (%sb-cut text count)
	(substring text 0 (max 0 (- (string-length text) count))))

(define (%sb-suffix word suffixes)
	(find (lambda (suffix) (string-suffix? suffix word)) suffixes))

(define (%sb-delete! state count)
	; A suffix deletion trims each region, even if the region is shorter.
	(do ((i 0 (+ i 1))) ((= i 3))
		(vector-set! state i (%sb-cut (vector-ref state i) count))))

(define (%sb-replace! state count replacement r2-fallback)
	; A replacement reaches a region only if all replaced letters lie in it.
	(vector-set! state 0 (string-append (%sb-cut (%sb-word state) count) replacement))
	(do ((i 1 (+ i 1))) ((= i 3))
		(let ((region (vector-ref state i)))
			(vector-set! state i
				(if (>= (string-length region) count)
					(string-append (%sb-cut region count) replacement)
					(if (= i 2) r2-fallback ""))))))

(define (%sb-prelude word)
	; Normalize apostrophes, drop one leading apostrophe, and mark consonant y.
	(let* ((normalized
				(list->string
					(map (lambda (c)
							(if (memv (char->integer c) '(8216 8217 8219))
								(integer->char 39)
								c))
						 (string->list word))))
		   (text (string-copy
					(if (string-prefix? "'" normalized)
						(substring normalized 1 (string-length normalized))
						normalized))))
		(let loop ((i 0))
			(when (< i (string-length text))
				(when (and (char=? (string-ref text i) #\y)
						   (or (= i 0) (%sb-vowel? (string-ref text (- i 1)))))
					(string-set! text i #\Y))
				(loop (+ i 1))))
		text))

(define (%sb-region text)
	(let ((n (string-length text)))
		(let loop ((i 1))
			(cond ((>= i n) "")
				  ((and (%sb-vowel? (string-ref text (- i 1)))
						(not (%sb-vowel? (string-ref text i))))
					(substring text (+ i 1) n))
				  (else (loop (+ i 1)))))))

(define (%sb-state word)
	(let* ((prefix (find (lambda (p) (string-prefix? p word))
						'("gener" "commun" "arsen")))
		   (r1 (if prefix (substring word (string-length prefix) (string-length word))
					   (%sb-region word))))
		(vector word r1 (%sb-region r1))))

(define (%sb-short-syllable? word)
	; CVC excluding final w/x/Y, or initial VC; Y is not a vowel.
	(let ((n (string-length word)))
		(cond
			((>= n 3)
				(and (not (%sb-vowel? (string-ref word (- n 3))))
					 (%sb-vowel? (string-ref word (- n 2)))
					 (not (%sb-vowel? (string-ref word (- n 1))))
					 (not (memv (string-ref word (- n 1)) '(#\w #\x #\Y)))))
			((= n 2)
				(and (%sb-vowel? (string-ref word 0))
					 (not (%sb-vowel? (string-ref word 1)))))
			(else #f))))

(define (%sb-step0! state)
	; Remove possessive apostrophe suffixes before plural handling.
	(let ((suffix (%sb-suffix (%sb-word state) '("'s'" "'s" "'"))))
		(when suffix (%sb-delete! state (string-length suffix)))))

(define (%sb-step1a! state)
	; Plurals: sses -> ss; ies/ied -> i or ie; s requires an earlier vowel.
	(let* ((word (%sb-word state))
		   (suffix (%sb-suffix word '("sses" "ied" "ies" "us" "ss" "s"))))
		(cond
			((equal? suffix "sses") (%sb-delete! state 2))
			((member suffix '("ied" "ies"))
				(%sb-delete! state (if (> (- (string-length word) 3) 1) 2 1)))
			((and (equal? suffix "s") (%sb-has-vowel? (%sb-cut word 2)))
				(%sb-delete! state 1)))))

(define (%sb-step1b! state)
	; Verb endings; eed/eedly require R1, others require a vowel in the stem.
	(let* ((word (%sb-word state))
		   (suffix (%sb-suffix word '("eedly" "ingly" "edly" "eed" "ing" "ed"))))
		(when suffix
			(let ((count (string-length suffix)))
				(if (member suffix '("eed" "eedly"))
					(when (string-suffix? suffix (%sb-r1 state))
						(%sb-replace! state count "ee" ""))
					(when (%sb-has-vowel? (%sb-cut word count))
						(%sb-delete! state count)
						(cond
							((%sb-suffix (%sb-word state) '("at" "bl" "iz"))
								(vector-set! state 0 (string-append (%sb-word state) "e"))
								(vector-set! state 1 (string-append (%sb-r1 state) "e"))
								(when (or (> (string-length (%sb-word state)) 5)
										  (>= (string-length (%sb-r1 state)) 3))
									(vector-set! state 2 (string-append (%sb-r2 state) "e"))))
							((%sb-suffix (%sb-word state) %sb-doubles)
								(%sb-delete! state 1))
							((and (string=? (%sb-r1 state) "")
								  (%sb-short-syllable? (%sb-word state)))
								(vector-set! state 0 (string-append (%sb-word state) "e"))
								; Mirror NLTK's region updates, without recomputing R1/R2.
								(do ((i 1 (+ i 1))) ((= i 3))
									(when (> (string-length (vector-ref state i)) 0)
										(vector-set! state i
											(string-append (vector-ref state i) "e"))))))))))))

(define (%sb-step1c! state)
	; Terminal y becomes i only after a nonvowel, with at least three letters.
	(let* ((word (%sb-word state)) (n (string-length word)))
		(when (and (> n 2) (memv (string-ref word (- n 1)) '(#\y #\Y))
				   (not (%sb-vowel? (string-ref word (- n 2)))))
			(%sb-replace! state 1 "i" ""))))

; Each rule is (matched-suffix letters-to-cut replacement R2-fallback).
; Cutting only the changed tail, rather than the whole suffix, matters for
; regions whose start falls inside a suffix. Order is longest-first.
(define %sb-step2-rules
	'(("ization" 7 "ize" "") ("ational" 7 "ate" "e")
	  ("fulness" 4 "" "") ("ousness" 7 "ous" "") ("iveness" 7 "ive" "e")
	  ("tional" 2 "" "") ("biliti" 6 "ble" "") ("lessli" 2 "" "")
	  ("entli" 2 "" "") ("ation" 5 "ate" "e") ("alism" 5 "al" "")
	  ("aliti" 5 "al" "") ("ousli" 5 "ous" "") ("iviti" 5 "ive" "e")
	  ("fulli" 2 "" "") ("enci" 1 "e" "") ("anci" 1 "e" "")
	  ("abli" 1 "e" "") ("izer" 4 "ize" "") ("ator" 4 "ate" "e")
	  ("alli" 4 "al" "") ("bli" 3 "ble" "") ("ogi" 1 "" "") ("li" 2 "" "")))

(define (%sb-apply-rule! state rule)
	(if (string=? (caddr rule) "")
		(%sb-delete! state (cadr rule))
		(%sb-replace! state (cadr rule) (caddr rule) (cadddr rule))))

(define (%sb-step2! state)
	; Derivational suffixes in R1, with extra preceding-letter checks for ogi/li.
	(let* ((word (%sb-word state))
		   (rule (find (lambda (r) (string-suffix? (car r) word)) %sb-step2-rules)))
		(when rule
			(let* ((suffix (car rule)) (before (- (string-length word) (string-length suffix))))
				(when (and (string-suffix? suffix (%sb-r1 state))
						   (cond
								((string=? suffix "ogi")
									(and (> before 0) (char=? (string-ref word (- before 1)) #\l)))
								((string=? suffix "li")
									(and (> before 0) (memv (string-ref word (- before 1)) %sb-li-letters)))
								(else #t)))
					(%sb-apply-rule! state rule))))))

(define %sb-step3-rules
	'(("ational" 7 "ate" "") ("tional" 2 "" "") ("alize" 3 "" "")
	  ("icate" 5 "ic" "") ("iciti" 5 "ic" "") ("ative" 5 "" "")
	  ("ical" 4 "ic" "") ("ness" 4 "" "") ("ful" 3 "" "")))

(define (%sb-step3! state)
	; Further derivations in R1; ative is removed only in R2.
	(let ((rule (find (lambda (r) (string-suffix? (car r) (%sb-word state))) %sb-step3-rules)))
		(when (and rule (string-suffix? (car rule) (%sb-r1 state))
				   (or (not (string=? (car rule) "ative"))
					   (string-suffix? "ative" (%sb-r2 state))))
			(%sb-apply-rule! state rule))))

(define (%sb-step4! state)
	; Remove remaining derivations in R2; ion must follow s or t.
	(let* ((word (%sb-word state))
		   (suffix (%sb-suffix word
						'("ement" "ance" "ence" "able" "ible" "ment" "ant" "ent"
						  "ism" "ate" "iti" "ous" "ive" "ize" "ion" "al" "er" "ic"))))
		(when (and suffix (string-suffix? suffix (%sb-r2 state))
				   (or (not (string=? suffix "ion"))
					   (let ((before (- (string-length word) 3)))
							(and (> before 0) (memv (string-ref word (- before 1)) '(#\s #\t))))))
			(%sb-delete! state (string-length suffix)))))

(define (%sb-step5! state)
	; Final e / doubled l cleanup. Do not run both alternatives.
	(let* ((word (%sb-word state)) (n (string-length word)))
		(cond
			((and (string-suffix? "l" (%sb-r2 state)) (>= n 2)
				  (char=? (string-ref word (- n 2)) #\l))
				(%sb-delete! state 1))
			((string-suffix? "e" (%sb-r2 state)) (%sb-delete! state 1))
			((and (string-suffix? "e" (%sb-r1 state)) (>= n 4)
				  (or (%sb-vowel? (string-ref word (- n 2)))
					  (memv (string-ref word (- n 2)) '(#\w #\x #\Y))
					  (not (%sb-vowel? (string-ref word (- n 3))))
					  (%sb-vowel? (string-ref word (- n 4)))))
				(%sb-delete! state 1)))))

(define (snowball-english-stem word)
	"(snowball-english-stem word) -- NLTK 3.9.2 English/Porter2 stem of one string."
	(unless (string? word) (error "snowball-english-stem: expected a string"))
	(let* ((lower (string-downcase word))
		   (exception (hash-table-ref/default %sb-exceptions lower #f)))
		(cond
			((<= (string-length lower) 2) lower)
			(exception exception)
			(else
				(let ((state (%sb-state (%sb-prelude lower))))
					(%sb-step0! state)
					(%sb-step1a! state)
					(%sb-step1b! state)
					(%sb-step1c! state)
					(%sb-step2! state)
					(%sb-step3! state)
					(%sb-step4! state)
					(%sb-step5! state)
					; Undo only internal Y markers; input was lowercased first.
					(list->string
						(map (lambda (c) (if (char=? c #\Y) #\y c))
							 (string->list (%sb-word state)))))))))

(define (snowball-english-stem-list words)
	"(snowball-english-stem-list words) -- a new list of stems, preserving order."
	(unless (list? words) (error "snowball-english-stem-list: expected a list"))
	(map snowball-english-stem words))
