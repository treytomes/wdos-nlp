# Phase 5 — explicit prosody planner

The Phase0–4 package/tooling is committed as `45d17ae`; completed Phase5 code
was committed as `094ac77`. Supplied Phase4/5 listening groups passed; see
[STATUS.md](STATUS.md) for scoped evidence and remaining limits.

Phase5 supplies a separate, explicit pure planning API:

```lisp
(load "/home/nlp/tts/init.lisp")
(load "/home/nlp/tts/prosody/prosody.lisp")
(tts-prosody-plan "Hello world.")
(tts-prosody-plan "Hello world?" '((rate . 0.8) (pitch . 130)))
(tts-prosody-clip "Hello world." 42)
```

No playback, activation or global settings change occurs. Existing `tts-text-clip`
and `tts-say` keep their previous behavior; prosody is not silently enabled.

Settings are copied unique dotted overrides: rate0.5..2, pitch70..300Hz,
contour0..0.3 (defaults1/120/0.12). The combination must keep its lowest contour
pitch>=50Hz; invalid combinations refuse, not clip implicitly.

The completed heuristic planner applies duration multipliers1.15/1.05/0.85 to
primary/secondary/unstressed vowels. Consonants use1.03 before a primary-stress
nucleus and0.97 otherwise. Final nuclei lengthen1.2 and final consonants1.1;
soft punctuation uses1.1/1.05. Speaking rate divides phone and pause durations.
Pitch uses a smoothstep falling/rising contour with a quarter-depth sinusoidal
primary-stress accent; comma/semicolon contours use half depth. Question marks,
not semantic grammar, select rising contours. Combined settings must keep
pitch50..400Hz, including accent headroom. Pauses delimit phrases.

An optional `voice` field accepts copied `tts-voice` overrides (rate, amplitude,
formant-scale, waveform, ramp, etc.). Prosody's pitch remains authoritative.
The chosen voice reaches both pure PCM and the audition helper. Existing
sequence-audition calls without a voice remain unchanged.

Reduction is now explicit via `reduce?` (boolean, default#t **only in the prosody
API**). Unstressed AA/AE/AO/EH/IH become AH0; final IY/UW and rhotic ER are preserved.
Non-final a/an/the/to/and/of can use declared weak forms. Caller pronunciation
overrides and explicitly selected variants are never reduced. `realized` retains
original and realized per-word phones alongside the unmodified pronunciation trace.

These are original declared heuristics, not universally validated English prosody.
Automated code qualification and supplied physical comparisons are complete
within their declared scope; broader comparative quality work is tracked in
[#6](https://github.com/treytomes/wdos-nlp/issues/6). No wall clock, implicit randomness,
dictionary mutation, runtime API or VM-budget increase is introduced.

Headless initial checks:

```sh
node tests/tts/cli.mjs tests/tts/prosody-tests.lisp
node tests/tts/run-tts-prosody-tests.mjs
```

The initial test covers explicit options, deterministic plans, statement/question
contours, rate scaling, weak forms, reduction off, override/variant preservation
and pure PCM. The focused runner adds both VMs and injected recording playback.
It is not a listening certification.

For later, explicit comparison in a sound-ready compiled session:

```lisp
(load "/home/nlp/tts/init.lisp")
(load "/home/nlp/tts/examples/prosody-audition.lisp")
(tts-say "Hello world.")
(tts-say-prosody "Hello world.")
(tts-say-prosody "Hello world?")
(tts-say-prosody "The cat and the dog." '((reduce? . #f)))
(tts-say-prosody "The cat and the dog." '((reduce? . #t)))
```

Lower volume and run one at a time. `tts-say-prosody` uses the existing sequence
helper's one-buffer/local-voice cleanup and deadline; loading is quiet. No automatic
opt-in, global voice, activation, queue or unrelated voice stop is added.
Supplied Phase4 and Phase5 listening groups passed. These examples are reusable
informed comparisons, not an unfamiliar-sentence intelligibility benchmark.

The focused runner additionally checks exact final timing, bounded mixed-punctuation
corpora, flat contours, voice propagation, cross-VM PCM (1-unit tolerance), and
pure-plan image restoration. See `PHASE5-ACCEPTANCE.md` for separate listening.
