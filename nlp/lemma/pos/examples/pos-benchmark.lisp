;;; pos-benchmark.lisp -- warm-model inference timing, not an accuracy benchmark.
;;; (run-file "nlp/lemma/pos/examples/pos-benchmark.lisp")

(require "../english-pos.lisp")
(define *pos-bench-tokens* '("The" "quick" "brown" "fox" "jumps" "over" "the" "lazy" "dog" "."))
; Load the model outside the timed interval, and exercise full inference.
(define *pos-bench-expected* (english-pos-tags *pos-bench-tokens* #f))
(let ((start (get-internal-real-time)))
	(do ((i 0 (+ i 1))) ((= i 100))
		(unless (equal? (english-pos-tags *pos-bench-tokens* #f) *pos-bench-expected*)
			(error "POS benchmark: predictions changed across sentence resets")))
	(let ((elapsed (- (get-internal-real-time) start)))
		(format #t "Tagged ~D tokens with a warm model, dictionary disabled: ~D ms.~%"
			(* 100 (length *pos-bench-tokens*)) elapsed)))
