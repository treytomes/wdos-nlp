# TTS-only publication

The owner approved publishing a clean TTS-only history to
`treytomes/wdos-nlp`, including the shared `prng-seed`/`prng-next` changes.
The private working repository's history is not suitable for direct publication:
it contains personal initialization and session data.

The publication allowlist is `nlp/tts/`, `docs/tts/`, `tests/tts/`,
`dev/nlp/prepare-tts-dictionary.mjs`, and a publication-specific root README.
No root initialization, session image, personal settings, unrelated NLP/game/UI
files, optional generated dictionary pack or private Git objects are included.

Noise baseline fixtures are byte-identical exports of the original renderer and
sequence blobs, with the original SHA-256 values checked by the runner. This keeps
the experiment reproducible without exposing the private history. The `.txt`
suffixes exclude them from the live Lisp source inventory.

The shared PRNG is explicitly required through wdos's `random` library.
Its seed mapping and Park–Miller sequence are unchanged; runtime compatibility
requires a wdos checkout with those APIs. Validation results and any deviations
are recorded in the publication issue comments, not inferred from a successful push.

Publication verification: `TTS_COMPILED_ONLY=1 node tests/tts/run.mjs` completed
successfully after the PRNG refactor and baseline export. Phase1–4 passed
332/720/491/144 checks per actual VM; core/CLI/images/recording, both-VM prosody
and noise, and compiled API/lifecycle checks passed. Reference API checks were
explicitly not run in this command and remain tracked in #5. No new benchmark
or physical playback evidence is claimed. The clean export's 70 allowlisted files
match local source bytes (apart from its publication README); 51 local Markdown
links, layout checks and whitespace checks passed.
