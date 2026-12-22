# Phase 5 neutral/prosody comparison

Status: **user passed supplied listening comparisons on2026-12-20**,
separate from Phase4 pronunciation acceptance. Exact app/device details were not
supplied; optional interruption remains untested. See `EVALUATION.md`.
Code/recording tests do not certify rhythm, naturalness or physical latency.

Use a sound-ready compiled app with lisp-wdos mounted as `/home`, lower volume,
and run one call at a time. A fresh session avoids cached old source; otherwise
explicitly load the changed sequence helper before the prosody audition.

```lisp
(load "/home/nlp/tts/init.lisp")
(load "/home/nlp/tts/examples/sequence-audition.lisp")
(load "/home/nlp/tts/prosody/prosody.lisp")
(load "/home/nlp/tts/examples/prosody-audition.lisp")
(load "/home/nlp/tts/examples/text-audition.lisp")
(tts-say "Hello world.")
(tts-say-prosody "Hello world.")
(tts-say-prosody "Hello world?")
(tts-say-prosody "The cat and the dog." '((reduce? . #f)))
(tts-say-prosody "The cat and the dog." '((reduce? . #t)))
(tts-say-prosody "Hello world." '((rate . 0.8)))
```

Expect one completed voice per call, no automatic activation/replay and silence
after completion. Listen separately for statement fall/question rise, final
lengthening, weak articles/conjunctions and slower speaking rate. Overrides and
explicit pronunciation variants must remain intact. Flat or robotic sound may
remain; report intelligibility loss, clicks or level imbalance rather than assuming
that a changed waveform is an improvement.

Record build/app/output/master gain, observed statuses and which comparisons
improved or worsened recognition. Host+C uses normal debugger Abort/Continue;
no personal image/reboot/system-sleep test is needed. Phase4's supplied text group
also passed independently. Optional qualification is tracked in
[#8](https://github.com/treytomes/wdos-nlp/issues/8).
No physical tests were performed by the agent.
