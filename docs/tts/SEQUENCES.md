# Phase 3: timed phonemes and continuous synthesis

Phase2's final listening task has user-approved scoped acceptance. Phase3 supplies
timed sequences, contextual acoustic transitions, diphthong movement and resumable
**pure synthesis**. The user has approved closing the scoped Phase3 listening task.
The subsequent Phase4 frontend is documented in [PRONUNCIATION.md](PRONUNCIATION.md);
this sequence API itself is not a spelling frontend or H6 audio stream.

## Timed data

```lisp
(define phones '((HH 0.07 130) ("AH0" 0.11 125) (L 0.08 120) ("OW1" 0.22 110)))
(tts-sequence phones)
(tts-sequence-clip phones 42)
```

Each entry is `(phone duration [pitch [gain]])`:

- Phone is a known base symbol, SIL, or a strict ARPABET string. Stress digits
  remain lexical data; automatic stress/rhythm/intonation is Phase5.
- Duration is finite and positive. Each count is separately
  `floor(rate*duration)`; the cumulative total is the **sum of those counts**,
  not a rounded whole-utterance duration.
- Optional pitch is finite50..400Hz, otherwise the voice's pitch.
- Optional gain is finite0..1, otherwise1. Voice amplitude remains separate.
- There must be1..256 entries and1..1179647 total samples. Empty/sub-sample entries,
  malformed data, invalid scaled formants and oversized tails refuse before
  output allocation. There is no separate five-second ceiling.

The optional final argument to every sequence constructor/renderer is a validated
voice alist. Default rate16000Hz, pitch120Hz and amplitude0.35 remain unchanged.

`tts-sequence` returns copied version1 alist fields `version`, `voice`, `segments`,
`samples`. Each segment is:

```text
#(token descriptor count start pitch gain transition-width)
```

The token is `#(base-symbol stress)`. Descriptor/voice data are copied and inert.
Counts/starts/widths are exact sample units; width is bounded by half the segment.
There is no filesystem permission, device handle or executable text in a plan.

## Continuous renderer

`tts-sequence-samples` returns one finite float vector;
`tts-sequence-clip` performs explicit immutable signed16 conversion.

- One oscillator phase and exact Park–Miller stream advance through the **entire**
  sequence, including silence and closures. No restart at phone boundaries.
- Oral, aspiration, frication and nasal filter states persist across phones.
  Silent/closed input drains filter state; silence output is exactly zero.
- Start/end formants move smoothly through diphthongs. Boundary windows blend
  neighboring formants, bandwidths, weights, pitch, voicing/noise and nasal/aspirate
  mixtures. The two sides meet at shared midpoint targets.
- Gain fades to zero before a pause or closed stop and fades from a pause afterwards.
  Whole-utterance ramps apply only at the beginning/end, not to each phone/chunk.
  Very short entries or explicitly zero transition widths cannot promise
  physically click-free playback.
- HH borrows the following vowel's tract. Stop/affricate releases transition toward
  the next tract and use a short burst onset ramp. These are bounded original
  context rules, not a complete English allophone model.
- The accepted [noise experiment](NOISE-EXPERIMENT.md) removes stop-specific
  sustained noise while preserving bursts and affricates. Z/DH/V/ZH effective
  noise coefficients0.01/0.45 interpolate in23-value internal frames on the same
  grid; public plan/cursor layouts and timing remain unchanged.
- All three fixed nasal-notch branches run with persistent state and mix by
  interpolated M/N/NG weights; switching nasal families does not reset a notch.
- Final gain/clamp is explicit; there is no data-dependent peak normalization.

### Why the dynamic filter differs from Phase2

Changing a direct-form two-pole recurrence's coefficients is not automatically
safe merely because each individual coefficient set has stable poles.
The sequence renderer therefore uses contractive complex-state resonators:

```text
theta = 2*pi*f/rate
r = exp(-pi*bandwidth/rate)
u' = r*cos(theta)*u - r*sin(theta)*v + (1-r)*x
v' = r*sin(theta)*u + r*cos(theta)*v
output = 2*(sin(theta)*u' + cos(theta)*v')
```

Rotation preserves norm; damping contracts it. With source magnitude<=1,
`||state||<=1` remains bounded. Interpolating two damping/rotation matrices is
also contractive, with correspondingly interpolated feed gain. The factor2 is
fixed filter gain, not hidden audio normalization.

Controls are evaluated on an absolute **32-sample** grid, then coefficients and
mixtures interpolate per sample; the final short interval ends at the last sample.
This grid is independent of chunk boundaries,
UI frames, wall clocks, DOM geometry and audio-backend callbacks. Parameter
interpolation followed by sampled matrix interpolation is a bounded approximation,
not continuous-time vocal-tract physics or exact Phase2 waveform compatibility.
Phase2's single-phone/probe APIs and tests are preserved.

The fixed nasal notches retain Phase2's stable formulas. Cursor validation checks
rotation norms, finite bounded histories, timing and every future segment.
Nonfinite arithmetic or invalid final cursor data refuses before publishing a chunk.

## Resumable synthesis data

```lisp
(define cursor (tts-sequence-state phones 42))
(define first (tts-sequence-chunk cursor 1024))
(define second (tts-sequence-chunk (vector-ref first 1) 1024))
```

A version1 cursor is:

```text
#(version plan sample-index phase PRNG-state previous-noise filters)
```

Filters contain16 rotation-state scalars (eight pairs) and12 fixed-notch history
scalars. The rotation pairs have norm<=1 with small numerical tolerance; notch
histories must be finite within[-64,64].

`tts-sequence-chunk` returns `#(samples next-cursor)`, default4096 and maximum65536
requested samples. It preflights the **whole** cursor/plan, even a tail the chunk
will not reach, and deep-copies input data. Next-cursor mutation cannot alter the
input cursor. At EOF it returns an empty sample vector and unchanged-value copied
cursor; an empty chunk is data, never a valid audio clip.

Within a VM, irregular chunks join **bit-exactly** to whole-sequence rendering.
Cursor state can be saved as ordinary image data; it contains no audio ownership.
For a complete buffer, prefer `tts-sequence-samples`/`tts-sequence-clip` rather
than repeatedly concatenating large vectors.

**Do not play chunks separately and call that streaming or gapless playback.**
H6 still owns native buffering, scheduling, underrun/backpressure and audio-clock
producer design. Large pure/finite calls also remain subject to VM memory and
execution budgets; no real-time, maximum-size reference speed or RSS claim is made.

## Authored examples and listening

`sequence-examples.lisp` supplies copied explicit plans for `hello`, `hello-world`,
`cat`, `sip`, `ship`, `diphthongs`. These words are **manually phonemized examples**,
not output from a spelling algorithm.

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

Use a ready compiled session, lower volume and run one at a time.
The helper renders one complete buffer, plays one local tracked voice at gain0.15,
and waits for its state with an observed-duration+3s deadline. It never activates
audio, restarts cancelled playback, stops another caller's voice or retains a
global voice token. Loading is quiet; `run-file` explicitly auditions `hello`.
See [PHASE3-ACCEPTANCE.md](PHASE3-ACCEPTANCE.md).

## Evidence

The unified runner checks491 Phase3 assertions in **each actual evaluator**,
alongside preserved332/720 Phase1/2 checks. The broad rate/inventory matrix uses
short pure fixtures to stay within the unchanged reference per-datum budget;
long/dense synthesis tests are compiled.

Evidence includes exact counts, malformed/poisoned-tail refusal, irregular chunk
identity, input/output ownership, shared boundary targets, no forced per-phone zero,
internal silence, diphthong endpoints, contextual aspiration/releases, seed behavior,
contractivity, cross-VM floats/PCM, saved cursor resume, frame replay and compiled
debugger Abort/Continue. Compiled six-second and256-entry sequences and exact
device-free CLI examples pass. Injected backends check one-buffer word/phrase
completion/cancellation and caller-voice isolation.

Cross-VM floats retain1e-8 absolute and PCM1-unit tolerances. Automated signals and
synthetic debugger/backend tests are not physical intelligibility, OS chord,
platform-wide audio or measured latency certification. No new upstream data,
trained model, runtime API or VM-budget increase was introduced.
