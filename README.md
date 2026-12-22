# wdos-nlp: TTS

Original offline rule-based English speech synthesis for
[wdos](https://github.com/treytomes/wdos). This first publication contains only
the TTS project, not personal configuration, saved sessions or unrelated NLP work.

- [Usage and APIs](docs/tts/README.md)
- [Implementation, evidence and limitations](docs/tts/STATUS.md)
- [Source organization](nlp/tts/README.md)
- [Tests and runtime requirements](tests/tts/README.md)
- [Remaining work](docs/tts/TODO.md)
- [TTS issues](https://github.com/treytomes/wdos-nlp/labels/tts)

Imports are quiet. Pronunciation inspection and synthesis are device-independent;
playback is explicit. No automatic dictionary downloads or audio activation.
Run host checks with Node24+ and a compatible sibling wdos checkout, or set
`WDOS_ROOT`. The runtime must provide `(require 'random)` with
`prng-seed`/`prng-next`, plus the documented audio libraries.

```sh
node tests/tts/layout-checks.mjs
TTS_COMPILED_ONLY=1 node tests/tts/run.mjs
```

The compiled-only setting explicitly omits the known reference API failure tracked
in #5. Existing combined-run and physical qualification limitations are documented,
not silently certified. Original CMUdict notices/pins and immutable noise baseline
fixtures are retained. This clean snapshot history intentionally excludes the
private working repository's Git history.
