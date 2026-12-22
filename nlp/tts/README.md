# TTS source

The TTS implementation, fixtures and licensing data live here.
Project documentation has moved to root-level
[docs/tts](../../docs/tts/README.md).

See [implementation and evidence](../../docs/tts/STATUS.md),
[public API](../../docs/tts/API.md) and
[GitHub issue navigation](../../docs/tts/TODO.md).

Stable public imports remain `/home/nlp/tts/init.lisp` and
`/home/nlp/tts/api.lisp`. Other source files are grouped by role:

| Folder | Contents |
| --- | --- |
| `core/` | Shared data helpers, phonemes, voices and acoustic descriptors |
| `render/` | Pure probes, single-phone and continuous sequence synthesis |
| `pronunciation/` | Normalization, dictionary data, spelling rules and pronunciation |
| `prosody/` | Explicit rhythm and intonation planning |
| `examples/` | Quiet guarded demos, explicit auditions and application |

Tests, evaluation corpus, fixtures and host test runners live in
[tests/tts](../../tests/tts/README.md). Runtime licensing and source pins remain here.
