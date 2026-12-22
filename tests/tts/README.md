# TTS tests

Run from the repository root with Node24+ and the sibling wdos runtime
(`WDOS_ROOT` can override its location):

```sh
node tests/tts/layout-checks.mjs
node tests/tts/run.mjs
```

`run.mjs` runs layout, core, prosody, noise and API checks sequentially and fails
on the first failure. The ordinary API reference datum has a known time-budget
failure tracked in [#5](https://github.com/treytomes/wdos-nlp/issues/5).
An explicitly scoped compiled-only API run is available:

```sh
TTS_COMPILED_ONLY=1 node tests/tts/run-tts-api-tests.mjs
node tests/tts/run-tts-evaluation.mjs
```

The benchmark is separate from the main regression command. Tests use isolated
VFS homes and recording backends, never personal storage or physical audio.
For individual device-free Lisp entries, use:

```sh
node tests/tts/cli.mjs nlp/tts/examples/demo.lisp
node tests/tts/cli.mjs tests/tts/tests.lisp
```

The actual wdos CLI normally mounts only the entry's directory. `cli.mjs` stages
source/tests into a fresh `/tmp/opencode` tree with a root wrapper, so cross-folder
imports resolve without mounting personal files. It runs the real compiled CLI
and removes only its own temporary tree.
`files.mjs` recursively seeds the real source/test layout; layout checks validate
relative Lisp imports and all pinned fixture/data bytes. The noise runner preserves
hash-verified exports of its original Git-object baseline and adapts only its
imports to the new layout. This works without the private repository's history.

Lisp tests and evaluation data live here; independent pinned fixtures are in
`fixtures/`. Production source is in `nlp/tts`; explicit listening examples are
in `nlp/tts/examples`. See [project documentation](../../docs/tts/README.md).
