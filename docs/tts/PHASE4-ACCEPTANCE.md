# Phase 4 text listening

**Status: user passed sentence/context and variant/override groups on2026-12-20.**
Optional full-dictionary/cancellation groups remain untested; exact app/device
details were not supplied. See `EVALUATION.md` for consolidated scoped evidence.
Phase3's authored-example
acceptance is retained. This card tests normalization/pronunciation and the text
bridge, not Phase5 prosody, all unknown spellings, streaming or every platform.

Use a ready compiled session with lisp-wdos mounted as `/home`. No wdos rebuild
or full dictionary download is required for the bundled examples. Lower volume.

```lisp
(audio-state)
(load "/home/nlp/tts/init.lisp")
(load "/home/nlp/tts/examples/text-audition.lisp")
```

`require` is cached; use a fresh session or explicitly load changed source.
For an existing pre-Phase4 session, the two loads above install the new frontend.

## Inspect and listen, one at a time

```lisp
(tts-pronounce "Hello, world!")
(tts-say "Hello, world!")
(tts-say "I can read.")
(tts-say "I have read.")
(tts-pronounce "Dr. Smith has 12 cats.")
(tts-say "Dr. Smith has 12 cats.")
```

Expect `(observed completed)` after playback, one voice per sentence and silence
afterward. “Read” should use the present vowel after can and the past vowel after
have. Dr. expands to doctor;12 to twelve. Smith/cats may use visible fallback rules.
Record actual recognition, bad vowel/noise balance or unexpected pauses—not merely
that a voice completed.

## Overrides and ambiguity

```lisp
(tts-pronounce-word "lead")
(tts-pronounce-word "lead" '((variants . (("lead" . 1)))))
(tts-say "I will lead."
  '((variants . (("lead" . 1)))))
```

At the pinned core, lead variants are metal EH1 then guiding IY1.
The first call shows alternatives/warning; the explicit index selects IY1.
Do not assume all sentence context is solved automatically.

```lisp
(tts-pronounce-word "cog"
  '((overrides . (("cog" ("K" "AA1" "G"))))))
(tts-say "Hello cog."
  '((overrides . (("cog" ("K" "AA1" "G"))))))
```

Inspect that the override wins and the stored default remains unchanged afterward.

## Optional dictionary and failure boundaries

The full supported pack is an explicit fresh-directory preparation described in
`PRONUNCIATION.md`, not a mandatory startup dependency. If you prepare it, inspect
quasar/difficult words and compare source `cmudict-disk` with default fallback.
Missing/bad pack files should error, never claim a dictionary pronunciation.

Host+C uses the normal debugger; Abort cleans the owned voice, Continue does not
replay accepted audio. Optional hiding during playback should cancel without
restarting on return; an explicit fresh call should work. No personal image,
reboot, OS clipboard or system suspend test is required here.

```text
Date/build/OS/app/engine/output and master gain:
Hello/world recognition and pauses:
Present/past read:
Doctor/twelve/Smith/cats:
Explicit lead and cog override:
Optional full dictionary or cancellation:
Statuses, pronunciation defects, clicks or level imbalance:
```

Report weak words as tuning/fallback tasks. Flat rhythm/intonation is expected
until Phase5; unknown-word errors are not hidden by normalization or called passed.
