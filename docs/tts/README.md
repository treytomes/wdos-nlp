# Rule-based text-to-speech

An original, offline speech synthesizer for wdos, written in cog-lisp. The initial
language is English. Pronunciation rules, phoneme descriptions and prosody are
inspectable data rather than a trained model or an external TTS service.

**Implemented:** finite phoneme/sequence/text synthesis, explicit prosody and
prepared playback. Supplied Phase0–6 listening groups and the scoped consonant
noise improvement have user acceptance; unfamiliar-sentence intelligibility and
broader qualification remain unresolved.

See [STATUS.md](STATUS.md) for completed work, evidence and limitations.
Remaining work lives in [GitHub issues tagged `tts`](https://github.com/treytomes/wdos-nlp/labels/tts);
[TODO.md](TODO.md) is an issue-navigation/migration map, not a duplicate checklist.
The local folder remains `lisp-wdos`; the public repo is `wdos-nlp`.
Documentation lives in root `docs/tts`; [source and fixtures](../../nlp/tts)
remain in `nlp/tts`. Commands below run from the repository root or its mounted
wdos `/home`, not from this documentation directory.

Source categories are `core/`, `render/`, `pronunciation/`, `prosody/` and
`examples/`. Root `init.lisp` and `api.lisp` remain public entry points.
Tests, fixtures, evaluation data and host runners live in root
[tests/tts](../../tests/tts/README.md); `node tests/tts/run.mjs` is the sequential
regression command. Individual file names below refer to these category folders,
not the former flat layout.

## Phase 6 public entry layer

```lisp
(load "/home/nlp/tts/api.lisp")
(define prepared (tts-prepare "Hello world.")) ; diagnostics + immutable PCM, no audio
(tts-play-prepared prepared)                  ; explicit one-buffer playback
(tts-speak "Hello world?" '((prosody . ())))   ; explicit prosody opt-in
```

See [API.md](API.md) for options, ownership, reuse, images and lifecycle evidence.
Use a sound-ready compiled session and lower volume. `application.lisp` supplies
a quiet-loading guarded workbench; `node tests/tts/run-tts-api-tests.mjs` checks
both VMs and isolated compiled debugger/lifecycle cases. The current reference
API time-budget failure is tracked in [#5](https://github.com/treytomes/wdos-nlp/issues/5);
compiled API checks and scoped supplied physical examples passed.

## Phase 5 prosody

The explicit prosody planner now has stress/rhythm duration heuristics, weak-form
reduction, smooth statement/question contours, final lengthening and copied voice
controls. Neutral speech APIs are unchanged. Code and headless qualification are
complete. Supplied physical comparisons passed; [PHASE5-ACCEPTANCE.md](PHASE5-ACCEPTANCE.md)
retains the reusable card and scope. See [PROSODY.md](PROSODY.md).

```sh
node tests/tts/run-tts-prosody-tests.mjs
```

## Try Phase 4: text pronunciation

With lisp-wdos mounted as `/home`, in a current compiled wdos session:

```lisp
(load "/home/nlp/tts/init.lisp")
(tts-pronounce "Hello, world!")       ; inert trace and timed phones
(tts-pronounce-word "read")           ; alternatives and selected index
(tts-pronounce-word "read" '((variants . (("read" . 1)))))
(run-file "/home/nlp/tts/examples/text-demo.lisp")
(run-file "/home/tests/tts/pronounce-tests.lisp")
```

For explicit listening, lower volume and ensure `audio-state` is `ready`:

```lisp
(load "/home/nlp/tts/examples/text-audition.lisp") ; quiet
(tts-say "Hello, world!")
(tts-say "I can read.")
(tts-say "I have read.")
(tts-say "Dr. Smith has 12 cats.")
```

Run one at a time. The small **215-word CMUdict core** is bundled; unknown words use
visible original fallback rules and unknown all-caps abbreviations can spell letters.
No downloads, global dictionary install, activation or personal-init changes occur.
Overrides and explicit alternative selection take precedence over limited context
heuristics. See [PRONUNCIATION.md](PRONUNCIATION.md) and
[PHASE4-ACCEPTANCE.md](PHASE4-ACCEPTANCE.md).

Host terminal, from the lisp-wdos repository:

```sh
node tests/tts/run-tts-tests.mjs
node tests/tts/cli.mjs tests/tts/pronounce-tests.lisp
node tests/tts/cli.mjs nlp/tts/examples/text-demo.lisp
```

For an **optional full supported dictionary**, create a new output directory:

```sh
node dev/nlp/prepare-tts-dictionary.mjs --fetch --full nlp/tts/cmudict-full
node tests/tts/run-tts-tests.mjs --dictionary nlp/tts/cmudict-full
```

This explicit preparation verifies pinned source bytes and creates256 bounded
shards for124101 supported ASCII words, with notices/manifest. Existing output
refuses; no overwrite or pruning. Runtime lookup reads only a needed shard:

```lisp
(define dictionary (tts-disk-dictionary "/home/nlp/tts/cmudict-full"))
(tts-pronounce-word "quasar" (list (cons 'dictionary dictionary)))
```

The full pack is not loaded into memory or fetched automatically. Missing or
malformed files refuse, not silently fall back. Word/variant data is never evaled.

## Try Phase 3

With lisp-wdos mounted as `/home`, in a sound-ready compiled wdos prompt:

```lisp
(load "/home/nlp/tts/init.lisp")
(load "/home/nlp/tts/examples/sequence-audition.lisp")
(tts-audition-example 'hello)
(tts-audition-example 'cat)
(tts-audition-example 'sip)
(tts-audition-example 'ship)
(tts-audition-example 'hello-world)
(tts-audition-example 'diphthongs)
```

Lower volume and run one call at a time. These are **explicitly authored phoneme
plans**, not words converted by spelling rules or a dictionary. Each renders and
plays one complete buffer with local ownership; no queued retry or activation.
See [SEQUENCES.md](SEQUENCES.md) and [PHASE3-ACCEPTANCE.md](PHASE3-ACCEPTANCE.md).

Pure construction/rendering and resumable data:

```lisp
(tts-sequence '((HH 0.07) ("AH0" 0.11) (L 0.08) ("OW1" 0.22)))
(tts-sequence-clip '((AA 0.1 110) (IY 0.1 140)) 42)
(define cursor (tts-sequence-state '((AA 0.1) (IY 0.1)) 42))
(define part (tts-sequence-chunk cursor 1024))
```

The cursor is pure image-compatible data. Chunk synthesis preserves phase/filters
and matches whole rendering, **not** a native streaming or gapless-playback API.
No wdos rebuild, model download, personal init or settings edit is needed.

From the lisp-wdos repository in a host terminal:

```sh
node tests/tts/run-tts-tests.mjs
node tests/tts/cli.mjs tests/tts/sequence-tests.lisp
node tests/tts/cli.mjs nlp/tts/examples/sequence-examples.lisp
```

## Try Phase 2

With the repository mounted as `/home`, in the compiled wdos prompt:

```lisp
(load "/home/nlp/tts/init.lisp")      ; refresh the entry even if Phase1 is cached
(tts-render-clip 'AA 0.2 42)         ; pure PCM, no playback
(run-file "/home/nlp/tts/examples/demo-render.lisp")
(run-file "/home/tests/tts/render-tests.lisp") ; 720 checks; does not halt
```

For explicit listening, lower volume, check sound readiness and run one at a time:

```lisp
(load "/home/nlp/tts/examples/audition.lisp")
(tts-audition-phone 'AA)
(tts-audition-phone 'SH)
(tts-audition-pair 'IY 'IH)
(tts-audition-pair 'S 'SH)
(tts-audition-pair 'P 'B)
(tts-audition-pair 'M 'N)
```

Pairs contrast isolated phones, **not spoken words or gapless sequencing**.
Each phone lasts0.3s at gain0.15. The second starts only after observed completion
of the first; failure/cancellation does not queue it. Use the
[Phase2 listening card](PHASE2-ACCEPTANCE.md) to record actual distinctions.

Host terminal, from the lisp-wdos repository:

```sh
node tests/tts/run-tts-tests.mjs
node tests/tts/cli.mjs tests/tts/render-tests.lisp
node tests/tts/cli.mjs nlp/tts/examples/demo-render.lisp
```

## Try Phase 1

With the **lisp-wdos repository mounted as `/home`**, at the wdos Lisp prompt:

```lisp
(load "/home/nlp/tts/init.lisp")       ; quiet, no playback
(tts-phone "AH0")                    ; #(AH 0)
(tts-phoneme 'AA)                    ; copied original tuning seeds
(tts-voice '((pitch . 140)))          ; copied validated voice data
(run-file "/home/nlp/tts/examples/demo.lisp")  ; pure summaries, no device needed
(run-file "/home/tests/tts/tests.lisp") ; 332 checks, does not halt the VM
```

The library is optional and source-local; no `/lib/tts` install, personal init
change, download, model or system boot hook is added. `init.lisp` may also be
required explicitly for cached loading.

For **explicit listening**, first check readiness (Tauri enables sound normally;
in a browser click its genuine Enable sound button). Lower system volume:

```lisp
(load "/home/nlp/tts/examples/audition.lisp") ; quiet
(tts-audition 'AA)
(tts-audition 'IY)
(tts-audition 'UW)
```

Each is a quiet0.3-second stationary experiment at gain0.1, with local tracked
cleanup; it neither activates sound nor queues a failed request. These are not
words, and no intelligibility claim is made. `SIL` is available as a silence probe.
Use the compiled evaluator for interactive listening.

From the **lisp-wdos repository root**, in a host terminal:

```sh
node tests/tts/run-tts-tests.mjs
node tests/tts/cli.mjs nlp/tts/examples/demo.lisp
node tests/tts/cli.mjs tests/tts/tests.lisp
```

The host runner uses the adjacent wdos checkout (`WDOS_ROOT` can override it),
fresh VFS homes and both actual evaluators. It never opens physical audio or your
personal home. The headless CLI is compiled and device-free. `tests/tts/cli.mjs`
stages source and tests into an isolated temporary tree and calls the real wdos
CLI from its root; invoking the CLI directly on a nested file would mount only
that file's directory and prevent imports across the new category folders.

## Design direction

The pipeline is:

```text
text → normalization → pronunciation → timed phonemes → acoustic rendering → PCM
```

Use the bfxr-inspired `(require 'audio-synth)` library where its oscillators,
noise and envelopes are useful. Add a speech-specific vocal-tract layer with
independently controlled formant frequencies and bandwidths. The existing
`voice` waveform is a fixed harmonic mixture, not a vowel or phoneme synthesizer.

The frontend uses ARPABET notation and CMUdict pronunciations, with explicit overrides
before dictionary lookup and spelling rules for unknown words. CMUdict supplies
phonemes and lexical stress, not acoustic parameters or sentence prosody.
Klatt-style synthesis references inform the original acoustic layer; eSpeak NG
is a comparison reference whose code/data require a separate license review.

Neighboring phonemes render with smooth transitions and continuous state, not
as separately played sound effects. Pronunciation and acoustic rendering stay
separate so each can be tested and tuned independently.

## Runtime prerequisite

The Phase 0 implementation removes wdos's fixed five-second core clip/synthesis
ceiling and derives a 1179647-sample cap from the unchanged 16 MiB Host media
budget. This is larger finite audio: approximately 147.46 seconds at 8000 Hz,
73.73 at 16000 Hz and 24.58 at 48000 Hz. Existing occupancy can still refuse
playback, and large cold uploads require the compiled evaluator.

The user reported the supplied practical long-form tests pass; the reusable card is
`wdos/tools/browser/audio-longform-acceptance.md` and the shipped
`/usr/examples/audio-longform.lisp`. Streaming/gapless playback is a separate H6
milestone, not a prerequisite for the Phase1 finite phoneme prototype.
`.sfx` format1 recipes keep their existing five-second validation contract;
the core/audio-synth path is the long-form path. This folder itself does not
implement a private audio bypass.

## Working conventions

- Target the compiled wdos evaluator; check portable pure components in the
  reference evaluator within its existing execution budgets.
- Keep imports quiet and synthesis device-independent. Playback is explicit and
  must respect sound readiness; never activate sound or queue a refused request.
- Prefix public names with `tts-` and private helpers with `%tts-`.
- Keep voice/device ownership local to playback and clean up only owned resources.
- Do not modify personal initialization, settings or saved images to install TTS.
- Separate automated signal/runtime checks from human listening evidence.

## Files and APIs

| Repository path | Role |
| --- | --- |
| `nlp/tts/init.lisp`, `nlp/tts/api.lisp` | Quiet public library and prepared diagnostic/PCM/playback API |
| `nlp/tts/core/` | Shared utilities,39 ARPABET symbols plus SIL, stress parser, copied voices/acoustic descriptors |
| `nlp/tts/render/` | Small stationary probes, all-phone synthesis, contextual continuous sequences and resumable cursors |
| `nlp/tts/pronunciation/` | Core dictionary, bounded shards, normalization, spelling rules, context, syllables and trace |
| `nlp/tts/prosody/` | Explicit copied rhythm, reduction and intonation planning |
| `nlp/tts/examples/` | Quiet guarded summaries/workbench and explicit owned phone, sequence, text and prosody auditions |
| `tests/tts/*.lisp` | Phase1–6/noise assertions and evaluation-only corpus |
| `tests/tts/*.mjs` | Actual-VM regression runners, recursive source seeding, layout verification and benchmark |
| `tests/tts/fixtures/` | Independent pinned inventory, heldout words and shard fixture |
| `docs/tts/` | Design/API documentation, completed evidence, listening cards and issue navigation |
| `nlp/tts/sources.json`, `nlp/tts/CMUDICT-LICENSE.txt` | Runtime provenance and licensing notices |

State experiments return `#(samples next-state)`, with caller-owned copied data;
joining sample chunks is not an audio-streaming API. See [ACOUSTICS.md](ACOUSTICS.md)
for signatures, units, validation, stability mathematics and the16384-sample probe
budget. Unknown phonemes in the probe refuse rather than silently substituting.
The new single-phone renderer has the separate media-derived1179647-sample cap;
see [RENDERER.md](RENDERER.md) for its original approximations and remaining limits.
