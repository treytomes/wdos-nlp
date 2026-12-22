# TTS work tracking

Remaining work is maintained in
[GitHub issues tagged `tts`](https://github.com/treytomes/wdos-nlp/labels/tts),
not in a second local checklist. Completed implementation, validation and scoped
listening evidence are consolidated in [STATUS.md](STATUS.md); API/design details
are linked from [README.md](README.md).

## Issue navigation

These are topic links, not mirrored issue statuses. GitHub owns progress,
acceptance, blockers and completion.

| Issue | Topic |
| --- | --- |
| [#1](https://github.com/treytomes/wdos-nlp/issues/1) | Stop-tail/voiced-frication experiment and scoped accepted acoustic baseline |
| [#2](https://github.com/treytomes/wdos-nlp/issues/2) | This documentation/issue migration |
| [#3](https://github.com/treytomes/wdos-nlp/issues/3) | Longer speech and separate long-form music playback |
| [#4](https://github.com/treytomes/wdos-nlp/issues/4) | Unfamiliar-sentence transcription, scoring and error classification |
| [#5](https://github.com/treytomes/wdos-nlp/issues/5) | Reference API test time-budget failure |
| [#6](https://github.com/treytomes/wdos-nlp/issues/6) | Voice/prosody comparisons and proposed formant-transition experiments |
| [#7](https://github.com/treytomes/wdos-nlp/issues/7) | Actual stage/memory profiling and justified deterministic optimization |
| [#8](https://github.com/treytomes/wdos-nlp/issues/8) | Optional physical qualification and independent platform coverage |
| [#9](https://github.com/treytomes/wdos-nlp/issues/9) | Categorized source layout and root-level test relocation |

## Migration map

| Former unchecked Phase7 task | Destination |
| --- | --- |
| Human transcription/intelligibility checks | #4 |
| Alternative voices, formant transitions and prosody comparison | #6 |
| Synthesis time and resource use | Existing elapsed/payload benchmark documented in STATUS; actual profiling/memory remainder in #7 |
| Longer speech and separate music fixture | #3 |
| Measured-bottleneck optimization with regressions | #7 |
| Physical playback evidence separate from automated samples | Existing evidence documented in STATUS/EVALUATION/NOISE-EXPERIMENT; remaining evaluation/qualification in #3/#4/#6/#8 |
| Accent/language/pronunciation/platform limitation documentation | Completed in STATUS; future observed profile evidence in #8 |

Original Phases0–6 implementation and supplied scoped listening acceptance are
documentation, not reopened tasks. Phase7 corpus creation and108-row compiled
measurement setup are also documented as completed. #5 preserves a discovered
test deviation, and #1 is reused rather than duplicated. Issue creation is not
acceptance of a behavior-changing spec or automatic issue completion.
