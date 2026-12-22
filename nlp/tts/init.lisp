;;; Quiet optional library with a small bundled pronunciation core.
;;; No boot hook, external dictionary I/O/download or implicit playback.
(require "core/phonemes.lisp")
(require "core/voice.lisp")
(require "core/acoustics.lisp")
(require "render/probe.lisp")
(require "render/render.lisp")
(require "render/sequence.lisp")
(require "pronunciation/pronounce.lisp")
