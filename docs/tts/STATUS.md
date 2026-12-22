# TTS implementation and evidence

Reviewed2026-12-21. This document describes implemented work and its evidence;
[GitHub issues tagged `tts`](https://github.com/treytomes/wdos-nlp/labels/tts)
own the remaining work. It replaces the completed checklist formerly in `nlp/tts/TODO.md`.
Implementation and acceptance do not imply that all local changes are committed
or publicly uploaded. The local checkout remains named `lisp-wdos`.

## Implemented system

Original offline English cog-lisp source/filter synthesis:

```text
text → normalization → pronunciation → timed phones → acoustic rendering → PCM
```

Pronunciation inspection, pure rendering and explicit playback are separate.
Imports are quiet. There is no trained speech model, remote TTS, automatic
dictionary download, implicit audio activation or personal-init installation.

| Original phase | Implemented work | Detailed documentation |
| --- | --- | --- |
| 0 | Larger finite wdos core/audio-synth clips, media accounting and lifecycle checks | Runtime prerequisite below; wdos audio-longform card |
| 1 |39 ARPABET bases plus SIL, strict stress parser, copied acoustic/voice descriptors, original excitation/filter experiments | [ACOUSTICS.md](ACOUSTICS.md) |
| 2 | Vowels/consonants, oral/noise/nasal/notch models, closure/bursts, ramps and explicit PCM | [RENDERER.md](RENDERER.md) |
| 3 | Timed plans, continuous oscillator/filter/PRNG state, transitions/diphthongs, resumable pure chunks | [SEQUENCES.md](SEQUENCES.md) |
| 4 | Normalization, CMUdict/rule precedence, variants/overrides/context, syllable heuristics and pronunciation trace | [PRONUNCIATION.md](PRONUNCIATION.md) |
| 5 | Explicit stress/rhythm, weak-form reduction, smooth punctuation contours, final lengthening, copied voice controls | [PROSODY.md](PROSODY.md) |
| 6 | Prepared diagnostics/immutable PCM reuse, explicit playback and quiet guarded workbench | [API.md](API.md) |
| 7, completed portion |12 evaluation items, transcription protocol, compiled measurements and scoped consonant-noise experiment | [EVALUATION.md](EVALUATION.md), [NOISE-EXPERIMENT.md](NOISE-EXPERIMENT.md) |

### Runtime prerequisite and bounds

The original Phase0 work belongs to sibling `wdos`, not a private TTS bypass.
Core/audio-synth allow1..1179647 samples, derived from existing16MiB Host media
accounting, with no independent five-second duration cap. At8000/16000/48000Hz
this is approximately147.46/73.73/24.58 seconds. Existing occupancy and VM budgets
can still refuse work; refusals never mean silent truncation.

`.sfx` format1 keeps its five-second recipe contract. TTS renders one complete
finite clip; its pure chunks preserve synthesis state but are not independently
scheduled gapless playback. Native audio streaming is separate wdos work and is
not automatically integrated into this TTS API.

Original Phase0 validation included maximum uploads, six-second signals,
resource limits, partial staging, Abort/Continue, halt/reboot, accepted/refused
restore, late completions and native visibility/sleep policies with mocks.
The guarded15-second musical example owns one voice and restoring input scope.
Historical final reports recorded audio92/audio-synth75/SFX22/Bfxr8/PWA31 checks,
compiler/glossary/site checks and a scoped user practical longform card.
These are historical results, not new runs during this documentation migration.
Exact platform/device versions and numerical latency were not supplied.

### Acoustic and sequence contracts

Default voice:16000Hz,120Hz, amplitude0.35, saw excitation, independent formant
scale and ramp. Descriptors validate identity, frequencies/bandwidths/weights,
voicing/noise, timing and copied data. The original probe's16384-sample budget is
separate from the full renderer's media-derived limit.

Sequence plans accept1..256 events, floor each duration to its sample count and
validate the entire plan before output. One oscillator, deterministic Park–Miller
noise stream and persistent tract/noise/nasal filters span phones and chunks.
Dynamic resonators use contractive complex rotations, with an absolute32-sample
control grid. SIL output is exact zero while source/filter state continues.
Irregular chunk boundaries do not reset acoustic state; cursors contain data,
not device authority. No hidden peak normalization or widened VM budgets.

The accepted #1 experiment removes sustained stop-specific noise while retaining
bursts; voiced Z/DH/V/ZH use effective noise coefficients0.01/0.45.
Internal frames interpolate those coefficients without changing public schemas,
timing, dictionary choices, voicing or master gain. Details and baseline hashes
are retained in [NOISE-EXPERIMENT.md](NOISE-EXPERIMENT.md).

### English frontend, provenance and API

Normalization supports declared punctuation/case/whitespace, limited Unicode
punctuation, common cardinals/decimals/leading zeros, abbreviations and initialisms.
Pronunciation precedence is caller override → dictionary → original spelling rules.
Alternatives, explicit zero-based variants and narrow previous-word read/record
heuristics remain inspectable; unresolved choices produce warnings. Syllables are
heuristic, not supplied by CMUdict.

CMUdict revision `74790861f652b15e4ac49015a90074ad62a27690` is pinned with source
hashes/notices. The core has215 words. Explicit full-pack preparation verifies
3,618,488 source bytes and produces256 bounded shards for124101 supported words;
2093 unsupported source rows are excluded. Missing/bad shards refuse; data is inert,
not read/evaluated as Lisp. The selected disjoint24-word fallback fixture matches
21 alternatives exactly; this is regression coverage, not general accuracy.

Acoustic seeds/math and evaluation sentences are original. Klatt/Praat/eSpeak
references informed research; no historical engine/eSpeak implementation or
acoustic tables were copied. Licensing/pins live in `sources.json` and
`CMUDICT-LICENSE.txt`, not in an automatically fetched runtime dependency.

Prosody is opt-in; neutral APIs are unchanged. The planner preserves original
pronunciations/overrides/variant choices separately from realized weak phones.
Timing and contours are deterministic, not wall-clock-driven.

`tts-prepare` returns diagnostics and immutable PCM without audio acquisition.
`tts-play-prepared`/`tts-speak` own one local tracked voice, readiness refusal and
duration+3s deadline. They do not stop unrelated voices or queue refused requests.
Pure data/clips can survive images; live/stale tracked ownership cannot.
`application.lisp` loads quietly and runs only through explicit guarded entry.

## Automated evidence

These are recorded runs from the implementation work, not repeated for docs-only
migration. Commands run from the `lisp-wdos` root; `WDOS_ROOT` can select the runtime.
Runner paths below reflect their subsequent relocation to `tests/tts`.

| Check | Recorded result / limitation |
| --- | --- |
| `node tests/tts/run-tts-tests.mjs` |332/720/491/144 phase1/2/3/4 checks per actual VM, cross-VM math/PCM, images, CLI, long sequences and recording lifecycle passed |
| `node tests/tts/run-tts-prosody-tests.mjs` | Both VMs, exact timing/controls, reduction, PCM tolerance, images and owned recording auditions passed |
| `node tests/tts/run-tts-api-tests.mjs` | Earlier both-VM runs passed; current reference initial test datum hits its time budget on baseline and candidate. Separately run compiled API lifecycle checks pass; tracked in [#5](https://github.com/treytomes/wdos-nlp/issues/5) |
| `node tests/tts/run-tts-noise-tests.mjs` | Original stop-tail assertion failed before edits; candidate both-VM envelope/coefficient/control/trace/chunk tests and cross-VM PCM≤1 passed |
| `node tests/tts/run-tts-evaluation.mjs` |108 rows passed before #1; elapsed preparation RTF1.53..2.14, complete10.41..10.766875s clips; not CPU profiling or actual heap/RSS |

Full dictionary/shard checks and byte-identical pinned core regeneration were
also recorded. Pure tests use fresh VFS homes and do not acquire physical audio.
Reference execution budgets are unchanged; large cold/interactive use targets
compiled wdos. Lisp line coverage and physical latency were not measured.
Temporary benchmark artifacts are not durable committed evidence; methods,
summaries, baseline identifiers and limitations are retained in the documentation.

## Human evidence and its limits

- Phases0/2/3 have user-approved supplied practical cards, not all-phone/platform
  certification.
- On2026-12-20 the user passed familiar Phase4 sentences/normalization/read-context,
  lead variants/cog overrides; Phase5 intonation/reduction/rate comparisons; and
  Phase6 silent loading/preparation, reused playback/gain and guarded execution.
- Subsequent first-hearing s1..s3 yielded only fragments. Informed s1 remained
  partly unintelligible, with static masking cup/is/the. Preserve those failures;
  familiar-example acceptance did not establish unfamiliar recognition.
- The environment was identified as a VS Code wdos browser-preview tab. Exact
  OS/engine/output/gain were not supplied.
- On2026-12-21 the user reported the #1 candidate sounded better and clearer:
  “They sound clearer. We can run with this for now.” This accepts the scoped
  informed cup/is/the/s1 comparison as the working acoustic baseline.

No agent listened to speakers or changed personal audio settings. Optional
physical interruption/hide-return, full-dictionary listening, long TTS/music
comparison and other platforms remain unverified. Revealed targets cannot serve
as new blind tests. Detailed cards remain reusable procedures, not open checklists.

## Current limitations and remaining work

### Source/test organization verification

The subsequent [#9 layout refactor](https://github.com/treytomes/wdos-nlp/issues/9)
groups source in `core/`, `render/`, `pronunciation/`, `prosody/` and `examples/`
under `nlp/tts`. Root `init.lisp` and `api.lisp` remain stable. Tests, evaluation
data, fixtures and host runners now live in root `tests/tts`.

After relocation, Phase1–4 passed332/720/491/144 checks per actual VM, together
with cross-VM math/PCM, images, long/dense synthesis, recording lifecycles and
exact compiled CLI demos. Focused prosody and noise checks passed in both VMs;
explicitly compiled-only API preparation/playback/debugger/restore checks passed.
All relative imports and five pinned artifact hashes passed. Twenty-five tracked
Lisp moves are import-only against HEAD; the previously accepted render/sequence
noise changes are retained.

The combined runner once returned an incomplete transcript at the compiled
prosody refusal check; the unchanged focused runner subsequently passed.
This is not a clean combined-suite result. The ordinary reference API runner
still reproduces #5's time-budget failure; no runtime budget was widened.
The benchmark was relocated, not rerun, and no new physical evidence is claimed.
`tests/tts/cli.mjs` stages only source/tests for the actual CLI because its default
entry-directory mount cannot resolve imports across the new category folders.

English acoustic/pronunciation/prosody rules are declared heuristics. Unknown
spellings, heteronyms, accent diversity, full allophone coverage and naturalness
are not universally solved. First-hearing intelligibility is still weak/unscored.
Finite clips are not continuously unbounded synthesis or guaranteed real-time
playback. Timing/payload benchmarks do not establish heap/RSS, CPU bottlenecks,
latency or cross-platform performance.

Remaining work is maintained only in the linked GitHub issues: see
[TODO.md](TODO.md) for navigation. New behavior-changing tuning needs an accepted
spec; issue creation during migration is not implementation authorization.
