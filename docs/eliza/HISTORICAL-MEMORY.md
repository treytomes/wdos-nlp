# Phase 14: historical memory experiment

**Phase14 complete within the bounded research scope (2026-12-19).**
The pure hash helpers and a separately selected finite memory-study wrapper
are implemented. The user reports passing the hash suite, memory-study suite
and finite historical-memory example inside wdos. The isolated compiled
fresh-VM image check and full ELIZA regression rerun passed. The standalone
compiled CLI memory-study suite passed102 checks; its finite example also passed.
ORIGINAL and the existing DOCTOR adaptation remain unchanged; no historical
reader, emulator, native app or personal image is operated.

## Pinned target and source evidence

The target remains Phase13's recovered1965 script100 and CTSS reconstruction,
`rupertl/eliza-ctss` at `3af426b7da48224a55af682d0de1562c1af666ea`.
See [the comparison review](COMPARISON-REVIEW.md) for artifact differences,
permissions and the unperformed historical execution protocol.

- [SLIP HASH FAP](https://github.com/rupertl/eliza-ctss/blob/3af426b7da48224a55af682d0de1562c1af666ea/eliza/src/SLIP/SLIP-fap/hash.fap),
  sequence007180–007330: 1392 bytes, SHA256
  `36be48c924e580191269a5214cb2af8fdf6e3ed09c5bd8f280a87ed6ae00e4d9`.
  FAP was consulted as evidence; its implementation was not ported.
- [Hay's HASH analysis](https://github.com/anthay/ELIZA/blob/8c8a4e96cf7d6159fef66d4ab37ded6a1755d778/doc/Eliza_part_3.md),
  revision `8c8a4e96cf7d6159fef66d4ab37ded6a1755d778`: six-character
  cells, right padding, sign-magnitude interpretation and documented arithmetic.
- [Reconstructed LETTER](https://github.com/rupertl/eliza-ctss/blob/3af426b7da48224a55af682d0de1562c1af666ea/eliza/src/SLIP/SLIP-reconstructed/letter.mad):
  cross-checks the numeric, prime and punctuation BCD categories.
- Hay's [reader code/table](https://github.com/anthay/ELIZA/blob/8c8a4e96cf7d6159fef66d4ab37ded6a1755d778/src/eliza.cpp)
  documents the Sherman7090 BCD table and Michigan prime convention. It is a
  later recreation, not the selected historical engine or our answer oracle.

No published conversation, including those quoted in the analysis, is imported
as a test. ALWAYS/HERE are standalone encoded-datum arithmetic vectors. Other
vectors are independently established powers of two and synthetic words.
Character-code facts are separately encoded; no upstream interpreter source is
copied or executed. Authorship of original HASH is uncertain; the analysis names
Weizenbaum and Sites/Kelleher as possibilities, not established authorship.

## Implemented pure API

[`experiments/slip-hash.lisp`](../../nlp/eliza/experiments/slip-hash.lisp) is explicitly required:

```lisp
(require "nlp/eliza/experiments/slip-hash.lisp")
(eliza-slip-word-cells "INVENTED")
; => ("INVENT" "ED    ")
(cdr (assq 'index (eliza-slip-memory-selection "HERE")))
; => 4
```

The encoded HERE datum is most clearly specified in octal: `#o302551256060`.

| Procedure | Contract |
| --- | --- |
| `eliza-slip-bcd-code character` | Six-bit code for supported uppercase ASCII: digits0..9, A..I17..25, J..R33..41, S..Z50..57; space48, prime12 and the documented punctuation |
| `eliza-slip-cell-datum cell` | Encode0..6 characters into one unsigned36-bit word; left-justify and right-pad with BCD spaces; empty means a blank cell |
| `eliza-slip-word-cells word` | Validate1..4096 uppercase ASCII letters/digits/prime, then copy chunks from the left in groups of six; pad only the final chunk |
| `eliza-slip-hash datum bits` | Exact unsigned36-bit datum and0..15-bit width; clear bit35, square the35-bit magnitude, shift right by35−floor(bits/2), retain the requested low bits |
| `eliza-slip-memory-selection word` | Return copied `cell`, `datum`, `magnitude`, `hash` and one-based `index` data for the final cell and a two-bit hash; never collect or recall |

Undefined characters, lowercase, arbitrary sentences, oversized words, floats,
negative host integers and widths beyond15 refuse explicitly. No transliteration
or Unicode uppercase expansion is performed. A sign-magnitude machine word is
passed as its **unsigned bit pattern**, not a negative host number.
Prefix characters are validated even if they would not be hashed.

For `"INVENTED"`, hash the cell `"ED    "`, not `"VENTED"`, not `"INVENTED"`
and not an invented zero-filled tail. A multiple-of-six word has no extra blank
cell. Continuation flags belong to the historical cell's link word, not an
additional sign bit in the encoded textual datum.

The helpers deliberately operate on **textual cells**. Encoding `"99"` as text
does not claim that LISTRD represents raw numeric input that way. Reproducing
numeric reader/output defects is outside this experiment; modern numeric safety
checks remain in Phase13. A future selected memory policy must supply the
historically processed final datum, not blindly hash the last modern input token.

## Independent arithmetic expectations

The formula is:

```text
m = datum mod 2^35
HASH = floor(m*m / 2^(35-floor(bits/2))) mod 2^bits
memory index = HASH(final textual cell,2) + 1
```

| Datum / input | Independent expectation |
| --- | --- |
| `#o214366217062` (ALWAYS) | seven-bit hash14, from the documented encoding and arithmetic |
| `#o302551256060` (HERE plus two spaces) | two-bit hash3, hence index4 |
| `2^17` | square `2^34`; two-bit hash1, one-bit hash0, three-bit hash1, fifteen-bit hash64 |
| `2^18` | square `2^36`; after shift34, value4 masks to0 for two bits |
| `2^35 + 2^17` | sign bit clears, so same hash as `2^17` |
| `2^35` | negative-zero machine bit pattern; cleared magnitude0 |
| `2^36−1` | cleared magnitude `2^35−1`; two-bit hash0 |

Exact Lisp integers avoid floating-point or signed-JavaScript-bitwise truncation.
The0-bit result is0; the FAP address-store limitation bounds supported widths
at15. These tests establish arithmetic, not full historical conversational parity.

## Implemented study and explicit selection

[`profiles/doctor-memory.lisp`](../../nlp/eliza/profiles/doctor-memory.lisp) defines copied,
validated **research-policy data**, not a registered chat personality.
[`experiments/memory-study.lisp`](../../nlp/eliza/experiments/memory-study.lisp) owns a separate
record holding that policy, an independent ordinary base session, LIMIT, a bounded
memory queue and an active/end flag. It calls the existing matcher, ordered
decomposition lookup, reassembly and rotation helpers; it does not replace
`eliza-reply` or add profile-id branches to the production engine.

```lisp
(require "nlp/eliza/profiles/doctor-memory.lisp")
(define study (make-eliza-memory-study 'doctor eliza-doctor-memory-policy))
(eliza-memory-study-reply/trace study "my notebook here")
(eliza-memory-study-reply study "table")
(eliza-memory-study-reply study "chair")
; Expected third-input recall:
; "DOES THAT HAVE ANYTHING TO DO WITH THE FACT THAT YOUR NOTEBOOK HERE"
```

This expectation follows the independently established HERE hash3/index4 and
LIMIT2,3,4 progression, not a captured responder output. The study does not appear
as `/profile doctor-memory-1965` in current Chat. This phase deliberately provides
a finite research adapter, not a second input/UI loop or an owning-loop migration.
Any current registered base with the required topic layout can be used; no branch
tests whether a base id happens to be `doctor`.

### Policy data

`eliza-memory-study-policy` validates/copies api/id/version/kind/routes/trigger/
templates/storage/miss-replies and optional deduplicate?. Kind is `slip-1965`;
storage is `rendered` or explicit `raw-replay`. Each route is
`(RAW REPLACEMENT-or-#f RANK TOPIC-or-#f)`. The table separates substitution-only
keywords from response-bearing keywords. It restores source IF3/EVERYONE2/ALWAYS1
ranking and unranked MY, rather than inheriting modern DOCTOR's adapted MY2.
All route topics are checked against the chosen base before any study exists.
Callbacks, extra fields, unknown storage/kinds, missing triggers, duplicate routes,
invalid ranks and malformed four-template/miss-reply lists refuse.
Policy-setting queries return copies; changing them does not install live edits.

### Study API

| API | Behavior |
| --- | --- |
| `make-eliza-memory-study base policy` | Explicit fresh record; checks current base, copies policy; no registry/default changes |
| `eliza-memory-study-reply study text` | One staged turn; returns a string |
| `eliza-memory-study-reply/trace study text` | Same single pass, returning the ordinary bounded trace schema with research events |
| `eliza-memory-study-settings study` | Copied policy data, no executable authority |
| `eliza-memory-study-state study` | Copied policy/base id, LIMIT, active flag, memory entries, counters and scored-turn count |
| `eliza-memory-study-reset! study` | Explicit current-base refresh and queue/counter/LIMIT reset; retains scoring enable choice |

Choices/initial-choice profiles are outside this finite adapter. A replaced base
refuses before effects and retains the existing queue until explicit reset.
Ended studies refuse future input until reset. All input/scoring/hash/match/
reassembly work uses staged memory and copied response counters; commit happens
once after a string response is accepted. Refusal leaves LIMIT, queue, counters
and accumulated scores unchanged. Private global tampering remains unsupported.

## Selected artifact's implemented memory contract

The source-established behavior is separate from current FIFO/periodic policies:

1. Historical keyword selection/substitution occurs first. Collection happens
   **only if selected KEYWRD equals MEMORY**, whose script100 value is MY.
   A matching MY phrase losing to IF must not collect.
2. Before ordinary response matching, select one of four memory transformations
   using HASH of **BOT(INPUT)**, the final processed storage cell, plus1.
3. All four script100 decompositions are `(0 YOUR 0)`. They render suffix
   component3 into, respectively:
   - `LETS DISCUSS FURTHER WHY YOUR ...`
   - `EARLIER YOU SAID YOUR ...`
   - `BUT YOUR ...`
   - `DOES THAT HAVE ANYTHING TO DO WITH THE FACT THAT YOUR ...`
4. Rendered memory is appended with NEWBOT and consumed oldest-first with POPTOP.
   It is not a random response rotation or a later raw-input replay.
5. Recall requires **no selected keyword** and LIMIT4. Failed decomposition of
   a selected keyword is not the same as no keyword.

This contract comes from ELIZA MAD001220–001240 and001120–001170 and script100.
The study scans raw keywords once, substitutes into a separate processed-word
list without cascading, and selects a keyword before decomposition. Period,
comma and BUT discard a preceding keywordless segment or truncate after a
selected keyword. Only the selected topic's ordered decompositions participate
in response matching; a selected-topic miss uses the policy's LIMIT-indexed
NOMACH reply, not another keyword or a queued memory.

When selected MY is the memory trigger, hash the last processed textual cell
and render the chosen prefix with the full suffix following processed YOUR.
This retains prefix-before-family material in memory rather than using the
modern DOCTOR family template's shortened suffix. Response matching/ordinary
wording still uses the existing base's raw patterns and capture reflection:
that is a **documented adaptation**, not an exact recovered interpreter.
Actual transformation-level equivalence links, full DLIST parsing, historical
fixed-length matching and original typewriter output remain outside this wrapper.

## Implemented LIMIT and input boundaries

ELIZA MAD initializes LIMIT to1, then increments it in START immediately after
reading input, wrapping5 to1. First ordinary inputs therefore encounter2,3,4,1;
the first potential state4 recall is **the third input**, not our fourth accepted
turn. The increment precedes the empty-input termination test and `+`/`*` edit
dispatch. Those control inputs therefore cannot be modeled as automatically
clock-neutral. Historical blank input enters ENDPLA rather than our blank reply.

The wrapper implements that1..4 clock independently of the base session's
accepted-turn field. Exact `"+"` and `"*"` inputs simulate only the clock/control
boundary, do not score/rotate/collect, and **do not execute script edits**.
Leading control commands with payload refuse. Empty/whitespace input advances
LIMIT then ends the study, returning the base farewell; it does not dump/write
a script. Unlike ordinary Chat, `bye` is just study input, not automatic termination.
Punctuation-only nonempty input is a fallback turn, not an empty ENDPLA boundary.

The textual subset preflights the **whole** input, including discarded suffixes:
4096 ASCII scalars,128 tokens and32 period/comma/BUT boundaries. ASCII letters
are uppercased; apostrophes remain word characters; other ASCII punctuation is
treated as separators except period/comma boundaries. Non-ASCII/control data and
numeric-only words refuse without clock or score effects. These are deliberate
engineering refusals rather than reproducing LISTRD numeric/output defects.
No historical malformed-input behavior is guessed. Existing modern `periodic-4`
and its blank/quit/refusal eligibility remain unchanged.

### Queue and resource deviations

The historical unbounded list is replaced by **eight entries**, each at most8192
scalars; returned responses are also capped at8192 before commit. Overflow evicts oldest first. Historical-style duplicate retention is
the default; deduplicate? may explicitly request the modern deduplication
experiment. Rendered mode retains only a completed topic, its storage kind and
the chosen index, not the whole original input. Reset drops this owned queue,
but is not secure erasure and cannot revoke copies already returned to a caller.
These ordinary data records contain no ports, input leases or image/device handles.

## Single-pass trace, scoring and recovery

Research events `study-policy`, `study-keyword`, `study-clock`, `study-hash` and
`study-replay` are accepted by the existing trace checker/painters. The same128-event,
16384-character/4096-node limits apply; compact final reply routing survives
detail truncation. They show the actual hash cell/datum/magnitude/index, selected
keyword, storage choice and clock boundary, not invented reasoning.
Copying/reflowing a returned trace never calls the responder/scorer again.

Optional VADER is separate:

```lisp
(require "nlp/eliza/integrations/memory-study-sentiment.lisp")
(eliza-memory-study-enable-sentiment! study)
(eliza-memory-study-sentiment-stats study)
```

It remains wording observation, not memory selection or diagnosis. Each accepted
nonempty/noncontrol incoming text is scored once before conversation commit,
including an input triggering memory recall. **Recalled content is never
rescored.** Raw replay also skips collection and scoring of the remembered text.
Explicitly requiring the adapter loads VADER quietly; only enabling it starts
future input scoring. It is not a boot/chat import.
The pure study has no pending input/frame/network read, so there is no additional
physical Continue/Abort interaction to certify. Injected scoring/render failures
exercise staged cleanup; fresh-VM image fixtures cover data identity, counters,
LIMIT, memory, trace and the retained scorer closure. The image fixture passed
both separately and as part of the full regression run.

## Rendered topics versus explicit raw replay

Changing a copied policy's `storage` to `raw-replay` selects a **different
research mode**. It retains the complete original text, including material the
first keyword scan later ignores. At recall it re-scans/re-matches that input,
using the base response's next rotation, but never recursively queues it or
scores it again. Raw text is data, never read/evaluated as Lisp.

For `my notebook here`, `table`, `chair`, the predicted third responses are:

- rendered: `DOES THAT HAVE ANYTHING TO DO WITH THE FACT THAT YOUR NOTEBOOK HERE`;
- raw replay: `Why do you say your notebook here?`.

The first is a frozen selected memory transformation. The second deliberately
performs reassembly again and advances the MY response counter. It can therefore
produce different wording and retains more personal text; this must stay explicit.
Neither mode is silently adopted by current Chat or ordinary profile sessions.

Nolan's pinned
[Chatbot::Eliza1.08](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/Other_Elizas/1997_Nolan_Chatbot-Eliza-1.08/lib/Chatbot/Eliza.pm)
provides the comparison evidence, not a port: transform lines699–705 preprocess
and punctuation-normalize its string; lines811–883 describe/store eligible user
strings, shift oldest, and call transform recursively with a memory flag.
It uses specially marked memory reassembly lists and its own eligibility/
likelihood/capacity rules. Our raw mode instead keeps original text, uses the same
base reassemblies and the study's LIMIT gate. Those differences are intentional;
the finite comparison is **not Nolan compatibility certification**. No Nolan
code, script or published bot-to-bot conversation is imported.

## Validation and remaining work

From the project root:

```sh
node tests/eliza/run-eliza-memory-tests.mjs
node tests/eliza/host/memory-study-images.mjs
node ../wdos/bin/wdos.mjs nlp/eliza/example.lisp historical-memory
```

The focused runner supports both actual wdos evaluators, the compiled
CLI/finite example in a disposable source package, and fresh-VM images with an
in-memory home. It never operates a personal image or historical emulator.
The full ELIZA runner also includes the new study suite and image fixture.
All new imports are quiet; the experiment is not a startup/app-package dependency.

**2026-12-19:**51 SLIP helper checks and85 profile checks passed in each actual
wdos evaluator; the compiled CLI helper suite passed51 checks. Package boundary/
documentation-link and whitespace checks passed. The full historical memory
policy, actual CTSS execution and physical interaction are not certified.
The subsequent full `node tests/eliza/run-eliza-tests.mjs` rerun also passed,
including the51 helper checks asserted in each evaluator and existing Phase13,
CLI, headless console, workbench/loading and fresh-VM image fixtures.

### Acceptance coverage

- Four independently specified memory selections; third-input LIMIT4 recall;
  fallback rotation unaffected by recall.
- Selected-keyword collection vs nonwinning MY; boundary truncation, ordered
  decompositions and selected-keyword misses retaining memory.
- Control/end/reset boundaries; malformed/oversized/numeric/non-ASCII refusal;
  stale-base refusal and explicit new-version reset.
- Copied policy/state, independent studies, eight-entry eviction and explicit
  duplicate/deduplicate modes.
- Trace/plain response and state parity; scorer count; presentation without
  reevaluation; injected scoring/render refusals before commit.
- Rendered vs raw retention/reassembly, no raw replay recollection.
- Compiled fresh-VM image types/aliases, base-profile identity, LIMIT/hash/queue,
  counters/scorer/trace and raw replay after restore.

**Current evidence:** the user reports passing `tests/slip-hash.lisp`,
`tests/memory-study.lisp` and `examples/historical-memory.lisp` inside wdos.
The agent's isolated compiled fresh-VM image check passed record/alias identity,
base-profile identity, restored LIMIT/hash/queue/counters, VADER scoring counts,
trace copies and raw replay. The full regression rerun passed both wdos evaluators'
study suites, existing CLI/console/workbench/loading checks and fresh-VM images.
The standalone compiled CLI study suite passed102 checks; the finite comparison
confirmed immediate FIFO, periodic-4, third-input LIMIT4 recall and explicit raw
replay wording/counter differences.
No historical emulator or personal image was used; broader physical acceptance
is not inferred.
