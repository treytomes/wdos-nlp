# Immutable noise baseline

These text fixtures are byte-identical exports of original TTS `render.lisp` and
`sequence.lisp` from historical commit
`d155db3fe3cb8935f56db254898996c7e2697533`. They are original project code,
not upstream speech-engine implementations.

The noise runner verifies their SHA-256 hashes before use and adapts only the
renderer imports to the current source layout. `.txt` suffixes keep them outside
the recursive live Lisp inventory. The public TTS-only history does not need
the private repository's original Git objects.
