# Consonant-noise experiment — treytomes/wdos-nlp#1

Contract: <https://github.com/treytomes/wdos-nlp/issues/1>.
Owner authorized development on2026-12-21 and subsequently accepted the candidate
for the scoped preview listening test. The owner then explicitly requested
completion of #1; it was closed for that locally accepted scope. General
intelligibility, a merged delivery and publication are not certified.
No commit/push is implied; the reference API deviation remains tracked in
[#5](https://github.com/treytomes/wdos-nlp/issues/5).

## Changes

- Both renderers retain stop bursts but remove the0.12 sustained stop-noise term.
  Closure, burst durations/envelopes and voicing/onset ramps are unchanged.
- Z/DH/V/ZH use effective bypass/filtered coefficients0.01/0.45, equivalent to
  half of0.02/0.9. Other phones retain0.1/0.9; no mixture renormalization.
- Internal sequence frames grow from21 to23 values to interpolate these effective
  coefficients using the existing absolute32-sample grid. Public plan/cursor
  layouts are unchanged. Equal coefficients remain bit-exact constants.
- Oscillator, PRNG and filters still advance through quiet regions. Affricate
  sustained frication and neighboring-category transition noise remain intact.

No pronunciation, dictionary, prosody, duration, master gain or audio-bridge change.

## Preserved baseline and automated evidence

The unmodified acoustic sources remain in local Git object
`d155db3fe3cb8935f56db254898996c7e2697533`:

| File | SHA-256 |
| --- | --- |
| render.lisp | e8ac0f73eaa38e254e28bd3f1fe554aa6a0317b65cd4483c6c0d7f9d56156d7c |
| sequence.lisp | c2dfb3406ea035139be848dc071b84ce893d5b2ef057c7fd564e51155b3526b7 |

The runner retrieves exactly these two blobs, replacing candidate files only in
fresh VM memory homes. It never checks out old source or modifies the live folder.
Keep the baseline Git object when preparing any future sanitized publication;
this runner deliberately fails if the baseline object is absent.

```sh
node tests/tts/run-tts-noise-tests.mjs
# Focused checks plus all three retained suites, sequentially:
node tests/tts/run-tts-noise-tests.mjs --all
```

The new pure-stop-tail assertion failed on original code before acoustic edits.
Both actual VMs now pass stop-tail/burst, independent coefficient/midpoint,
affricate, short-stop/SIL, irregular-chunk/immutability and finite-output checks.
Baseline/candidate pronunciation traces (cup/is/the/s1 plus override) match.
Focused cross-VM PCM stays within1 signed16 unit. Independent acoustic summaries
cover12 phones×2 renderers×2 VMs, with baseline/candidate RMS and peaks.
Control vowel/unvoiced-fricative/affricate summaries are exactly unchanged.
These controls are not a full byte-level unchanged-waveform certification.

Example compiled-sequence RMS values are approximately:

| Phone | Baseline | Candidate |
| --- | --- | --- |
| K | 0.01050 | 0.00845 |
| P | 0.00691 | 0.00557 |
| Z | 0.02516 | 0.01548 |
| DH | 0.02913 | 0.02445 |

Lower RMS is not evidence of recognition or better sound. Focused results are
recorded in `/tmp/opencode/tts-noise-results.txt`; no physical listening was done
by the agent. Lisp line coverage was not measured; no80% coverage claim is made.

Retained suites: Phase1/2/3/4 pass332/720/491/144 Lisp checks per actual VM,
plus their cross-VM, image, CLI, long-sequence, pronunciation and recording
lifecycle checks. The focused prosody suite passes both VMs, PCM tolerance and
plan images. Compiled API preparation/reuse, getter faults, caller isolation,
debugger Abort/Continue, halt/reboot, restore and long preparation also pass.

The ordinary API runner currently fails its initial reference API test datum
with `interrupted: the form ran past its time budget`. An isolated experiment
reproduced this with both preserved baseline acoustic sources and candidate
sources. No reference VM/time budget was widened and that failure is not marked
passed. Compiled API checks ran separately via a temporary copy of the existing
runner selecting only the compiled VM; the checked lifecycle assertions were
unchanged. This is an explicitly reported AC-4 baseline/environment deviation.

## Physical candidate retest — user is checker

On2026-12-21, after the supplied cup/is/the/s1 candidate retest, the user reported:
“That does sound better.” This records a positive same-preview subjective
comparison, not blind recognition or a confirmed absence of lost consonants.
AC-5 remains partially verified pending consonant/vowel clarity confirmation.

Follow-up on2026-12-21: “They sound clearer. We can run with this for now.”
Together with the earlier improvement report and the explicit clarity question,
this closes AC-5 for the supplied cup/is/the/s1 informed preview retest.
The candidate is retained as the current acoustic baseline. Unfamiliar-sentence
transcription, broader platform tests and the reported reference API deviation
remain separate; no issue completion, commit or publication was requested.

Use the same VS Code wdos preview tab and unchanged comfortable volume.
Your previous reports are the baseline observations (static in K/P/Z/DH and
incomplete informed s1 recognition). Record current master gain if available;
do not increase volume to compensate for weakened consonants.

Refresh acoustic definitions explicitly in the existing session:

```lisp
(load "/home/nlp/tts/render/render.lisp")
(load "/home/nlp/tts/render/sequence.lisp")
(load "/home/nlp/tts/api.lisp")
(tts-speak "cup")
(tts-speak "is")
(tts-speak "the")
(tts-speak "The blue cup is near the window.")
```

Run each playback separately. Report whether static is lower, whether K/P/Z/DH
are still recognizable, vowel clarity and any new clicks/missing sounds. Mark
the final sentence as informed replay, not first-hearing transcription.
Order is earlier baseline auditions then this candidate; this is not blinded A/B.
If direct fresh baseline replay is required, use an independently mounted baseline
copy, not a destructive checkout of the live folder or automatic session restore.

If static/recognition does not improve, retain the baseline, record this candidate
as unaccepted, and seek a new scoped experiment rather than silently changing
more acoustic families. Broader unfamiliar-sentence intelligibility remains open.
