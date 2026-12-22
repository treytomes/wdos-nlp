# Historical grounding and provenance

This project is an independently written, ELIZA-inspired learning program.
Its current rules are our conversational policy, not a transcription of DOCTOR.
Phase 1 records sources and differences; it imports no historical interpreter,
script, commentary or conversation transcript.

## Engine, script and implementation language

- **ELIZA** is the conversational engine: it decomposes input, selects rules
  and reassembles replies.
- **DOCTOR** is a conversational script associated with ELIZA's simulated
  Rogerian style. It is not the engine or a medical-advice capability.
- **MAD-SLIP** is the original implementation environment: MAD with SLIP
  list-processing facilities. It is not a swappable conversation profile.
- **Our wdos Lisp implementation** supplies its own matcher and session state.
  Future conversation profiles will share this engine; rebuilding MAD-SLIP
  itself is outside the roadmap.

Weizenbaum's original ELIZA ran on an IBM 7094 and was written in MAD-SLIP.
His 1966 paper described the algorithm and published a DOCTOR script, not the
complete interpreter source. ELIZAGEN reports recovering the source listing,
with an attached script, from his MIT archives and obtaining estate permission
for a CC0 release in 2021. See source S1 below.

Bernie Cosell independently implemented ELIZA in BBN Lisp from the paper,
without seeing Weizenbaum's source. The archive includes material from 1966,
1969 and 1972; these are not interchangeable versions of the original.
The modern combined Lisp file itself distinguishes its 1969 and 1972 engines
and scripts (S2, S5).

Later implementations form several branches, not a single compatibility chain.
ELIZAGEN describes Jeff Shrager's BASIC version as independently developed in
1973 and published in 1977, and discusses GNU Emacs Doctor and Norvig's PAIP
examples (S2). Do not infer exact ancestry where the archive expresses
uncertainty. Norvig's archived example identifies itself as 1991 code (S6).

## Pinned sources consulted

All repository links below use ELIZAGEN revision
`077a08117e24780bfba087f1986892800198effd`, inspected on 2026-12-15.
This is the research snapshot, not a runtime dependency or a claim that its
transcriptions are error-free. Updating it requires reviewing changed evidence.

| Id | Artifact | Use in this project |
| --- | --- | --- |
| S1 | [Original ELIZA page](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/original-eliza.html) | Recovery history, release evidence, memory explanation and script-version caveats |
| S2 | [ELIZA clones page](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/eliza-clones.html) | Cosell's account and later branches |
| S3 | [Unannotated MAD-SLIP transcription](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/1965_Weizenbaum_MAD-SLIP/MAD-SLIP_transcription.txt) | Direct inspection of selection, memory, matching, linking and response counters |
| S4 | [Annotated transcription, 2022-02-16](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/1965_Weizenbaum_MAD-SLIP/ELIZA_transcription_annotated_20220216.txt) | Explanatory cross-checks; comments are later scholarship, not original source |
| S5 | [Cosell 1969/1972 modern Lisp file](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/1966_Cosell_BBNLISP/coselleliza1969and1972.lisp) | Version distinction, license notices and evidence of later script mechanisms; not a porting source |
| S6 | [Archived Norvig example](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/Other_Elizas/20120310NorvigEliza.lisp) | Later educational lineage and copyright-header inspection |
| S7 | [Nolan implementation license](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/Other_Elizas/1997_Nolan_Chatbot-Eliza-1.08/LICENSE) | Demonstration that archive contents have different reuse terms |

The bibliographic reference for Weizenbaum's 1966 paper is
[DOI 10.1145/365153.365168](https://doi.org/10.1145/365153.365168).
This phase does not reproduce the paper or claim a direct comparison against
its complete text; statements about differences from it are attributed to S1/S4.

## Feature comparison and decisions

Phase13's [artifact-specific matrix and executable modern witnesses](COMPARISON.md)
refine this initial survey. They pin the CTSS reconstruction and script100,
record source-backed deductions separately from unobserved outcomes, and do
not claim an executed historical conformance test.

“Historical evidence” here means the specific artifact cited, not every ELIZA.
In S3, the printed sequence numbers identify statements even if transcription
line numbers change. S4 contains uncertain readings and should be checked
against the listing, not treated as an executable oracle.

| Feature | Our current behavior | Historical evidence | Roadmap decision |
| --- | --- | --- | --- |
| Script/engine separation | Phase 4 provides validated, session-selected ORIGINAL/Workshop profiles without global table swaps | S1 describes a separate script interpreted by ELIZA | Retain the original default; historical DOCTOR remains a separate study task |
| Keyword priority | Highest successfully matching rule across clauses; declaration order breaks ties | S3 `PLCKEY`, 001000–001060, selects a keyword while scanning input | Preserve our default; specify alternate selection semantics before adding them |
| Clause handling | `. ! ? ;` and line breaks end clauses; comma separates words and `but` remains a word | S4 lines 571–597 discusses `.`, comma and `BUT` boundaries and early clause handling | Compare with tests; do not silently change our tokenizer |
| Decomposition | Whole-clause literals, independent `*` captures and one-word groups; first acceptable clause per rule | S3 `TRY`, 001500, calls `YMATCH` and advances through decompositions | Add ordered decompositions independently; do not assume identical capture semantics |
| Reassembly | Numbered captures reflected into original templates | S3 `HIT`, 001730, calls `ASSMBL` | Keep our own bounded renderer; historical syntax needs separate mapping |
| Response rotation | Per-session, per-rule counter wraps within its template list | S3 001550–001690 maintains a reassembly counter; S4 lines 851–856 explains cycling | Preserve deterministic cycling; define counter ownership for multiple decompositions |
| Keyword linking | Data-only rule delegation now rematches original clauses with new captures, capped at16 visited rules | S3 `MATCH`, 001310–001440, handles an `=` link to another keyword | Our semantics are an adaptation, not historical equivalence-class execution; see POLICY |
| Next-keyword retry | Not implemented | S4 lines 703–708 notes the recovered listing lacks the paper's keyword stack and `NEWKEY`; S5 contains `NEWKEY` | Treat it as a separate possible extension, not a recovered-original requirement |
| Memory collection | MY may queue a topic even when FAMILY or another rule wins | S3 001220–001240 collects only when selected `KEYWRD` is `MEMORY` | Keep our default; expose collection policy explicitly if needed |
| Memory rendering | One reflected MY-suffix template | S3 001230 uses a hash of the last input word to choose a memory transformation; S4 lines 741–756 explains it | No historical hash emulation in the default; study only for a selected historical version |
| Memory recall | Immediate FIFO remains default; optional periodic-4 accepted-turn timing | S3 001120–001170 requires no keyword and `LIMIT = 4`; S4 lines 344–349 and 509–513 explains its 1..4 cycle | POLICY specifies our distinct turn/reset semantics |
| Reflection/normalization | One-pass contraction expansion and capture-local pronoun heuristics | S4 lines 180–184 and 644–645 describes keyword substitution during input scanning | Do not equate the two pipelines; document profile-specific adaptations |
| Live script editing | Phase 3 adds validated/copied installation and explicit stale-session reset, not an interactive editor | S3 `NEWLST`/`ENDPLA`, 001760–001960, supports changing/dumping script data | Keep bounded data installation; no interactive historical editor planned |
| Resource limits | 4096 scalars, 128 expanded words, 32 clauses, eight queued topics | These are our engineering contracts, not historical compatibility claims | Preserve limits; bound traces and delegation as they are added |

Trace mode and trusted-rule validation are our learning/maintainability
improvements, not features claimed for the recovered original.
The current engine is not Prolog: its independent captures do not implement
general logical-variable unification (see [GUIDE.md](GUIDE.md)).

## Per-artifact reuse evidence

This is a record of observed notices and our reuse decisions, not a blanket
license for the archive or a legal opinion.

| Artifact | Evidence observed | Decision before copying |
| --- | --- | --- |
| Original Weizenbaum listing and attached script release | S1 reports estate authorization under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) and links the release scan | No content copied in Phase1. Phase9 inspected the actual marked scan and independently encoded its pp14–16 response data; see DOCTOR for exact artifact/hash and changes |
| Unannotated transcription S3 | Source content is presented as the original listing; inspected text does not provide its own comprehensive notice | Use as research evidence; verify transcription provenance/corrections against the authorized artifact before importing |
| Later annotations S4 and web-page prose S1/S2 | These are distinct authored additions; the original listing's CC0 statement does not establish their license | Summarize factual findings and link; do not copy commentary or page prose wholesale |
| Cosell original portions of S5 | Header lines 39–43 specifies CC BY-SA 3.0 | No port or copied script; any future reuse would require attribution, share-alike and compatibility review |
| Modernization code/modifications in S5 | Header lines 45–62 provides a separate permissive permission/warranty notice | Do not apply this notice to the original portions; no code imported |
| Archived Norvig file S6 | Header records copyright 1991 Peter Norvig; that header alone does not establish reuse permission | Research only here; verify applicable upstream license before any copying |
| Nolan implementation S7 | Notice offers Perl 5 terms: GPL version 1 or later, or Artistic License | No import; do not assume these terms apply to neighboring archive files |
| Garfinkel conversation transcripts linked by S1 | S1 states reproduction is by permission of the archive and names its copyright holder | No transcript fixtures imported; archive publication permission is not our redistribution permission |
| ACM paper | S1 explicitly distinguishes the paper's ACM copyright from the source release | Cite the paper; do not treat the CC0 source release as licensing its text |

Before any future import, record artifact/path, revision or scan identifier,
author, exact notice or permission evidence, changes and required attribution.
Keep borrowed material separate from our original script. If permission or
scope is unclear, use independently written examples or obtain clarification.
Do not use our responder to manufacture “historical” expected answers.

## Phase 1 baseline and scope

[BASELINE.md](BASELINE.md) records our deterministic default conversation,
regression coverage and validation commands. It is the baseline for future
changes, not an assertion that DOCTOR would produce the same replies.

Phase1 added historical grounding and baseline tests only. Later phases added
profiles, tracing, validation, richer decomposition, delegation and recall
experiments; see [POLICY.md](POLICY.md) and [completed milestones](STATUS.md).
[DOCTOR.md](DOCTOR.md) records the opt-in adaptation of the scanned script.
No historical interpreter was executed or ported; exact historical compatibility
is not claimed. Compiled images and explicit UI reattachment have headless
coverage and a user-reported Tauri pass; see [acceptance](ACCEPTANCE.md) for scope.

Phase 7's optional `sentiment.lisp`/`panel.lisp` integration is independently
implemented modern functionality, not a historical ELIZA/DOCTOR mechanism.
It reuses the existing bundled VADER library without altering its source,
lexicons, pinned upstream revision or licensing. See VADER's
[README](../../nlp/vader/README.md), `sources.json` and `LICENSE.txt`; no historical
interpreter, script text or transcript was imported for this integration.
