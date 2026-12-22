# Phase 2 listening card

**Status: user-approved scoped phonetic acceptance.** The user reported the sound
was right and explicitly authorized closing the final Phase2 listening task.
Individual engine/device versions and a complete per-phone matrix were not supplied;
no broader certification is inferred. Pure/runtime and injected
recording checks pass separately. This is original single-phone synthesis, not
spoken words, a pronunciation dictionary, universal platform certification or a
numerical latency measurement. Phase0's practical audio acceptance is retained.

## Setup

Mount the lisp-wdos repository as `/home` in the current compiled wdos app.
No rebuild of wdos, init/settings change or download is needed for these source
files. Use a fresh session or load updated files explicitly; `require` is cached.
Lower system volume first. The helper uses gain0.15 and does not change master
volume. In a browser, use the genuine Enable sound button; Tauri keeps its
existing automatic policy.

```lisp
(audio-state)                         ; ready before explicit listening
(load "/home/nlp/tts/init.lisp")       ; load new render module even after Phase1
(load "/home/nlp/tts/examples/audition.lisp")   ; quiet
```

Run **one call at a time**. Expect `(observed completed)` for each phone;
pairs normally return two such results. Silence/timeout/refusal is not a passing
phonetic test. Host+C enters the normal debugger; Abort cleans the current owned
voice, Continue resumes the caller without restarting accepted audio.

## 1 — Vowels

```lisp
(tts-audition-phone 'AA)  ; father-like "ah"
(tts-audition-phone 'IY)  ; fleece-like "ee"
(tts-audition-phone 'UW)  ; goose-like "oo"
(tts-audition-pair 'IY 'IH) ; vowel contrast from sheep/ship; not spoken words
(tts-audition-pair 'AE 'EH) ; vowel contrast from bat/bet
```

Record whether the three broad vowels are recognizable and the pairs distinct,
not merely whether a sound occurs. Robotic/buzzy is expected; report gross
misidentification, indistinguishability, sharp clicks, silence or excessive level.

## 2 — Frication, aspiration and voiced contrast

```lisp
(tts-audition-pair 'S 'SH)
(tts-audition-pair 'F 'TH)
(tts-audition-pair 'S 'Z)
(tts-audition-phone 'HH)
```

Listen for different noisy spectra and the added buzz in voiced Z. These isolated
approximations are not expected to carry natural neighboring-vowel transitions.

## 3 — Closures, releases and affricates

```lisp
(tts-audition-pair 'P 'B)
(tts-audition-pair 'T 'D)
(tts-audition-pair 'CH 'JH)
```

Expect a short initial closure and audible release; CH/JH should have a noisy tail.
Voiced stops can have a buzz-like tail, not a complete spoken syllable.
Report absent releases, persistent clicks or uncontrolled ringing.

## 4 — Nasals and approximants

```lisp
(tts-audition-pair 'M 'N)
(tts-audition-pair 'N 'NG)
(tts-audition-pair 'L 'R)
(tts-audition-pair 'W 'Y)
```

Nasals should be more hum-like than frication. Record weak or missing distinctions;
do not mark the entire group passed solely because both phones produced sound.

## 5 — Ownership and silence

```lisp
(tts-audition-phone 'SIL)
(tts-audition-pair 'IY 'IH)
```

SIL should be silent and finish normally; a fresh pair should still work.
If you choose to hide the app during a pair, expect cancellation and no deferred
second phone or old audio on return. Explicitly run a fresh phone afterwards.
Avoid personal save/restore/reboot tests here; isolated automated checks cover
the finite-audio lifecycle.

## Results

```text
Date/revision, OS/app/engine, output device:
Existing master gain:
1 vowels (recognition and pair distinctions):
2 frication/aspiration:
3 closures/releases:
4 nasals/approximants:
5 silence/fresh playback (optional cancellation):
Observed statuses, defects or warnings:
```

Individual weak phones should become tuning tasks, not be hidden by normalization
or labeled accepted from automated signal differences. No automatic TODO
certification is performed by the fixture.
