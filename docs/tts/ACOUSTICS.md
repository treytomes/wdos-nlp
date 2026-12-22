# Phase 1 acoustic contract

This is a tested **data model and small acoustic experiment**, not a text-to-speech
engine or a claim of intelligible vowels. The reference and compiled wdos VMs run
the same Lisp. Imports are quiet; pure synthesis does not acquire audio.
Phase2's subsequent single-phone renderer is documented separately in
[RENDERER.md](RENDERER.md); the Phase1 probe contracts below remain unchanged.

## Inventory and notation

The inventory is the 39 CMUdict base ARPABET symbols, in its published order.
`fixtures/cmudict.phones` independently checks both symbols and categories.
`SIL` is an additional pause, not an ARPABET dictionary entry.

`tts-phone` takes one **uppercase ASCII string**, not a word or a Lisp expression:

```lisp
(tts-phone "AH0")  ; #(AH 0)
(tts-phone "IY1")  ; #(IY 1)
(tts-phone "AA2")  ; #(AA 2)
(tts-phone "SH")   ; #(SH #f)
(tts-phone "SIL")  ; #(SIL #f)
```

Vowel digits mean unstressed, primary and secondary stress. A bare vowel has
**unspecified** stress (`#f`), not implied primary stress. Consonant/pause stress,
unknown symbols, lower case, embedded whitespace and strings over three
characters refuse. Stress is lexical data; durations and sentence intonation are
separate later operations. Diphthongs are ordinary vowel symbols with distinct
start/end formant targets. `AH0` reduction and contextual allophones are not
implemented by this parser.

## Phoneme descriptor version 1

`tts-phoneme` returns fresh data; `tts-validate-phoneme` validates an entire supplied
descriptor and returns a deep copy. Exactly these dotted alist fields are required:

| Field | Meaning and validation |
| --- | --- |
| `version` | Exact1. |
| `symbol` | Known base ARPABET symbol or `SIL`. |
| `example` | Copied1..64-scalar illustrative word/label. |
| `kind` | Inventory category: vowel, stop, affricate, fricative, aspirate, liquid, nasal, semivowel; or silence for SIL. |
| `voicing`, `noise` | Finite source weights0..1, sum no greater than1 (1e-9 sum tolerance). |
| `duration` | Finite0.01..1 seconds, initial neutral timing seed. |
| `transition` | Finite0..duration/2 seconds. Intended linear interpolation of neighboring acoustic targets; no interpolation implemented yet. |
| `closure`, `burst` | Finite nonnegative seconds, sum<=duration; nonzero only for stops/affricates. |
| `formants`, `end-formants` | Three ordered `(frequency bandwidth gain)` triples, or empty for SIL. |

Frequencies are finite100..6000Hz, strictly increasing; bandwidths40..1000Hz;
gains0..1, sum<=1 with1e-9 tolerance. Each later renderer must additionally
validate scaled frequencies against the actual sample rate's Nyquist limit.
SIL has zero voicing/noise and no formants. The current defaults use
bandwidths80/100/160Hz and weights0.6/0.3/0.1.

**Every acoustic number is an original, rounded tuning seed.** These are not
measurements, a published voice, Klatt defaults, eSpeak tables or a phonetic
ground-truth dataset. CMUdict supplies names/categories, not these parameters.
Nasal zeros, aspiration shaping, frication spectra, stop releases, vowel
reduction, contextual allophones and durations still need a real renderer/tuning.

## Voice version 1

`tts-voice` accepts unique dotted overrides and produces fresh complete data:

| Field | Default | Allowed |
| --- | --- | --- |
| `version` | 1 | Exact1 |
| `rate` | 16000 | Exact8000..48000Hz |
| `pitch` | 120 | Finite50..400Hz |
| `amplitude` | 0.35 | Finite0..0.5 |
| `formant-scale` | 1 | Finite0.75..1.5 |
| `waveform` | saw | saw or white |
| `ramp` | 0.005 | Finite0..0.02seconds |

This is a neutral American-English-oriented *starting configuration*, not a
validated accent or speaker. Pitch and formant scaling are independent. Scaling
may refuse at a low sample rate; there is no implicit frequency clipping.
No global voice setting, host master-gain mutation or `.wdos.json` key is added.

## Excitation: reusable state experiment

The existing bfxr-inspired `audio-synth` saw and white generators are useful
excitation. Its `voice` wave is a fixed harmonic mix, **not** a vocal-tract model.
`audio-synth-samples` starts phase, PRNG and filters at zero/default state on each
call; restarting it per phoneme/chunk would break continuity.

Phase1 therefore also supplies an original pure stateful experiment:

```lisp
(define source-state (tts-source-state 42))
(define first (tts-source-samples 16000 800 120 'saw source-state))
(define second (tts-source-samples 16000 800 120 'saw (vector-ref first 1)))
```

Results are `#(samples next-state)`; input state is unchanged. State is
`#(phase PRNG-state)` with phase in[0,1) and exact PRNG state1..2147483646.
Seed0..2147483646 maps to `1+(seed modulo2147483646)`, so endpoints alias.
Advance exact Park–Miller once/sample:
`state=(state*48271) modulo2147483647`; white is
`2*(state-1)/2147483646-1`. Saw is `2*phase-1`, evaluated before
`phase=wrap(phase+pitch/rate)`. White advances phase too.

Tests compare fresh-state results with actual `audio-synth` and compare joined
chunks with one continuous invocation. No upstream engine is ported. Oscillator
anti-aliasing, a glottal pulse model and mixed phoneme excitation remain later work.

## Resonator experiment

For frequency `f`, bandwidth `B`, sample rate `fs`:

```text
theta = 2*pi*f/fs
r     = exp(-pi*B/fs)
a     = 2*r*cos(theta)
b     = -r*r
g     = (1-r)*sqrt(1+r*r-2*r*cos(2*theta))
y[n]  = g*x[n] + a*y[n-1] + b*y[n-2]
```

`pi=3.141592653589793`. `tts-resonator-coefficients` returns `#(g a b)`.
The transfer denominator is `(1-r*exp(i*theta)z^-1)(1-r*exp(-i*theta)z^-1)`;
strictly positive bandwidth gives poles of radius `r<1`. The feed coefficient
gives unity magnitude at the center frequency, not unity for every frequency.

`tts-resonator-filter` takes finite source samples in[-1,1] and an optional
finite `#(y1 y2)` state; default is zero. It returns `#(samples next-state)` without
mutating source/state or applying hidden normalization/clipping. Nonfinite
arithmetic refuses rather than returning invalid PCM. Filters can overshoot unity;
parallel weights and final explicit gain/clamp are the probe's responsibility.

This standard two-pole source-filter experiment is **not a Klatt-compatible
synthesizer**. The independently checked center-frequency response, coefficient
formula and chunk continuity do not certify a voice.

## Stationary probes and resource bounds

`tts-probe-samples` supports only **AA/IY/UW/SIL**. It validates seed, voice,
sample count and every scaled formant before sample allocation. It uses actual
`audio-synth` excitation and three parallel resonators, sums weighted outputs,
then applies amplitude and symmetric ramps and explicitly clamps[-1,1].
`tts-probe-clip` uses the existing `audio-floats->clip` signed16 conversion.
There is no implicit normalization, phoneme concatenation, stress application,
coarticulation or pronunciation.

Each Phase1 experiment is bounded to **1..16384 samples**. Duration must be finite
and positive; `floor(rate*duration)` determines count. Huge durations are rejected
before multiplying/allocating. This intentionally small proof-of-concept budget is
**not** a reinstated wdos five-second limit: long-form core/audio-synth still has
its separate media-derived1179647-sample cap. Expanding the full renderer's resource
contract belongs to later phases.

Pure states, descriptors, voices and clips are image-compatible data.
`tts-audition` is a separate explicit0.3-second low-gain playback helper with one
local tracked voice and a3-second observed deadline. It never activates sound or
replays refused/cancelled playback. Pure calls and quiet imports do not touch it.

## Evidence and sources

- `node tests/tts/run-tts-tests.mjs` runs the same Lisp suite in both actual VMs,
  verifies pinned fixture bytes, compares inventory categories and mathematical
  coefficients independently, checks cross-VM float/PCM tolerances, quiet imports,
  bounded refusals, pure image round trips and exact headless CLI output.
- Source/PRNG cases and joined chunks repeat exactly within each VM.
  Cross-VM acoustic floats allow1e-8 absolute error; PCM allows1 signed16 unit.
  Coefficients are checked against independent JavaScript mathematics at1e-9.
- Human listening and intelligibility are **not yet tested**. Phase0's
  long-form listening acceptance does not imply phoneme acceptance.

See [sources.json](../../nlp/tts/sources.json) and
[CMUDICT-LICENSE.txt](../../nlp/tts/CMUDICT-LICENSE.txt).
Only CMUdict's small phoneme/category inventory is retained at the pinned revision;
word pronunciations remain Phase4. Praat/KlattGrid was reviewed for source-filter
architecture. eSpeak NG was reviewed for its rules-plus-exceptions, stress and
contextual pronunciation design; its GPL-3.0-or-later code/rules/data were **not**
copied. Any later reuse requires separate license review. No historical speech
engine, recorded speech, trained model or remote TTS service is included.
