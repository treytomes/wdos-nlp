# Phase 13 source-review record

**Reviewed 2026-12-18 by the OpenCode agent.** This is manual source/scan
inspection, not independent human sign-off or a historical execution report.
The phase chooses its permitted **documented manual protocol** instead of an
emulator runner. It establishes predictions, witnesses and explicit unknowns;
it does not establish exact executable compatibility.

## Artifact checks

The [selected recovered scan](DOCTOR.md#artifact-and-permission-evidence) was
rechecked locally against SHA256
`c522b36a0f5166f31c60a507e49af52aa4aad92672bdfa9974c7215974ed47f4`.
Pages6/7 (CHANGE),8/9 (TESTS),9–12 (ELIZA) and14–16 (script100) were visually inspected.
The source PDF stays external to the package; temporary page renders are
developer evidence, not shipped data.

The pinned CTSS reference is `rupertl/eliza-ctss` at
`3af426b7da48224a55af682d0de1562c1af666ea`.
[The machine-readable corpus](../../tests/eliza/host/phase13-corpus.json)
records the path, byte length and SHA256 of eleven source files. In particular:

| Artifact | Bytes | SHA256 |
| --- | ---: | --- |
| `eliza/src/ELIZA/tape.100` | 6098 | `a4d216d155b49e7d3953b19b49d99a9d357df87deb38b64243b69472f5d2cf3c` |
| `eliza/src/ELIZA/eliza.mad` | 18270 | `737e99d5bb37b03686c28e159896c2eb922cf8de592eaa1f14ba0b088706e334` |
| `eliza/src/SLIP/SLIP-eliza/ymatch.mad` | 4089 | `18a87645cc1fc7f765ef9a93c9d41d53303f534ee94e9b976f5666bb7e125f96` |
| `eliza/src/SLIP/SLIP-eliza/assmbl.mad` | 2175 | `cc283c5de230db4eba27d51e676af6022d51087d889eec59a41f38e659082e86` |

`node tests/eliza/run-eliza-comparison.mjs --verify-sources` independently fetched
all eleven pinned resources and verified their sizes/hashes on this date.
That option only reads source bytes; it does not install, evaluate or run them.
The default runner is offline. Hash agreement detects drift, not accuracy of a
transcription or permission to reuse an artifact.

### Recovered listing is not the reconstruction

Scan p9 lacks the reconstruction's common declarations and `W(1)`
initialization. The reconstruction card explicitly documents those additions,
the missing SLIP implementations and build choices. These are part of the
reference identity, not changes to our engine.

There is also a script discrepancy: scan p14 records `000150`–`000190`
have the ambiguous/dangling `DON'T YOU KNOW` form. Pinned `tape.100` places it
inside PERHAPS as a fifth response; our scan-based DOCTOR deliberately has four.
Do **not** use a five-turn PERHAPS sequence to claim rotation equality.
H03 instead uses the unambiguous four-response I/FEEL decomposition.

## Capture numbering resolved

Inspection of the pinned supporting sources establishes the mapping, not
our modern responder:

1. PARTN `008750`–`008960` numbers pattern components into an array. Ordinary
   literal words become lists; numeric length markers occupy component slots.
   A word split over historical six-character storage cells is reconstructed
   as a component, not several modern word captures.
2. XMATCH `009600`–`009820` fills component lists with their matched input.
   It retains literal-matching components as well as length/wildcard components.
3. YMATCH `010240`–`010340` emits those matched component lists in pattern order.
4. ASSMBL `010410`–`010540` indexes PART from1 and inserts the referenced
   component for a numeric reassembly item. Our template numbers instead index
   only wildcard/group captures from1.

| Decomposition | Historical components | Modern captures | Mapping |
| --- | --- | --- | --- |
| `(0 IF 0)` / `(* "if" *)` | prefix1, literal IF2, suffix3 | prefix1, suffix2 | historical3 → modern2; literal2 has no capture equivalent |
| `(0 YOU FEEL 0)` / `(* "i" "feel" *)` | prefix1, YOU2, FEEL3, suffix4 | prefix1, suffix2 | historical4 → modern2, after different substitution pipelines |
| `(0 YOUR 0 (/FAMILY) 0)` / `(* "my" * (@ family) *)` | prefix1, YOUR2, gap3, family4, tail5 | prefix1, gap2, family3, tail4 | historical4 → modern3; historical5 → modern4 |
| `(0)` / `(*)` | whole input1 | whole clause1 | number1 agrees, but historical selected input need not equal a modern clause |

These examples do not establish all historical positive fixed-length matching,
class syntax, wildcard allocation or malformed-number bounds. Such features
remain **unknown or unsupported**, not implicitly covered by this mapping.
Exact HASH/encoding vectors remain Phase14, not a hidden implementation here.

## Matrix review outcomes

Locators below use the source ids and revisions in
[COMPARISON.md](COMPARISON.md) and the corpus. This record reviews all14
mechanism rows; the executable modern suite supplies36 assertions.

| Id | Source review / witness conclusion |
| --- | --- |
| C01 | Scan pp10/11 `000980`–`001060` chooses a keyword before TRY `001500`; rank and pattern success are different decisions. Exhaustion `001490` reaches NOMACH, not another candidate. Explicit ANCHOR20/LOOSE10 synthetic case below gives a reproducible conditional prediction. |
| C02 | Scan p10 `000660`–`000740` branches on period, comma and BUT depending on whether IT was selected. H06/H07 demonstrate truncation vs our all-clause ranking; not just a different punctuation list. |
| C03 | Scan p11 MATCH/TRY advances through decompositions; script I/FEEL precedes general I. H03 and synthetic MODE give independent witnesses. Modern cross-clause ordering is not certified as historical. |
| C04 | PARTN/XMATCH/YMATCH/ASSMBL establish the mapping above. Script pp14/15 IF3 and I/FEEL4 agree with it; synthetic PIVOT exposes the literal slot. |
| C05 | Scan p11 `001310`–`001440` links at transformation level; K identifies absent response-level links. H02 may yield equal words without equal placement/counter semantics. |
| C06 | K lists PRE absent from this recovered-code reconstruction, despite the paper/script200's use of it. Modern delegation is not PRE. No rewriting feature is added. |
| C07 | K lists absent keyword stack/NEWKEY. Scan pp11/12 has explicit NOMACH exits. Modern target-miss fallback must not be called NEWKEY; C07 checks it. |
| C08 | Scan pp8/10 TESTS and `000860`–`000970` substitute recognized keywords while scanning. H01/H03 specify the resulting YOU/IF components, not a capture-local reflection assumption. |
| C09 | Scan pp11/12 `001550`–`001690` stores/cycles response counters. H03 predicts four responses then wrap; modern session isolation is tested separately, not attributed to CTSS. |
| C10 | Scan p11 `001220`–`001240` collects only for selected MEMORY keyword. H05 uses actual script100 IF3/MY; COMPUTER is absent from this edition and cannot supply a script100 keyword witness. |
| C11 | Scan p9 initializes LIMIT1; p10 advances it before input processing; p11 recalls only with no keyword/LIMIT4, using POPTOP after NEWBOT storage. H08 predicts recall on input3, but leaves the stored transformation's words unknown. |
| C12 | Full scan pp14–16 and pinned tape100 inspection finds no favorite Bible verse rule. Its supplied quotation is current ORIGINAL policy, not a historical response or a personality inference. |
| C13 | K reports a possible numeric output crash/hang, not a deterministic failure for every number. Modern tests cover99,0,a long token, decimal/sign tokenization, subsequent replies and safe numeric-triggered recall. We do not reproduce a historical crash. |
| C14 | Scan p10 invokes CHANGE/NEWLST; pp6/7 show modification operations; p12 dumps revised script. Modern load/install/reset is a different editing protocol. No CTSS keyboard/terminal or modern physical UI acceptance is inferred. |

## Independently authored reference cases

H01–H08 in the corpus are new inputs, not extracted conversations. Each records
initial state, exact modern answers, **predicted** historical word sequences,
source locators and a classification. `historicalObserved` is null for every
case and the validator refuses to silently relabel predictions as observations.

| Cases | Comparison claimed |
| --- | --- |
| H01 IF, H02 HOW, H03 I/FEEL cycling, H04 MY/FAMILY | Equal **predicted word sequences** after the stated normalization; not observed CTSS output, equal state, or byte-for-byte equality |
| H05 MY plus higher IF | Equal predicted response words, different memory collection (modern1 vs historical0) |
| H06 comma, H07 period | Deliberately different predicted words due to clause truncation/selection |
| H08 four-turn memory | Different recall clock; exact historical stored words unknown until HASH vectors are independently established |

For the equality classification only, normalization uppercases ASCII,
removes modern `.`/`?` and collapses whitespace. It does **not** substitute words,
strip arbitrary punctuation, or erase state differences. The runner separately
asserts the exact unnormalized modern strings against hand-authored expectations.
No observed historical output is normalized or compared because none was run.

### Independent synthetic historical script

[phase13-synthetic.txt](../../tests/eliza/host/phase13-synthetic.txt) is newly
authored data for a future conditional engine experiment. It is **not**
script100, an imported historical script or a runtime-loaded file.
The recovered syntax is specified using the mapped components above; no parser,
interpreter or executable compatibility has been certified.

With a fresh reference process for each independent row:

| Input / retained sequence | Source-predicted words / behavior | Mechanism |
| --- | --- | --- |
| `anchor loose` | ANCHOR20 selected; its pattern fails; NOMACH at first LIMIT2 gives HMMM, not LOW | C01; E `001030`–`001060`,`001490`,NOMACH2 |
| `mode very ready` | SPECIFIC READY, using historical component4 | C03/C04 |
| `mode calm. mode very ready` | First MODE selects; period truncates; GENERAL CALM, not the later specific response | C02/C03 |
| `left pivot right` | LEFT LEFT WORD PIVOT RIGHT RIGHT; literal PIVOT is component2 | C04 |
| `source now` twice | TARGET SOURCE NOW, then NEXT SOURCE NOW via transformation-level link | C05; no PRE rewrite |
| `cycle` three times | A, B, A | C09 |

Modern C01–C09 fixtures are intentionally related but not presented as an
automatic compiler for this syntax. These predictions are conditioned on the
reviewed recovered parsing/matching behavior. Future execution must record
the synthetic file checksum and label it synthetic, never script100 evidence.

## Independent permission decisions

All links to CTSS files below are at the pinned revision; notices were inspected,
not inferred from neighboring files. This is a scope record, not legal advice.

| Artifact / author | Inspected evidence | Our use / restriction |
| --- | --- | --- |
| Recovered ELIZA listing and attached script / Joseph Weizenbaum | Scan visibly marked CC0; estate release described in ELIZAGEN and pinned CTSS README Sources and licences | Existing DOCTOR adaptation and source-established examples only; scan remains external |
| ELIZA/SLIP transcriptions / Anthony Hay and Arthur Schwarz | Pinned CTSS [README](https://github.com/rupertl/eliza-ctss/blob/3af426b7da48224a55af682d0de1562c1af666ea/README.md#sources-and-licences) attributes transcription and identifies source under CC0 | Consulted and hashed; no interpreter/library source imported |
| Missing SLIP functions / Hay, Schwarz, Rupert Lane | Same README explicitly calls reconstructed work CC0 | Evidence only; no functions ported or installed |
| Reconstruction setup/upload/runcom scripts / Lane | Same README explicitly assigns CC0 | Manual protocol cites them; none run |
| ELIZA common/init corrections / Lane reconstruction | R identifies the changes, README describes code under eliza; no separate per-hunk notice inspected | Record as reconstruction changes; no import or blanket independent license assertion |
| s709, ctss-kit and utilities / Paul Pierce, Dave Pitts, modifications by Lane | README states MIT; [ctss/LICENSE.txt](https://github.com/rupertl/eliza-ctss/blob/3af426b7da48224a55af682d0de1562c1af666ea/ctss/LICENSE.txt) contains MIT notice/copyright2024 Pierce/Pitts | Not installed; any later redistribution must preserve scoped notice; do not extend it to script200 |
| CACM paper and tape200 adaptation | README identifies paper origin; no new redistribution permission for the paper/script established here | Excluded from fixtures and reference certification |
| Later annotations, archive prose and genealogy / their respective authors | Original source CC0 does not license scholarly additions; genealogy inspected as research | Paraphrase facts and cite; no text/code imported |
| Garfinkel/published conversations | Archive's permission to publish is not our permission to reuse | No transcripts imported, sampled or used as answer keys |
| Docker automation / MarquisdeGeek | README credits contributor; no distinct notice reviewed | Excluded, not authorized or needed |
| H01–H08 and synthetic script / this project | Independently authored inputs/data; historical response basis separately cited | Test fixtures, not published human dialogue; no blanket upstream license change |

Hayward's local PDF remains git-ignored and unbundled. No source-review operation
authorizes redistribution, native app operation, personal image use or dependency
installation.

## Completion boundary

Focused validation passed36 mechanism checks,20 corpus reply/state checks and85
profile regressions per wdos evaluator, plus six evidence-refusal cases and
eleven pinned source hashes. A disposable compiled CLI package passed the36+20
checks. Packaging the actual app with its exact allowlist passed:35 selected
files,919827 bytes. The developer corpus, synthetic script and historical source
files are not runtime package dependencies. Whitespace and documentation-link
checks passed. The full `node tests/eliza/run-eliza-tests.mjs` rerun subsequently
passed, including Phase13's36+20 checks in each wdos evaluator and the existing
CLI, headless console, workbench/loading and fresh-VM image fixtures. The
disposable CLI corpus check was also separately verified by the focused runner.

Phase13's source-review/manual-protocol deliverables are complete: every matrix
claim has an identified artifact, a witness and a reason; unsupported and unknown
mechanisms remain visible. Modern tests establish our behavior only. A historical
execution report, independent human review, exact output-format certification,
universal lineage claim and Phase14 HASH implementation are **not** completed
or implied. The separately consented manual protocol remains available for an
optional empirical follow-up.
