(require "audition.lisp")
;;; Quiet load; explicit run-file auditions one Phase2 phone, never a word.
(when (main-module?) (write (tts-audition-phone 'AA)) (newline))
