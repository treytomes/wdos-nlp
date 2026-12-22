# Phase 13: artifact-specific behavioral comparison

**Source-review/manual-protocol implementation, 2026-12-18.** This is a source-backed comparison, not an
executed historical conformance report. The modern witnesses are executable;
historical outcomes below are deductions from the named sources or explicitly
unknown. Neither wdos evaluator is the historical reference.

[The source-review record](COMPARISON-REVIEW.md) resolves component numbering,
records scan/reconstruction discrepancies, gives independent synthetic cases
and per-artifact permissions. Phase13 is complete within that documented
source-review scope, **not** as an executed historical conformance report.

## Reference identity

The primary executable reference is **Rupert Lane's ELIZA MAD/SLIP CTSS
reconstruction**, revision `3af426b7da48224a55af682d0de1562c1af666ea`,
with **`.TAPE. 100`**, not `.TAPE. 200`.

Sources, inspected at that revision:

- **T:** [SCRIPTS.md](https://github.com/rupertl/eliza-ctss/blob/3af426b7da48224a55af682d0de1562c1af666ea/SCRIPTS.md):
  100 accompanies the recovered listing; 200 comes from the later CACM paper.
- **K:** [KNOWN-ISSUES.md](https://github.com/rupertl/eliza-ctss/blob/3af426b7da48224a55af682d0de1562c1af666ea/KNOWN-ISSUES.md):
  numeric-output failure, missing PRE/NEWKEY and reassembly-level links.
- **R:** [RECONSTRUCTION-CARD.md](https://github.com/rupertl/eliza-ctss/blob/3af426b7da48224a55af682d0de1562c1af666ea/RECONSTRUCTION-CARD.md):
  distinguishes recovered code from reconstructed supporting functions.
- **M:** [MAD-SLIP transcription](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/1965_Weizenbaum_MAD-SLIP/MAD-SLIP_transcription.txt),
  ELIZAGEN revision `077a08117e24780bfba087f1986892800198effd`.
  Sequence numbers below refer to **ELIZA MAD**, not CHANGE MAD.

This is not the unmodified recovered executable. R records new SLIP
`bcdit`, `inlstl`, and `letter` implementations, transcription corrections,
the handwritten SLIP insertion, build/module choices, the large CTSS loader,
and ELIZA's added common declarations and initialization of `W(1)`.
A future run must record the normal or alternative SLIP build: the alternative
uses FAP duplicates, so build identity matters.

No reference binaries, scripts, emulators or dependencies are bundled or
executed here. Source-backed statements do not certify a hardware/OS experience.

## How to read the matrix

**Shared mechanism** means only the stated operation is common—not identical
scripts, outputs or state. **Difference** is intentional modern behavior.
**Unsupported** identifies a missing mechanism in a named implementation.
**Reference bug** is a source-reported defect, not an observed crash here.
**Unknown** is a missing comparison, not a passing test.

Witness ids refer to [the hand-authored suite](../../tests/eliza/comparison.lisp).
Synthetic `p13-*` profiles are temporary modern test data; they are **not**
transcribed historical scripts. They never replace ORIGINAL or DOCTOR.

| Layer / witness | Modern source-established expectation | Historical evidence / expectation | Classification |
| --- | --- | --- | --- |
| Engine C01: ranking | On `anchor loose`, the high rule requiring `anchor tight` fails; lower successful `loose` wins | M 000980–001100 selects a keyword before 001500 tests decomposition. The independently specified synthetic ANCHOR20/LOOSE10 predicts NOMACH2/HMMM on a fresh process, not LOW; execution unperformed | Difference; source-predicted mechanism/words |
| Engine C02: clause boundaries | `I feel calm, but I am ready` is one clause; a period makes two | M 000660–000740 treats period, comma and BUT as boundaries; it drops a preceding segment before a keyword or truncates after one. Not equivalent to testing every modern clause | Difference |
| Engine C03: decomposition order | First acceptable declaration within a topic wins, even if a later clause matches a more specific declaration | M MATCH/TRY 001300–001500 walks decompositions of the selected keyword | Shared ordered search; cross-clause equivalence unknown |
| Engine C04: capture numbering | Literals consume without capturing; wildcard/group captures alone are numbered | Reviewed PARTN/XMATCH/YMATCH/ASSMBL retain literal components. `(0 IF 0)` suffix3 maps to modern2; literal IF2 has no capture equivalent. See review mapping and synthetic PIVOT case | Difference; mapping established for specified forms |
| Engine C05: links | A response-level delegate rematches original clauses, uses target rotation and does not rewrite text | M 001310–001440 implements transformation-level `=` links. K explicitly says reassembly-level links are missing | Difference; modern placement unsupported in reference |
| Engine C06: PRE | No preliminary text rewrite; delegated target sees `how now`, not rewritten text | K lists PRE as missing in recovered-code reconstruction; paper/script200 expects it | Unsupported in both compared engines; not proof of paper parity |
| Engine C07: NEWKEY | Target miss falls back, never selects a lower candidate | K lists missing keyword stack/NEWKEY; M exhaustion goes to NOMACH | Unsupported in both; failure presentation differs |
| Engine C08: reflection | `I am near you` reflects to `you are near me` in one capture-local pass | M 000860–000970 applies TESTS and keyword substitution during scanning, before reassembly. H01/H03 map I→YOU before matching in script100 | Different pipeline; H01/H03 have equal predicted response words, not general equivalence |
| Engine C09: rotation | Two responses cycle A, B, A; a separate session starts A | M 001550–001690 stores and advances a reassembly counter | Shared cycling; session isolation is modern, not historical evidence |
| Engine C10: memory collection | `computer my notebook` answers COMPUTER but still collects MY; H05 verifies DOCTOR collecting MY despite IF winning | M 001220–001240 collects only when selected keyword equals MEMORY. H05 uses actual script100 IF3/MY; COMPUTER is not a script100 keyword | Difference |
| Engine C11: memory selection/recall | ORIGINAL renders one topic and recalls FIFO on the next unmatched eligible turn | M 001230 selects one of four transformations by HASH; 001130 gates recall on LIMIT=4 with no keyword; 000120/000510–000520 initializes/advances LIMIT | Difference; exact HASH vectors deferred to Phase14 |
| Script C12: authored response | ORIGINAL answers a favorite Bible verse request with the supplied Deuteronomy quotation | No asserted corresponding script100 rule or response; ORIGINAL is independently authored | Modern policy, not historical equivalence |
| Engine C13: numeric robustness | `I feel 99` renders `99` safely; `3.14` splits at the period | K reports numeric input *may* crash/hang on output; it does not establish that every numeric input fails | Reference bug; modern deliberate robustness |
| Presentation C14: editing | Explicit validation/install/reset; loading tables alone never changes a live session | M 000550–000590 invokes CHANGE with `+` or inserts with `*`; 001810–001960 dumps script. Modern authoring is not that command interface | Difference; physical interaction unknown |

Modern expectations come from [POLICY.md](POLICY.md), the isolated
[ORIGINAL tables](../../nlp/eliza/profiles/original.lisp), [authoring workflow](AUTHORING.md)
and bounded tokenizer/matcher contracts in `core/matcher.lisp`.
The executable suite asserts modern behavior only. It must not produce
historical answer keys by calling our responder.

## Reproduce the modern witnesses

From the `lisp-wdos` project root:

```sh
node tests/eliza/run-eliza-comparison.mjs
node tests/eliza/run-eliza-comparison.mjs --verify-sources
```

The default focused runner is offline; `--verify-sources` explicitly performs
read-only size/SHA256 verification of eleven pinned files, not an installation.
The focused runner uses fresh in-memory roots in the reference and compiled
**wdos** evaluators; it loads the suite as a virtual file, not a giant prompt.
Both imports are quiet, and the tests restore the profile registry on all exits.
No VADER, chat/composer input owner, personal image or native device is used.
The full ELIZA runner also includes these witnesses.

**2026-12-18 focused evidence:** the runner passed36 mechanism checks,20 corpus
reply/state checks and85 profile checks in each wdos evaluator; six evidence
schema refusal tests and all eleven source hashes passed. The root compiled CLI
comparison entry passed36 checks; the isolated CLI package also passed all20
corpus checks. Package boundaries/document links passed.
These results are modern headless evidence only; no historical outcomes were
observed. The earlier initial-tranche full `node tests/eliza/run-eliza-tests.mjs` rerun
completed successfully, including both evaluators, CLI, headless console,
workbench/loading and fresh-VM image checks. The current full runner invokes the
complete focused evidence/corpus checks and reports their counts explicitly.

## Manual historical protocol (not performed)

1. Obtain explicit permission for any emulator/dependency setup or reference
   execution. Current implementation authorization does not authorize those.
2. In a separate disposable environment, record the pinned CTSS repository,
   script100 file checksum, emulator/CTSS versions, normal/alternative SLIP
   build, all local changes and a clean start. Never mount the personal home.
3. Before each independent case, restart with script100. Preserve state only
   for the specified rotation or memory sequence.
4. For C01/C03/C04 use the separately labeled
   [independent synthetic script and reviewed mapping](COMPARISON-REVIEW.md).
   Record its checksum and any parsing corrections. Never label this file as
   script100 or count its results as script100 dialogue compatibility.
5. For script100 cases, record the recognized keyword, selected decomposition,
   substitution, reassembly index and memory/LIMIT state where observable.
   If instrumentation is needed, record the patch separately. Record raw output
   before display-only normalization; never hide differences by normalizing words.
6. Check C02 with comma, BUT and period variants; C09 with three identical inputs;
   C10/C11 with the indicated matched input followed by neutral inputs. Establish
   the source-established script100 cases H01–H08 and their recorded priorities.
   All predicted historical word sequences are in the
   [corpus](../../tests/eliza/host/phase13-corpus.json); H08 has explicit unknowns.
7. Do **not** run the source-reported numeric crash as a fidelity requirement.
   C13 is a modern safety regression. Optional destructive reference investigation
   requires separate consent and a bounded external timeout.
8. Keep observed output separate from source-predicted behavior. Record unknown,
   unsupported, reference defect and deliberate modern difference independently.
   A paper/script200 experiment gets a separate report, never script100 credit.

A result record should contain: witness id, artifact/revision/script/checksum,
build/reconstruction changes, initial state, exact inputs, independently predicted
mechanism (or unknown), observed output/state, classification, evidence locator
and reviewer/date. No exact historical output has yet been recorded in this phase.

## Permissions and lineage

The recovered listing/script release, transcription, reconstructed SLIP/code,
annotations, ACM script200/paper and published transcripts are distinct artifacts.
See [HISTORY.md](HISTORY.md#per-artifact-reuse-evidence) and
[DOCTOR.md](DOCTOR.md) for the scoped source-release evidence.
The reconstruction card describes authorship, not a blanket license grant.
The [per-artifact permission record](COMPARISON-REVIEW.md) distinguishes
the explicitly CC0 reconstructed work, scoped MIT components and excluded
paper/script/transcript material. No interpreter or emulator is imported.
All witness inputs and synthetic rules are independently authored; no published
conversation is used as a fixture. Hayward's local PDF remains unbundled.

The [genealogy study](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/genealogy/paper/ELIZAGen/elizagen.tex)
is a hypothesis aid, not proof of descent or authorship. Its non-chatbot control
clustered among ELIZAs: common structural traits alone cannot identify a
conversation engine. No compatibility or ancestry is inferred from that tree.

## Optional empirical follow-up (not Phase13 implementation credit)

Execute and record the manual protocol only if separately authorized. Compare
observed CTSS bytes/state against the independent predictions, preserving raw
output before explicitly labeled word normalization. Independent human review
and exact physical terminal/output certification remain unperformed. HASH
vectors and exact historical memory are Phase14. Modern test success alone
does not establish historical compatibility; completion here is the reviewed
matrix, corpus, permissions record and permitted manual-protocol deliverable.
