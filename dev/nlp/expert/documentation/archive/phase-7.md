# Phase 7 — frozen parity contract and differential corpus

**Contract milestone implemented 2026-12-17.** This defines auditable parity;
it does **not** claim whole micro-expert parity, complete logic programming,
later session/service/notebook/editor implementation, or physical acceptance.
No inference definition, indexing policy, compiler, runtime, production budget,
earlier expectation or original checkout was changed.

## Normative inputs and evidence

| Input | Pin / authority |
| --- | --- |
| micro-expert application | `274dda965bd1fdadc7274c6241abef9d8d3267a8` |
| Owner-authorized Lisp engine | `9af692cc77d756cd12ad51c3f05708090f0cb6ed` |
| Existing delivered expert package | `8cf736a`; 157 committed inputs preserved byte-exact except the explicitly editable package README/TODO |
| MiniScript reference | Installed **C++ MiniScript 2.0.0**, SHA-256 `62d64cb4bde00dea84c0114156b5db90a05744a9aaca8e94f9da5b61198b84f7` |
| Redistribution | Pinned micro-expert root MIT notice, copyright 2026 Trey Tomes; complete notice in `dev/nlp/expert/phase7-reference/NOTICE.md` |
| Existing independent oracles | Family hashes, `expected.json`, source inventory, Pharo captures and all G4 vectors/policy remain unchanged |

The executable's own version also reports “C++ (goto) version, built Oct 22
2026 14:46:15.” It is not a C#/Pharo reference. The binary, source modules,
original test/document/data/service/extension blobs and the imported standard
`json.ms` library have recorded hashes. Nothing downloads or builds a dependency.

### Durable artifacts

All `dev/nlp/expert/` paths below are repository-relative.

| Artifact | Meaning |
| --- | --- |
| `phase7-inventory.json` | **102 pinned blobs**, **610 static source declarations**, **1,660 static original test sites** (1,644 MiniScript +16 extension tests), four pinned gitlinks |
| `nlp/expert/docs/parity-matrix.json` | Hand-authored **55 feature rows**, 12 explicit decisions, target APIs/hosts/phases, shared positive/refusal/lifecycle/regression witness profiles |
| `nlp/expert/docs/parity-matrix.md` | Readable generated feature → source → witness matrix and decision register |
| `phase7-witness-map.json` | Every extracted original test site has many-to-many feature ownership, exact filename/line and actual invocation evidence where available |
| `phase7-reference.json`, `phase7-reference/*.stdout` | **755 original MiniScript checks** and **9 original fake-controller/file tests**, with exact records/completion summaries, raw captures and hashes |
| `phase7-corpus.json` | **24 manually derived finite semantic cases**, authored independently of either engine's output |
| `phase7-differential.json` | Actual C++ reference and both wdos VM results, driver/corpus/runtime hashes; **20 equal cases, four explicitly decided deviations** |
| `phase7-preserved.json` | SHA-256 preservation manifest for the 157 earlier committed expert files, including original fixtures/tests/tooling/docs/Pharo/G4 evidence |

Static sites are not dynamic assertion totals or branch coverage. Every site
being assigned means **traceability**, not that every assertion has been ported
or semantically checked. Dynamic names in loops remain unknown/null in the
static inventory rather than acquiring guessed expected values.

## Matrix status and witness ownership

The matrix's *status* and *target state* are independent:

| Target state | Rows |
| --- | ---: |
| Existing scoped capability | 20 |
| Deferred target capability | 34 |
| Shared open-query limitation | 1 |

Status labels: **12 implemented**, **5 intentional-enhancement**,
**23 deferred**, **14 host-adaptation**, **1 reference-defect**.
A deferred host adaptation is not implemented. “Intentional enhancement”
means an explicitly retained extra capability/hardening decision; it does not
mean every observable result is better or compatible.

Each row identifies pinned source/test files, target API or required adapter,
host and responsible phase. Its shared profile supplies admission, refusal,
reset/replacement and regression controls; original suite and corpus references
provide feature-specific evidence. Profile controls are shared lifecycle
infrastructure, **not** assertions that a generic test proves every feature.
Future profiles state the four required witness classes, not passed fixtures.

The inventory covers top-level implemented source/test/document contracts.
The `src/cli`, `src/repl`, `src/logging` and `vscode-miniscript` gitlinks are
pinned but their internal source/tests are **not inventoried or executed**.
The knowledge extension's highlighting/settings have static implementation
evidence but no dedicated pinned tests for every affordance. Historical README
totals and project coverage percentages are not current acceptance oracles.

## Original reference execution

`capture-phase7-reference.mjs` deliberately does **not** invoke `micro-expert.sh`
or import `test/run.ms`. That runner imports dotenv, session/notebook, API and
service declarations before selecting cases; a filter is not isolation.

The audited driver uses the original `.run` seams and unchanged case bodies.
It imports only triples, rule, knowledge, temporal, domain, rules/facts/schema,
mermaid, Rete and the original harness. The source archives, private dummy `.env`,
working directory, HOME, filesystem probes and captures are under
`/tmp/opencode/expert-phase7-reference-*`. Environment/import paths are explicit;
stdin is EOF; each suite has **30s/1MiB**, with no credential/service/UI/import
side effects. No transport is needed or reachable through this pure allowlist.

| Original suite | Executed checks |
| --- | ---: |
| display | 71/71 |
| knowledge | 154/154 |
| proofs | 95/95 |
| absence | 34/34 |
| recursion | 13/13 |
| relations | 104/104 |
| temporal | 79/79 |
| schema | 54/54 |
| mermaid | 49/49 |
| rete | 92/92 |
| domain | 10/10 |
| **MiniScript subset total** | **755/755** |

The source harness's `##TEST` records and exactly one positive `##END` are
required, with zero failed/skipped and matching record counts. An unhandled
MiniScript runtime error can exit zero: it is **not** a passed test.
Original suites include some host-clock invariant smoke checks; the new
semantic corpus instead pins **2026-12-16**. Neither is a universal timezone test.

The two original JavaScript suites `kbnb-file.test.js` and `kbnb.test.js`
pass **9/9**, zero failures/skips. They exercise the original file serializer
and fake VS Code/controller/engine, not an editor launch. Raw TAP includes
variable timings; recapture checks exact counts, not duration-byte equality.

**Unexecuted:** full `test/run.ms`, original session/options/service/provider/
notebook suites outside the pure subset, `kbnb-session.test.js`'s real-process
tests, submodule suites, live HTTP, browser/Tauri/editor and physical rendering.
The full import/dependency graph was not audited for safe execution; no
dependency availability or successful full run is inferred. All relevant
top-level source/test hashes and required cases remain visible for later phases.
The original 49 diagram checks are **reference evidence**, not a target diagram
implementation. The same distinction applies to the nine extension checks.

Final reference captures: `/tmp/opencode/expert-phase7-reference-DJLfPA`;
an earlier successful capture at `expert-phase7-reference-qgwOgD` remains separate.

## Differential subset and explicit semantic decisions

The original finite corpus uses unrelated small facts/rules, not rewritten
family data. Expectations were manually derived from pinned source/test
contracts. Reference expectations are never filled from the Lisp engine;
the runner has **no expectation-update switch**.

Every target case runs in a fresh memory-only actual VM using `vm-host.mjs`,
the real `/home/nlp/expert` package and production runtime libraries. Each
case gets the existing **90s/1MiB** parent bound and unchanged compiled
transcript deadline. Reference cases have **5s/64KiB**, pinned pure imports
and EOF. Heavy work is sequential. No persistent home, peer application,
live transport, compiler edit or increased evaluator/per-case budget is used.

Normalization is only a **distinct selected-variable answer set** with sorted
scalar rows; ground success/failure, reader refusal and end markers are exact.
It does not hide type differences, infer discovery order, merge confidence/
provenance, certify all proof branches, or compare rendered report bytes.
Corpus cases and matrix rows name those exclusions.
For forward cases the reference queries its retained fact-only closure; the
target uses its public domain query with rules retained after explicit inference.
These are public answer observations, **not** a private Rete-graph differential.
Actual forward derivation/retraction/negation has separate existing both-VM
`test-forward-chaining.lisp` and `test-domain-forward.lisp` witnesses, repeated
in the full regression below.

Both actual VMs and C++ reference pass **24/24** independent expectations.
These four observations deliberately differ:

| Cases | Reference | Current target | Explicit decision |
| --- | --- | --- | --- |
| C11/C12 | Zero/10%-support answers remain answers | CF threshold prunes them | D01: preserve signed CF API; future opt-in reference weak-answer policy must not conflate reporting floor with threshold/consensus |
| C16 | Forward not-rule skipped, no answer | Supported explicit snapshot-negation conclusion | D06: retain stronger bounded negation; do not weaken engine or auto-run on admission |
| C20 | Fractional precision truncates and returns 1.3 | Unsupported precision has no value | D07: owner-approved G4-D1 unchanged |

The **open-symmetry finding is not a differential match to mathematical
completeness**: C13's fully open query finds one stated direction in **both**
backward engines, although C24 proves the reverse ground query and C23's
explicit forward closure contains both directions. This independently
exposes the visited-guard limitation described in original `test/rete.ms:515–529`.
D05 names it as a reference defect **shared by the present target**, with a
separate later adapter requirement; no new tabling or silent forward fallback
was introduced. Ordinary finite recursive C14 still returns all three pairs.

Other settled decisions:

- **D02:** exact annotated claim sidecars are not triple-store/fully annotated
  solution parity; exact retraction, confidence-distinct/service answers,
  correction and undo need owned session claims/history in Phases8/9/12.
- **D03:** literal inclusive moments and numeric half-open intervals are separate
  axes. Support windows/intersection/hull/union, calls/place clocks and
  conclusion `@variable` require Phase9 vectors; no epsilon or invented windows.
- **D04:** legacy list/agenda/indexing order remains unchanged. Logical arrival
  order belongs to a future ordered session view, not an engine reorder.
- **D08/D09:** strict bounded canonical readers/writers, refusal of unsupported
  pipe/variable-predicate/nested-call conveniences, domain binding equality
  versus legacy comparison equality, and signed CF/OAV/aggregates remain explicit.
- **D10/D11/D12:** singleton ownership, prevalidation versus non-transactional
  commits/saves, scoped reset/rebuild, proof/report presentation adaptation,
  and explicit offline/network/editor authority remain separate contracts.

See the generated decision register for exact witnesses, responsible phases,
and ownership. **No new owner decision is needed to freeze Phase7.** Later
policy/session/completeness/live-host changes require their own design and
authorization; the existing G4 owner decision is not reopened.

Differential capture: `/tmp/opencode/expert-phase7-differential-bfPFwY`.
Its corpus SHA-256 is
`08725eabcaed05de3fa3542de06fded2cdb6239a597d04be342ce5f482248829`.

### Development failures retained, not parity failures

Initial scaffold attempts failed closed: missing harness import path, wrong
source-versus-test temporal import order, missing writer helper, a transcript
prompt-prefix mismatch and an incorrectly parenthesized multiline MiniScript
input. None reached an accepted summary or changed original expectations.
An initial assumed extra Lisp open-symmetry answer was corrected by inspecting
both engines' visited guards and adding separate ground/forward logical witnesses;
no engine was modified to make the assumption pass.

An initial driver putting 24 fresh VMs in one child hit the **whole-child 90s**
deadline in compiled mode after reference24 passed. The final driver isolates
**one case per child** under that same bound, rather than raising a budget or
retrying automatically. A separate erroneous background harness timeout of1s
terminated orchestration; that is not an engine test result. These failed attempts
are not reported as performance measurements or passed corpus runs.

## Reproduction and validation

From the lisp-wdos repository root, with adjacent runtime or `WDOS_ROOT`:

```sh
node dev/nlp/expert/check-phase7.mjs
node dev/nlp/expert/render-phase7.mjs
node dev/nlp/expert/inventory-phase7.mjs
node dev/nlp/expert/capture-phase7-reference.mjs
node dev/nlp/expert/differential-phase7.mjs
node dev/nlp/expert/differential-phase7.mjs --vm compiled --case P7-C16
node dev/nlp/expert/validate-indexing.mjs
```

- `check-phase7` is **source-free**: validates schemas/IDs, all source/test
  references and target test names, raw reference completion/records/SHA,
  differential expectations/decisions, both VM evidence and preserved earlier
  hashes. It does not claim to reexecute engines.
- `render-phase7` checks deterministic Markdown and witness-map drift.
- `inventory-phase7` requires only the pinned micro-expert Git objects and
  validates static inventory equality. No source file is executed.
- Reference capture/differential need the already installed exact binary;
  `MICRO_EXPERT_ROOT` and `MINISCRIPT_EXE_PATH` may select proven locations.
  Binary SHA mismatch, unknown selections, zero/missing summaries, unexpected
  stderr or runtime errors refuse. Missing dependencies are blockers, not
  reasons to bootstrap or use the original personal `.env`.
- The optional `--write` on **new inventory/reference/view** tools freezes
  only new artifacts; it is maintainer review, not oracle regeneration.
  Existing family/Pharo/G4/source expectations have no Phase7 update path.

The explicit unchanged full catalog passes **7,020/7,020 checks /70 isolated runs**
at `/tmp/opencode/expert-index-validation-j9vWmm`, status0, empty stderr,
wall392285ms, with **131 functional/tool/runtime SHA inputs unchanged** before
and after. All752 mapped original source assertions per VM, G1's672,
G4's960, G2's50+121, indexing120, compiled CLI14/G3failure12 and both
headless console16 checks remain. This is one explicit run, without retries.
Phase7's
24-case differential is separate, not silently added to that total. G1/G2/G3/G4
and the20 finite benchmarks retain their earlier documented scopes. The
physical Phase5 acceptance card remains **unexecuted**.

Separate source-free static acceptance at
`/tmp/opencode/expert-phase7-source-free-rytwvlmt` passes `check-phase7` and
`render-phase7` with deliberately absent reference/binary overrides; this is
not a new full-engine staged run. Seven new Node tools pass syntax, seven
invalid selections refuse before execution, pinned inventory/generated views/
preserved-input audits and scoped whitespace pass. No original fixture,
source checkout, root index README, unrelated working-tree edit, compiler,
runtime, Git staging or commit was changed.

## Later closure requirements

Phase8 must turn deferred session/dispatcher/options/asking/ordering policy rows
into independent ordinary/refusal/lifecycle/regression transcripts, preserving
legacy APIs and the C13 ground/open/forward distinction. Phase9 must separately
close temporal/annotated conclusions/conflicts, not reuse literal containment
as proof of window parity. Phase10 must compare pure graph/SVG output and later
physical presentation separately. Phases11/12 must freeze declaration/reply/
acquisition fixtures with mock transport and explicit authority before any live
request. Phases13/14 must close bounded framing/files/controller/process
lifecycle in isolation before claiming editor/physical acceptance.

**Phase7 done criterion is fulfilled:** “feature parity” now has a pinned,
auditable meaning; every observed intentional difference or known shared
limitation has an explicit decision and ownership. Unknown evidence and
deferred target work remain unknown/deferred rather than unexplained failures
or claims of complete parity.
