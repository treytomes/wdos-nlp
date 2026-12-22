# Phase 2: finite single-phone renderer

Phase1 is committed as `2a4dab5`. Phase2 extends its data model with an original,
pure renderer for all39 ARPABET base symbols and the separate SIL pause. It is
**not** text-to-speech, a phone-sequence engine or a historically compatible
Klatt/eSpeak implementation. The user approved closing Phase2's final listening
task for the contrasts tried; broader phonetic/platform certification is not inferred.
Subsequent sequence rendering is documented in [SEQUENCES.md](SEQUENCES.md).

## API

```lisp
(tts-render-samples 'AA 0.2 42)       ; finite float vector
(tts-render-samples "AA1" 0.2 42)     ; strict token; stress not processed yet
(tts-render-clip 'SH 0.2 42)          ; copied immutable signed16 PCM
(tts-render-descriptor (tts-phoneme 'M) 0.2 42 (tts-voice '((pitch . 140))))
```

The optional final argument is a copied validated voice alist. A supplied
descriptor is validated and copied completely, including unused future glide
data, before rendering. Unknown symbols, malformed tokens/data, unsafe scaled
formants, nonfinite values and resource overflow refuse; there is no substitution,
text evaluation, file access, activation or playback.

Rate is exact8000..48000; duration finite and positive; count is
`floor(rate*duration)` in1..1179647. The upper count matches Phase0's media-derived
core bound; there is **no five-second ceiling**. A positive sub-sample duration
refuses. Multiplication/allocation follow preflight, including huge durations.
Pure rendering allocates one output vector and a fixed number of private filter
states; PCM conversion additionally copies/converts samples. Current audio media
occupancy and VM execution budgets still apply when callers later play or compute
large clips. This is not a real-time or maximum-size reference-VM speed guarantee.

The Phase1 `tts-probe-*` APIs and their16384-sample experimental bounds remain
unchanged; use `tts-render-*` for the new renderer.

## Source and acoustic branches

- **Voicing:** continuous per-call phase and exact Park–Miller state, one draw per
  output sample, including closures. The default saw uses a two-edge polynomial
  correction to soften its discontinuity. This reduces aliasing but is not an
  ideal band-limited or physiological glottal-source guarantee. Explicit `white`
  remains an experimental alternative.
- **Oral tract:** the three independent stable two-pole resonators from Phase1,
  weighted by descriptor gains. Frequencies scale independently of pitch and
  must remain within the coefficient API's bounds and below actual Nyquist.
- **Frication:** first-difference noise, half-scaled to remain a bounded source,
  mixed0.1 direct/0.9 noise-band resonator for ordinary phones. The accepted
  [#1 experiment](NOISE-EXPERIMENT.md) uses effective0.01/0.45 for Z/DH/V/ZH.
  The chosen band depends on the phone:
  S/Z4800Hz, SH/ZH/CH/JH2800, F/V3000, TH/DH/T/D3500, P/B1500, others2500.
  The noise-band design uses `min(target,0.42*rate)` intentionally; oral formants
  are never silently clipped. Bandwidth is900Hz.
- **Aspiration:** HH uses noise through its oral formants, rather than a voicing
  waveform or a generic beep. This is a stationary vowel-color approximation;
  the next vowel does not control it yet.
- **Nasals:** one additional250Hz nasal resonance (scaled with the voice), a
  0.25 oral/0.75 nasal mixture and a stable notch at M1000/N1500/NG1900Hz,
  bandwidth180Hz. These are original illustrative acoustic choices, not measured
  anatomy or a complete articulatory model.
- **Stops/affricates:** silent closure and a finite descending release-noise burst.
  Stops have no sustained stop-noise tail after the #1 experiment; voicing is
  retained where present. Affricates retain sustained frication.
  Descriptor closure/burst ratios scale
  with the requested sample count. A separate onset ramp avoids an abrupt voiced
  start. These isolated-phone models do not implement neighboring-vowel release
  transitions; that belongs to Phase3.
- **Liquids/semivowels/vowels:** independent stationary oral targets. R's low
  third formant and W/Y/L's seed targets shape their voicing. Diphthongs use their
  start targets only; moving toward `end-formants` is explicitly Phase3.
- **SIL:** exactly zero samples, with rate/count/seed/voice validation retained.

Source voicing/noise weights and amplitude are explicit, followed by symmetric
ramps and a final[-1,1] clamp. No peak normalization, inferred prosody, unstressed
reduction or host master-gain mutation is performed. Quantization uses the
existing `audio-floats->clip`; it is not hidden inside the float API.

## Nasal notch mathematics

For `theta=2*pi*f/rate`, `r=exp(-pi*bandwidth/rate)` and `c=cos(theta)`:

```text
g = (1 + r*r - 2*r*c) / (2 - 2*c)
b0 = g, b1 = -2*g*c, b2 = g
a1 = 2*r*c, a2 = -r*r
y = b0*x + b1*x1 + b2*x2 + a1*y1 + a2*y2
```

`tts-notch-coefficients` exposes fresh coefficient data. Zeros lie on the unit
circle at the center frequency, poles have radius `r<1`, and gain is unity at DC.
Private per-call filter state is not exported as an audio stream. Tests check the
zero, DC response and pole radius, with an independent JavaScript coefficient
calculation and both VMs' actual samples.

## Listening

With the project mounted as `/home`, in a ready compiled session:

```lisp
(load "/home/nlp/tts/examples/audition.lisp")
(tts-audition-phone 'AA)
(tts-audition-phone 'SH)
(tts-audition-pair 'IY 'IH)
(tts-audition-pair 'S 'SH)
```

Each phone is0.3 seconds, seed42, gain0.15, with a local tracked voice, owned
cleanup and a3-second observed deadline. A pair starts its second phone **only
after observed natural completion** of the first. No queued retries, unrelated
voice stop, implicit activation or global token. A pair intentionally has a
boundary; it is not a word or a gapless playback test.

`audition-render.lisp` provides a guarded single-AA `run-file` entry. Original
`tts-audition`/`audition.lisp` entry behavior still auditions the Phase1 probe.
Use [PHASE2-ACCEPTANCE.md](PHASE2-ACCEPTANCE.md) for the new physical listening card.

## Validation and next phase

`node tests/tts/run-tts-tests.mjs` runs both phase suites, all40-phone cross-VM
floats/PCM, independent pole/notch mathematics, source/template immutability,
pure-image round trips, recording-only phone/pair completion/refusal/cancellation,
an actual compiled six-second render and device-free CLI examples.

Numerically different signals do **not** prove distinguishable or intelligible
speech. Phase2 and Phase3 supplied practical cards have scoped user approval;
see [STATUS.md](STATUS.md). This single-phone API is preserved; cross-phone
interpolation, diphthong movement and cursors now belong to the separate sequence
API. Pronunciation lookup/rules remain Phase4.
No additional upstream acoustic/engine data was copied for Phase2.
