;;; Compatibility entry for the former default policy location.
;;; The complete base profile now lives in ../profiles/original.lisp.
;;; Use load here (not cached require) so old direct-load staging exercises still
;;; refresh source tables. This neither installs policy nor resets live sessions.
(load "../profiles/original.lisp")
