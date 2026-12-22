# Phase 7 evaluation

## Prior physical evidence

On 2026-12-20 the user reported passing Phase4's sentence/normalization,
read-context, explicit lead variant and cog override listening groups; Phase5's
neutral/prosody, statement/question, reduction and rate comparisons; and Phase6's
silent preparation/loading, repeated prepared playback/gain and guarded app run.
This is recognition/comparison acceptance of supplied examples, not blind scores.
Exact app/OS/engine/output/gain were not supplied. Optional physical interruption
and full-dictionary comparisons were not run. No agent listened to the output.

## Recorded unfamiliar listening and accepted noise baseline

The user subsequently identified the setup as a VS Code wdos browser-preview tab.
First-hearing results were fragmentary:

| Item | User report |
| --- | --- |
| s1 | “something about a window” |
| s2 | “I heard the word ‘small’” |
| s3 | “not sure, but I might have heard the word ‘weary’” |

Targets were then revealed; informed s1 replay was only partly understandable.
Static masked cup/is/the, especially nearby consonants. These are failed/weak
recognition observations, not complete transcripts or a numeric WER result.
Revealed s1..s3 must not be reused as fresh blind material.

After [#1](https://github.com/treytomes/wdos-nlp/issues/1), the user reported
better/clearer consonants and accepted retaining the candidate on2026-12-21.
That closes the scoped informed cup/is/the/s1 comparison, not unfamiliar-sentence
recognition. [NOISE-EXPERIMENT.md](NOISE-EXPERIMENT.md) preserves the experiment.

## First-hearing transcription

Use a sound-ready compiled session and comfortable volume. Do not inspect
`evaluation.lisp` before transcribing. It contains original evaluation-only
sentences, minimal contrasts and three known fallback regression words.
These are held out from prior sentence auditions and new tuning; they are not
guaranteed absent from CMUdict, a randomly sampled corpus or a blind assessor study.

```lisp
(load "/home/tests/tts/evaluation.lisp")
(tts-evaluation-play 's1)
(tts-evaluation-play 's2)
(tts-evaluation-play 's3)
```

One call at a time. Write exactly what you hear on first playback, with `?` for
uncertain words. Keep first-hearing and replay transcripts separate. After
submitting these, continue s4/s5, w1..w3 and p1..p3. Do not use completion status
as evidence that a sentence was understood.

After first-hearing transcripts, reveal targets and align words manually.
Record substitutions/deletions/insertions and reference word count; WER is
(S+D+I)/N and may exceed100%. This small selected corpus gives descriptive counts,
not general English accuracy. Separate wrong emitted pronunciation (inspect trace
after listening) from acoustic confusion despite correct phones, and from prosody.

Compare the same item under neutral, prosody and a higher pitch/formant voice:

```lisp
(tts-evaluation-play 's1 '((prosody . ())))
(tts-evaluation-play 's1 '((prosody . ((pitch . 150)))
                           (voice . ((formant-scale . 1.1)))))
```

Record order, intelligibility, effort, clicks/noise and preference. These comparisons
are no longer blind transcription; don't merge their scores. Transition algorithms
are unchanged; alternative transition models require independent regressions.

## Longer playback

```lisp
(tts-evaluation-play 'long '((prosody . ())))
```

Check completion, intelligibility at beginning/end and silence afterward. This
finite clip is not streaming. Music is a separate existing Phase0 fixture,
`wdos/docs/examples/audio-longform.lisp`; prior Phase0 acceptance is not a new
Phase7 speech/music comparison or measured latency test.

## Reproducible automated measurements

```sh
node tests/tts/run-tts-evaluation.mjs > /tmp/opencode/tts-evaluation.json
```

The actual compiled VM prepares12 items with3 profiles, interleaved over3 passes.
All measurements are reported. Each short-item pass uses a fresh session with
three profiles; each long-item/profile uses its own fresh session to stay within
the harness's60-second deadline. Pass0 is an initial observation, not a guaranteed
warmup for later fresh VMs. No audio
device is acquired. Output includes elapsed preparation time, real-time factor,
sample count/rate, peak and signed16 payload bytes. The elapsed VM clock is
frame-sampled and includes scheduling; it is not CPU time or physical latency.
Peak scans occur after timing. Payload bytes exclude boxed Lisp vectors, temporary
copies, heap capacity, native decode and RSS. No measured heap/RSS claim is made.
Count/peak repeatability is a coarse regression, not byte-level identity.

Do not optimize until repeated results identify a bottleneck; profile that stage
and preserve phoneme plans/PCM regressions. No quality or speed improvement is
claimed by adding this evaluation harness.

Initial measured run on2026-12-20 passed108 rows (12 items×3 profiles×3 passes)
on Linux/Node25.8.2. Observed preparation real-time factors were1.63..2.08 neutral,
1.56..2.14 prosody and1.53..2.06 higher voice: preparation took longer than the
resulting clip duration in this harness. Long clips were10.41s neutral and
10.766875s prosody/higher, complete without device acquisition. Sample counts and
peaks repeated across passes; all counts stayed within the sample cap and peaks
within signed16. Full rows are in `/tmp/opencode/tts-evaluation.json` (temporary,
not committed). These are elapsed preparation/payload measurements, not a measured
CPU bottleneck, heap/RSS, physical playback timing or cross-platform benchmark.

Remaining scope: human transcription/scoring, voice preferences, long speech
listening, independently measured heap/RSS and stage profiling, justified tuning
and transition experiments. English accent diversity, unknown spelling/heteronyms,
cross-platform behavior and universal naturalness remain unsupported claims.
Follow-ups are tracked in [#4](https://github.com/treytomes/wdos-nlp/issues/4)
(transcription), [#6](https://github.com/treytomes/wdos-nlp/issues/6)
(comparisons), [#7](https://github.com/treytomes/wdos-nlp/issues/7)
(profiling) and [#3](https://github.com/treytomes/wdos-nlp/issues/3)
(long playback). This document retains methods/results, not a second work checklist.
