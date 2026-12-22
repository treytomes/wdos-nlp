# Phase 3 word/phrase listening

**Status: user-approved scoped acceptance.** The user reported the sound was right
and explicitly approved closing the final Phase3 task. Exact device/engine versions
and a complete example-by-example matrix were not supplied; no broader certification
is inferred. Phase2's scoped phone-contrast
acceptance is retained. These explicitly authored phoneme sequences test the new
acoustic transitions, not a spelling frontend, dictionary or streaming system.
No agent has accessed physical audio, launched the personal app or changed settings.

## Setup

Use the current compiled wdos app, with lisp-wdos mounted as `/home`.
No wdos rebuild, dataset download or init/settings edit is required.
Lower system volume. In a browser use its genuine Enable sound button; Tauri
retains its normal automatic startup policy.

```lisp
(audio-state) ; expect ready
(load "/home/nlp/tts/init.lisp")
(load "/home/nlp/tts/examples/sequence-audition.lisp")
```

Use a fresh session, or load updated source explicitly: `require` is cached.
The two loads above install the new entry/module and examples without playback.

## Listen one call at a time

```lisp
(tts-audition-example 'hello)
(tts-audition-example 'cat)
(tts-audition-example 'sip)
(tts-audition-example 'ship)
(tts-audition-example 'hello-world)
(tts-audition-example 'diphthongs)
```

Expected outcome: `(observed completed)` and silence afterward. Each call uses
one buffer and one local voice at gain0.15. `(not-ready ...)`, cancellation,
deadline/refusal or silence for a voiced word is not a passing recognition test.

- **Hello:** can you recognize the two syllables? Does the final OW move toward
  an “oo”-like target rather than remain stationary?
- **Cat:** listen for a release into AE and the final closure/release. Report
  unintelligible vowels, missing releases or a strong artificial boundary click.
- **Sip/ship:** are the initial noisy sounds distinct with the same following
  vowel and stop? No forced pause should occur between phones.
- **Hello world:** the authored pause should be silent, with fresh voicing after
  it, rather than clipping, repeated prefixes or an unexpected long gap.
- **Diphthongs:** three moving vowels (AY/AW/OY), separated by deliberate pauses.
  Record whether they move and remain distinct; “audio played” is insufficient.

Robotic sound is expected. Report weak phones, bad transitions and unbalanced
voiced/noisy levels separately. Do not assume this predicts arbitrary-text quality.

## Optional interruption/cancellation

Host+C uses the normal debugger. Abort should stop the owned voice; Continue
should resume the caller without restarting already accepted audio. Ordinary
Ctrl+C remains an application key, not interruption.

If you hide the app during a phrase, expect cancellation and no old audio on
return. Explicitly run a fresh example afterward. No personal save/restore/reboot
or system suspend test is required for this phonetic card.

## Report

```text
Date/revision, OS/app/engine/output:
Existing master gain:
Hello recognition/movement:
Cat release/vowel/final stop:
Sip versus ship:
Hello-world pause/continuity:
AY/AW/OY movement:
Statuses, clicks, level imbalance or other defects:
Optional interruption/cancellation:
```

Acceptance is scoped to observations supplied, not every phoneme, platform,
unseen word or physical timing guarantee. H6 streaming and Phase4 pronunciation
remain separate tasks.
