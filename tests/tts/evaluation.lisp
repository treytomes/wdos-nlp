(require "../../nlp/tts/api.lisp")
;;; Original evaluation-only material: not added to the dictionary or spelling
;;; rules. Keep this file out of view during first-hearing transcription.
(define %tts-evaluation-items
  '((w1 . "cheese") (w2 . "wanted") (w3 . "robotic")
    (p1 . "sip ship") (p2 . "bat pat") (p3 . "thin fin")
    (s1 . "The blue cup is near the window.")
    (s2 . "Seven small birds landed on the fence.")
    (s3 . "Please bring a map before we leave.")
    (s4 . "Did you put the keys beside the lamp?")
    (s5 . "A quiet robot carried three yellow boxes.")
    (long . "The morning train arrived beside the river. Seven small birds landed on the fence. Please bring a map before we leave.")))
(define (tts-evaluation-prepare id . options)
  "Prepare one evaluation item without playback. IDs w1..w3/p1..p3/s1..s5/long.
Evaluation-only sentences were not used for acoustic tuning; this is a small
authored corpus, not a random or population-representative accuracy sample."
  (when (> (length options) 1) (error "tts-evaluation-prepare: too many options"))
  (let ((item (assq id %tts-evaluation-items)))
    (unless item (error "tts-evaluation-prepare: unknown id"))
    (tts-prepare (cdr item) (if (null? options) '() (car options)))))
(define (tts-evaluation-play id . options)
  "Explicit one-buffer evaluation playback; no printed sentence or activation."
  (when (> (length options) 1) (error "tts-evaluation-play: too many options"))
  (tts-play-prepared (tts-evaluation-prepare id (if (null? options) '() (car options)))))
