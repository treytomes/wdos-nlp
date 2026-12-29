# Expert migration — archived plan, decisions and evidence

Archived from `../TODO.md` on **2026-12-20**, after implementation commit
`4b93d75`. This preserves the original phase checklists, compatibility rationale,
source references, intermediate failures and scoped qualification records.

**This is historical documentation, not the active task list.** Statements such
as “unstarted,” “uncommitted” or “pending” below describe their original
checkpoints, not current status. Checked items can mean implemented tooling, not
passed acceptance. Consult [project status](status.md), the individual phase
documents and [remaining work](../TODO.md) for the current boundary. In particular,
Phase14/15 implementation is committed but untested; the historical1122-check
Phase13 gate does not qualify subsequent controller/editor changes.

Paths below retain their original project-root spelling (for example,
`docs/phase-9.md` means `nlp/expert/docs/phase-9.md`).

Reviewed **2026-12-16**. Source: `~/projects/lisp-expert`, HEAD
`9af692cc77d756cd12ad51c3f05708090f0cb6ed`.
Destination: `~/projects/lisp-wdos/nlp/expert`.
Domain-format source: `/home/trey/projects/micro-expert/data`, reviewed at HEAD
`274dda965bd1fdadc7274c6241abef9d8d3267a8`.
Feature-parity reference: the same micro-expert revision, including its session,
providers, service documents, diagrams, notebook and editor integration.

**Status: Phases 1, 2, 2b, 3, 4 and 5 complete within documented scopes.**
**Current milestone: Phase12 complete within committed legacy/singleton provider
and tested isolated Tauri scope (2026-12-20):11921/11921 checks/cases/134 runs,
source-free3126+89+64/17 validators, scoped live acceptance. Separate context-system
work is excluded from that qualified candidate; scoped commits remain.
See `docs/phase-12-signoff.md`.**
**Historical milestone: Phase11 complete within fixed-runtime offline service scope:
9092/9092 across113 validated runs/747 unchanged inputs; source-free2068+36+18,
267 unchanged files/15 successful validators; all454 runtime inputs intact.
See `docs/phase-11-signoff.md`; Phase13+ remains separate.**
**Historical Phase9 milestone: Phase9 complete within approved offline core scope
(2026-12-18).** Exact20/20 cost gate, full8243/94 validated runs with206 unchanged
input hashes, and source-free1219+36+18 all pass. Phase10 and later features remain
deferred. See `docs/phase-9.md` for actual capture timestamps and qualified scope.
**Phase7's parity-contract freeze is complete; later parity capabilities remain deferred.**
Phase 5 adds 101/101 per evaluator, bounded pure reports, an explicit EOF-safe
singleton-KB text application and finite examples; separate CLI/console evidence
does not imply physical native acceptance. **G1's ordinary-error recovery contract
is closed as of 2026-12-17** (672 new checks per VM). G3's supported failure
contract is closed by 12 real CLI interruption/storage cases.
**G4 is closed for approved bounded policy G4-D1** (960 checks per VM).
**G2 is closed for its exact retained post-forward110-pair full-rule contract**.
The subsequent exact-indexing follow-up passes20/20 and closes the retained
recursive16/24 gates; arbitrary recursive/native performance is not certified.
See the focused G2 and indexing evidence below.
Phase 4 adds **368/368 per evaluator**, including explanation150, legacy50 and
the three transferred backward report checks. Both wdos compatibility probe sets
pass; the pinned original expert suites pass in Pharo (848 checks). The backward-only port passes
486/486 checks in each wdos evaluator; domain acceptance adds 233/233 per VM.
The unchanged frozen three-file family loads and passes fixed-date answer sets.
Phase 3 adds 295/295 checks per VM (all 124 original forward checks included),
explicit domain forward adapters and retained closure/truth maintenance.
The three transferred explanation/report checks now pass against the real API.
The source's
99.1% overall project coverage remains a historical claim, not wdos acceptance.

## Goal and boundaries

Migrate the existing rule-based expert system to wdos's cog-lisp, preserving
its knowledge representation, backward queries, explicit forward inference,
explanations, using **micro-expert's three-file `.kb` domain format** for authored
knowledge and domain loading/saving. This is a port of the expert
library, **not** a Pharo runtime port, a general Prolog implementation, or an
automatic chatbot knowledge engine.

- Primary target: the compiled wdos evaluator. Validate portable library behavior
  in the reference evaluator too, within its existing finite execution budget.
- Keep inference offline and independent of NLP models, downloads, weather,
  logging, ELIZA and native console input. Later parity phases add optional
  services and host adapters without making them dependencies of inference.
- Preserve the dependency direction:
  `knowledge-base → inference-core → backward-chaining → forward-chaining`.
  Explanations use backward chaining; persistence uses KB/core; presentation is
  optional. A backward-only client must not acquire the forward engine.
- Keep forward inference explicit: assertion, querying and `load-kb` must not
  silently call `run-inference`.
- A domain is a folder containing `schema.kb`, `facts.kb` and `rules.kb`, as in
  `micro-expert/data`. Use these files directly, not generated Lisp definitions
  or a new incompatible s-expression domain format. Keep the old Lisp KB format
  only as an explicitly labeled legacy import/export option if needed.
- Preserve the existing single-KB/global-state model for the initial port.
  Independent session ownership becomes required before multi-notebook parity.
- Do not alter repository-root `init.lisp`, personal settings/images, existing
  datasets, ELIZA policy or unrelated in-progress work to install the port.

## Review findings

### What can be reused

The ten top-level expert Lisp files total approximately 3,708 lines, excluding
tests and examples. The engine is already split into small documented procedures.

| Source file under `lisp-expert/expert/` | Migration role |
| --- | --- |
| `knowledge-base.lisp` | OAV frames, SPO base/derived stores, CFs, intervals, recency, inheritance and event hooks |
| `inference-core.lisp` | Rule validation/registration, `defrule`, unification, freshening, provenance, agenda ordering and deduplication |
| `backward-chaining.lisp` | Goal evaluation, memoization, negation, time scopes, comparisons and nested aggregates |
| `forward-chaining.lisp` | Shared Rete memories, delta joins, agenda, activation justifications, retraction and closure |
| `explanation.lisp` | Structured proofs, traces, missing facts and port-based questioning |
| `persistence.lisp` | Version-1 data-only KB serialization and validation before replacement |
| `names.lisp`, `data.lisp` | Display names and explicit family-data setup |
| `views.lisp`, `main.lisp` | Presentation/application adapters; not drop-in portable code |

The source has ten expert suites: knowledge-base, inference-core, names, data,
temporal, backward-chaining, forward-chaining, explanation, persistence and views.
They are a strong behavioral starting point; retain their expected results rather
than replacing them with tests that merely confirm the port's own output.

### Concrete compatibility risks

1. **Namespaces and selective imports are not equivalent.** Pharo libraries keep
   private names separate and support `(require ... 'only '(...))`. wdos's
   compiler has one namespace; the reference evaluator's qualified aliases share
   global cells. A declaration/qualified spelling does not provide isolation.
   The source already has incompatible duplicate helpers:
   - `%option`: positional options in `knowledge-base.lisp`, named options in
     `views.lisp`.
   - `%activation`: five arguments in backward chaining, four in forward chaining.
   Loading both unchanged can overwrite behavior. Tests also explicitly access
   names such as `expert/forward-chaining:*rete-beta-memories*`.
   wdos's compiled runtime `require` takes one argument; the reference implementation
   accepts extra arguments but ignores import selection. Normalize imports and
   rename bindings deliberately, not through a blanket textual prefix pass.
2. **Presentation is a different API.** Source `views.lisp` uses Pharo's
   `(require 'console)`, `render`, tables, panels, trees, markup, `ask`, `confirm`
   and `with-test-console`. These are not the wdos `console-*` drawing/input API.
   Preserve report data and semantics, then implement separate text/console
   adapters; do not transplant the Pharo renderer or emit ANSI as console controls.
3. **The core does not require Pharo datetime objects.** Temporal facts use
   numeric Unix seconds; query time is a parameter and recency an assertion
   counter. Pharo `'datetime` dependencies occur in demos/examples, not the
   inference foundation. Start with fixed numeric times; monotonic wdos elapsed
   time is not a replacement for Unix wall time.
4. **The original runner is host-specific.** `run-tests.sh`/`.bat` invoke Pharo,
   its coverage environment variables and its source checker. wdos has a similar
   `'test` library, but the runner, private-name references and console fixtures
   need adaptation. The old source check's namespace/import requirements cannot
   be adopted unchanged.
5. **Persistence has a deliberately limited contract.** Version 1 saves SPO base
   facts, rules, CFs, one interval per fact and recency/clock. It excludes OAV,
   derived working memory and settings. `save-kb` writes directly to its
   destination; durable replacement is unfinished. Keep these limits explicit,
   validate multi-interval behavior, and distinguish KB files from wdos images.
6. **Performance remains an open issue.** Source `expert/TODO.md` reports a
   three-goal backward join taking 0.8/36/508 seconds over 8/16/24 facts in Pharo.
   These are not wdos measurements. Built-in Rete adapters also reevaluate whole
   nodes after relevant global changes. Measure before optimizing or promising
   interactive performance.
7. **The chosen domain format needs a semantic adapter, not just a parser.**
   micro-expert writes `is-parent-of(walter, bill)` as the SPO triple
   `(walter is-parent-of bill)`, and `head => body` means the head follows
   **from** the body. Its `equal` can bind an unbound side, whereas the Lisp
   engine's current `equal` only compares walked values. The shipped rules use
   equality to bind `?h` before a lookup, `years-since` to bind age, and nested
   `add`/`subtract`/`multiply`/`divide`/`round` expressions. These must participate
   in validation, evaluation, Rete adapters and explanation—not become opaque
   terms or missing facts.
8. **Annotations and schema have additional contracts.** `.kb` supports `@`
   moments/spans, `~ 0..100%` confidence and `# service/endpoint moment` provenance.
   micro-expert spans are inclusive, unlike the Lisp engine's half-open intervals;
   its confidence is nonnegative, unlike signed Lisp CFs. The schema describes two
   fields, enums and `unique(type)` constraints. The three shipped files have no
   fact annotations, so passing them alone does not certify full-format support.
   Resolve these differences explicitly before claiming compatibility.

## Proposed package shape

Keep the first port recognizable; avoid another large engine reorganization.

```text
nlp/expert/
  TODO.md
  README.md
  init.lisp                 quiet definitions/imports; guarded explicit app entry
  knowledge-base.lisp
  inference-core.lisp
  backward-chaining.lisp
  forward-chaining.lisp
  explanation.lisp
  persistence.lisp
  domain/                   bounded .kb reader/writer, schema and engine adapter
  domains/
    family/                 micro-expert-format schema.kb, facts.kb, rules.kb
  names.lisp
  data.lisp                 explicit load-family-data, never import-time seeding
  app/                      text reports, optional wdos console, optional REPL
  examples/                 finite family/CF/temporal/persistence demonstrations
  test/                     adapted source suites and migration regressions
  docs/                     API/name mapping, compatibility decisions, acceptance
  parity/                   later session/temporal/diagram/service adapters
  services/                 later compatible .grfon service documents
  notebook.lisp             later guarded protocol host, not a core dependency
dev/nlp/
  run-expert-tests.mjs       optional maintainer runner
  expert/                   source inventory, VM/provider fixtures, benchmarks
```

Runtime code belongs in `nlp/expert`; Node orchestration belongs in `dev/nlp`.
Dependencies use file-relative paths. No runtime source lookup in the original
checkout, no compiler changes or new wdos standard-library installation are
assumed.

## Phase 1 — Freeze contracts and prove the compatibility boundary

- [x] Record the exact source revision, source/export inventory, ten suite names
  and independent expected outputs. Verify redistribution notices before copying.
  Inventory and independent contracts are recorded in
  `dev/nlp/expert/source-inventory.json` and `expected.json`. On 2026-12-16 the
  owner confirmed `lisp-expert` is theirs and authorized this migration. No
  additional public license is inferred; no engine/suite bodies copied into the port.
- [x] Freeze the three micro-expert data files and their hashes/provenance as the
  primary domain fixtures. Inspect `docs/wiki/kb-grammar.md`, `src/knowledge.ms`,
  `src/triples.ms`, `src/temporal.ms` and parser/schema tests for exact behavior;
  where grammar prose conflicts with the reader, record the discrepancy.
- [x] Define a compatibility matrix for the shipped data and the broader `.kb`
  grammar: implemented, deliberately different, deferred or refused. Do not
  mistake adopting the format for porting MiniScript services or its whole engine.
- [x] If a working Pharo runner is available, capture expert suite counts and
  finite family/persistence outputs in isolation; record unavailable evidence
  honestly. Do not run weather's interactive/live programs for this baseline.
  Captured with the newly built sibling image using a private copied image and
  pinned source archive: ten suites, **848/848**, family demo and first/second
  persistence runs. See `dev/nlp/expert/pharo-baseline/metadata.json` and captures.
  Only scratch-file paths in two staged suites were relocated; no tools bootstrapped.
- [x] Inventory all global bindings, imported names, qualified private accesses,
  macros and collisions with wdos libraries and existing lisp-wdos NLP packages.
- [x] Establish an explicit naming map: package-owned public names such as
  `expert-*`, and module-specific private names such as `%expert-kb-*` and
  `%expert-forward-*`; document intentional public API changes and the consistent
  owner-aware strategy for macro templates, setters, callbacks and tests.
  Owner-aware map covers 508 engine bindings, with 508 unique peer-free targets;
  normalized macro/shared-state/callback probes pass. Actual engine/template/test
  rewriting is moved to Phase 2 with the owner's agreement.
- [x] Remove selective-import assumptions; prefer Scheme selectors where practical
  or explicitly require `'cl` without treating it as namespace isolation.
  Portable probes use file-relative one-argument imports and Scheme selectors;
  the documented normalization applies to future engine files, not a claimed
  rewrite of the original checkout.
- [x] Run small probes in both actual VMs for import caching, macro helper binding,
  shared-state updates, structural triple hash keys, stable sorting, left-to-right
  list traversal, parameters, condition unwinding and numeric CF behavior.
- [x] Record the glossary discrepancy: its `library` entry describes Pharo-style
  exports, while `require` and the current implementation do not enforce them.
  Follow verified implementation behavior; do not make fixing wdos docs a prerequisite.

Evidence: `docs/phase-1.md`, `docs/domain-contract.md`, frozen
`domains/family/` with MIT notice, and `dev/nlp/expert/`. Run
`node dev/nlp/expert/run-phase1.mjs`: three byte-exact hashes pass,
reference **30/30** and compiled **30/30** compatibility checks pass; separate
fresh-VM witnesses confirm reference selective imports are ignored and compiled
selective imports are refused. These are primitive boundary probes, **not**
  ported expert suites. Original Pharo captures now live in `pharo-baseline/`;
  Phase 2 evidence is separately recorded in `docs/phase-2.md`.

**Done when:** the naming/import strategy has executable witnesses and no
unresolved namespace assumption remains.

## Phase 2 — Knowledge representation and backward inference

- [x] Apply the Phase 1 naming/import map to actual engine bindings, macro
  templates, global setters, callback registration and tests consistently.
  Preserve datum predicates/event symbols/user variables; this is the rewrite
  explicitly moved out of Phase 1, not a new namespace assumption.
- [x] Port KB, core, names and explicit family setup, preserving event hooks and
  mutation ordering. Imports may initialize empty stores/register hooks, but must
  not insert demo facts, run inference, print reports or read input.
- [x] Port backward chaining, keeping occur checks, fresh variable origins,
  memo invalidation, depth/visited protection and support provenance.
- [x] Preserve CF combination/thresholds, explicit negative versus inconclusive
  facts, boolean goals, numeric comparisons, inheritance and time scopes.
- [x] Preserve half-open `[start,end)` intervals, unbounded endpoints and nested
  `count`/`sum` locality, distinct-binding counts, zero-match values and errors.
- [x] Adapt knowledge-base, inference-core, names, data, temporal and backward
   engine suites. Add repeated import/load-order, macro hygiene and helper-collision cases.
   Five full suites pass (261 checks); backward engine subset passes (164 checks).
   Migration/load-order/example add 61 passing checks. With the owner's approval,
   the three report checks requiring the explanation API are assigned to Phase 4,
   preserved in `test/deferred-explanation.lisp` and not counted as passed here.
- [x] Add a finite backward-only family example; prove the forward package remains
  unloaded and querying does not mutate derived working memory.

**Done when:** source-established engine results and new migration regressions
pass in both VMs, with documented tolerances only for genuinely inexact numeric
results. Explanation/report acceptance belongs to Phase 4.

Implementation/evidence: `docs/phase-2.md`; `node dev/nlp/expert/run-phase2.mjs`.
Current result is **486/486 per VM**, no numeric tolerance changes. Phase 2's
original scope excluded Phase 2b; its separate implementation/evidence is below.
No forward engine, explanation implementation or later application was added.
**Phase 2 is complete within this scope; the three report checks remain open in Phase 4.**

## Phase 2b — micro-expert domain reader, schema and rule semantics

This is required for the migration, not an optional post-port importer.

- [x] Implement pure, bounded readers for the three document kinds, with filename
  and original entry-line diagnostics. Handle blank lines, `//` comments,
  CRLF/LF, missing final newline and continuation inside parentheses or after
  `=>`. Verify quoted delimiters/comments against the source reader: its grammar
  prose and physical-line comment description are not entirely consistent.
- [x] Parse calls with exactly two fields, lowercase hyphenated predicate names,
  `?variables`, bare/quoted text and strict numbers, preserving text-versus-number
  distinctions (`"24"` is not `24`). Set document/entry/term-depth limits;
  reject malformed input instead of feeding it to Lisp `read`/`eval`/`load`.
- [x] Establish a value mapping for domain text, predicates, variables, dates and
  booleans. Keep `"false"`/the domain boolean value distinct from Lisp's `#f`
  failure sentinel, and keep quoted `"?x"` distinct from a logic variable.
  Do not blindly intern every untrusted text value as a symbol.
- [x] Translate `predicate(subject, object)` to `(subject predicate object)`.
  Parse `head => body`, comma-separated implicit conjunction, nested `and`/`or`
  and unary `not`; preserve condition ordering and prohibit annotations in rules.
- [x] Map `less-than`, `less-than-or-equal`, `greater-than` and
  `greater-than-or-equal` to the engine's numeric goal semantics.
- [x] Add domain binding equality without silently changing the old Lisp `equal`
  contract. Define safe binding propagation for both unbound sides, resolved
  values and occurs checks; test the shipped `shares-age-group-with` rule.
- [x] Add a bounded whitelist expression evaluator for `add`, `subtract`,
  `multiply`, `divide` and two-argument `round`, including nesting and unresolved/
  nonnumeric operands. Define division-by-zero and rounding behavior from the
  reference; never turn arbitrary call names into host/Lisp procedure invocation.
- [x] Implement `years-since(date, result)` with an explicit injectable as-of
  calendar date, birthdays and leap-day tests. No implicit use of wdos monotonic
  elapsed time as today's date. A fixed date must make family results repeatable.
- [x] Extend the common built-in registry, binding-safety validator, backward
  evaluator, forward adapters, tracing and proof/missing-fact classification for
  the new domain goals. Support existential local variables under domain `not`
  (the shipped only-child rule uses `?q` only inside negation), without leaking
  bindings or weakening safety for unrelated Lisp rules.
  **Scope clarification:** common classification, pure constraint adapter and
  later-forward/proof extension contract are implemented/documented; actual
  forward nodes and full explanation/trace presentation remain Phases 3/4,
  as explicitly requested. No fake adapters or proof API count as acceptance.
- [x] Parse schema types `number`, `text`, `boolean`, `date`, `time`, `datetime`,
  enums such as `child|adult`, and nonnested `unique(type)`. Validate actual
  calendar/clock values, quoted numerics, duplicate schema definitions (source
  last-wins behavior), and predicates omitted from the schema (source permits them).
- [x] Enforce schema on loaded/asserted base facts and concrete query fields;
  query variables remain admissible. Validate cross-file rule/schema consistency
  before installation. Do not turn the schema into inferred facts.
- [x] Implement uniqueness in either field direction: one object per subject or
  one subject per object, with source-established temporal identity. File loads
  must refuse clashes; any explicit interactive replacement needs a documented
  policy. Refuse `unique` on predicates concluded by rules, as micro-expert does.
- [x] Stage and validate the entire domain before changing active facts, rules,
  schema, listeners or caches. Install through the engine's mutation/reset hooks;
  leave derived working memory empty and inference explicit. A failed component
  must not leave a partially installed domain.
- [x] Test all three frozen files unchanged in both VMs, including sibling/uncle/
  grandparent answers, only-child negation, fixed-date age groups and temperature
  conversion rules with injected readings. Preserve independently established
  answer sets, not necessarily MiniScript discovery order or rendered proof text.
- [x] Add focused reader/schema/expression/domain-loader suites with malformed,
  oversized, late-failure and no-code-execution cases, plus standalone `.kb`
  fixtures with annotations; retain the original Lisp engine regression suites.

**Done when:** the complete shipped domain loads without source rewriting, its
rules answer correctly at a fixed date, and invalid domains leave the active KB
unchanged. Record broader annotation compatibility separately.

**Fulfilled 2026-12-16**, within the explicitly backward-only adapter scope.
`node dev/nlp/expert/run-phase2b.mjs` passes **233/233 in each actual VM**;
`run-phase2.mjs` remains **486/486 each**, `run-phase1.mjs` remains **30/30 each**
plus three pinned hash checks, and inventory validation remains unchanged.
Runtime is `domain/`; API, exact limits, evidence and adapter contracts are in
`docs/phase-2b.md`. No source/runtime/compiler edits or VM budget increases.

At original Phase 2b acceptance annotation syntax was explicitly refused, not
accepted with missing metadata. Untimed installation plus a pure written-at
identity helper covers both unique directions; timed claim admission is Phase 4.
Bounded rounding chooses half-away ties and integral places -12..12; fractional/
out-of-range places have no value. Pinned micro-expert delegates rounding to its
host; the C++ choice is supplemental source evidence, not a MiniScript execution
oracle or universal tie/precision parity. Unknown nested calls/variable
predicates refuse explicitly; legacy Lisp equality/not remain unchanged.
All validation/component failures preserve active state; arbitrary user
commit-hook failures and process termination are not rollback-safe.

## Phase 3 — Forward inference and truth maintenance

- [x] Port Rete alpha/beta sharing, canonical variable normalization, delta joins,
  built-in adapters, stable agenda ordering and activation identity.
- [x] Preserve incremental justifications/indexes, addition/retraction/CF changes,
  derived interval computation and explicit reconciliation by `run-inference`.
- [x] Preserve positive/negation closure limits, repeated-state cycle refusal and
  restoration of temporary fact views/negation snapshots on ordinary errors.
- [x] Adapt the forward suite, including its private memory/index/count assertions.
  Add backward-after-forward tests that reproduce the `%activation` collision.
- [x] Test repeated inference, rule changes, KB reset/replacement, recursive rules,
  aggregate updates and non-convergent negation in fresh bounded sessions.
- [x] Document state after failure/interruption; do not assume the source engine
  provides whole-inference rollback or that CLI forced termination runs cleanup.

**Done when:** both directions coexist without overwritten helpers, and source
closure/retraction/provenance behavior is retained.

**Fulfilled 2026-12-16** for the finite tested engine/domain scope.
`node dev/nlp/expert/run-phase3.mjs` passes **295/295 per actual VM**:
original forward 124, lifecycle/coexistence 54, domain-forward 80, full frozen
family-forward 37. `run-phase2b.mjs` remains 233/233, `run-phase2.mjs` 486/486,
and `run-phase1.mjs` 30/30 plus pinned hashes; inventory is unchanged.
The optional `domain/forward.lisp` entry uses retained-fact built-in evaluation,
binding equality, whitelisted expressions, explicit calendar and snapshot-aware
existential not. Default entries remain backward-only; nothing auto-fires.
Source records/indexes are not Phase 4 proof/annotation support.
See `docs/phase-3.md` for precise non-rollback/interrupt behavior and the
uncertified larger full-family backward-over-forward re-proving workload.
Actionable follow-up is tracked as **G1–G4 in `docs/known-gaps.md`**, with existing
witnesses, missing evidence, investigation tasks and closure criteria.
No runtime/compiler changes or VM budget widening.

## Phase 4 — Explanations, domain round trips and legacy persistence

- [x] Restore and run the original backward suite's
  `run-and-display-query-multi-var` test, preserved in
  `test/deferred-explanation.lisp`, against the real `expert-run-and-display-query`
  API and required reset helper. Its three checks must find both `child1` and
  `child2` and the `?c` binding label. Integrate it into the actual test runner;
  do not stub the API or count these checks as passed before execution.
- [x] Port structured proofs, textual trace, missing-fact filtering and questioning
  with caller-supplied ports. Preserve user-written variable names and proof bindings.
- [x] Adapt explanation tests; keep built-ins out of missing-fact reports and prove
  only the selected solutions without rerunning/scoring a query accidentally.
- [x] Make `.kb` domain loading/saving the primary public workflow, with explicit
  domain-directory and component paths. Keep micro-expert's three filenames and
  schema-first validation; no checkout-relative dependency on micro-expert at runtime.
- [x] Implement data-only writers for facts, rules and schema. Reparse output and
  compare values, types, rule structure and metadata; preserve predicate spellings
  and quote text safely. Do not silently discard fields the writer cannot represent.
- [x] Resolve `@` inclusive spans versus half-open engine windows, reversed/short
  moments, date/time versus Unix timestamps, timezone/as-of policy and question
  time binding. Preserve domain metadata; no arbitrary epsilon endpoint conversion.
- [x] Map `~ p%` to nonnegative CF `p/100`, default 1, and refuse out-of-range
  percentages. Define how exporting signed Lisp CFs or rule CF/salience fails or
  uses an explicit extension; do not silently erase unsupported engine state.
- [x] Preserve `# service/endpoint moment` provenance as data, separate from
  assertion recency and supporting-fact justifications. Define duplicate/re-answer
  handling without adding automatic network refresh or overwriting authored facts.
- [x] Document and test the chosen annotation/identity semantics; refuse deferred
  syntax clearly rather than silently accepting it with different meaning.
- [x] If legacy migration is needed, port the version-1 s-expression reader/writer
  behind explicitly named legacy operations, not as the canonical domain format.
  Preserve complete validation before replacement and never `load`/`eval` payloads.
- [x] For legacy support, test old-format fixtures, wrong versions/shapes, duplicate facts, bad
  CFs/intervals/recency, empty/trailing datums and unchanged state after refusal.
- [x] For legacy support, verify what one-versus-multiple base intervals save/restore; document
  version-1 limitations rather than silently expanding the schema.
- [x] Test writable `/home`/fresh `/tmp`, read-only refusal and provider failures.
  Use disposable roots; never overwrite a user's KB or the source fixtures.
- [x] Separately design durable save with staging and replacement only if the target
  provider supports the required guarantees. Account for all three files: three
  individual replacements are not an atomic domain update. Otherwise document
  direct-write/partial-update risk and prefer saving into a fresh destination.
- [x] Address the storage/installation portion of **G3** in `docs/known-gaps.md`:
  retain failing-hook/provider witnesses and state exact prevalidation, commit,
  cleanup and per-file versus whole-domain guarantees. Do not claim arbitrary
  callbacks or forced termination are rollback-safe.
- [x] Defer OAV/settings persistence and legacy schema version 2 until compatibility passes.
  Treat compiled session-image support as a separate optional acceptance surface.

**Done when:** proofs and `.kb` domain round trips pass in both VMs, with explicit
metadata/failure guarantees. Any implemented legacy pathway has separate tests.

**Fulfilled 2026-12-16**, with explicit policies in `docs/phase-4.md`.
`node dev/nlp/expert/run-phase4.mjs`: **368/368 per actual VM** (explanation150,
legacy50, transferred report3, independent domain/proof105, storage51, provider9).
Sequential regressions retain Phase 3 295, Phase 2b233, Phase 2 486 and Phase 1
30 per VM, frozen hashes/inventory. Valid annotation refusals intentionally evolve;
malformed and disallowed rule/schema negatives remain. Literal inclusive views
and authored written-at bindings do not replace half-open intervals or fabricate
conclusion windows; unsupported canonical CF/salience/intervals refuse.
Fresh-directory save is not atomic/durable publication; component/legacy writes
can leave partial output. G3 ordinary installation/storage guarantees have exact
witnesses; arbitrary external callback/forced-termination rollback is unsupported.
At Phase 4 sign-off G1, G2 and G4 remained open. **G1's ordinary-error
reset/rebuild contract is now closed** by `docs/g1-recovery.md`; G4's later bounded
policy closure is in `docs/g4-reference.md`. G2's later focused closure is below.
No runtime/
compiler edits, VM budget increases or Phase 5 UI/network/session-image work.

## Phase 5 — Usable reports and explicit application entry

- [x] Build plain-text reports for facts/rules/solutions/missing facts/proof trees
  and summary counts, separating report construction from output.
- [x] Port finite family, medical, CF, temporal and persistence examples without
  Pharo logger setup or datetime objects. Keep medical examples labeled educational,
  not diagnosis or advice.
- [x] Make the micro-expert-format family domain the main user walkthrough.
  Show explicit domain load, query, explain and forward inference; keep old
  Lisp-seeded family data only as regression/example support.
- [x] Add optional wdos console rendering only after text behavior is stable:
  bounded narrow-width layout, CP437-safe decoration, scoped style restoration
  and no retained opaque handles.
- [x] Implement asking through one owned input path, with injected ports for tests,
  EOF/cancellation/empty-answer handling and finite retry limits.
- [x] Provide quiet imports and top-level `(when (main-module?) ...)` entry guards.
  Directory execution uses the exact `init.lisp`; no implicit `main` call.
- [x] If useful, add an expert REPL: inspect/assert/retract/query/explain/run-inference
  and explicit domain/component save/load commands using the same `.kb` readers
  and schema checks as files. Validate bounded commands as data; no arbitrary
  evaluation of conversation text or automatic inference/autosave.
- [x] Test plain CLI separately from console hosts: the CLI has stdout/stdin but
  no graphical/raw-console capabilities. Record physical browser/Tauri acceptance
  separately; do not launch the user's native app automatically.

**Done when:** a finite offline walkthrough and EOF-safe application work, and
plain text remains usable without console APIs.

**Fulfilled 2026-12-16 within the offline Phase 5 scope.**
`node dev/nlp/expert/run-phase5.mjs`: 101/101 per actual VM (pure/app/file57,
entry12, guarded examples12, frozen-family backward/proof10 and forward10).
The walkthrough uses two explicit datums, not a raised runtime budget. Separate
`check-phase5-cli.mjs` requires 14 exact stdout/stderr/status captures from the
real compiled CLI, staging the whole package in a disposable native root.
`check-phase5-console.mjs` exercises actual TextDisplay/Machine state, cells and
one line owner, including app/ask/cancel/quit; no personal host is launched.
Reports are pure/bounded; input is bounded data and EOF-safe; all domain,
component, inference and save actions are explicit. Imports remain quiet and
backward-only; top-level guards start the app only on exact file/directory run.
See `docs/phase-5.md` for limits, singleton scope, fresh/non-atomic saves and
the **unexecuted** physical card. G1's later scoped recovery closure is documented
in `docs/g1-recovery.md`; G3's later supported failure-contract closure is in
`docs/g3-failures.md`; G4's approved policy and G2's later focused closure are below. No reset/API/compiler/
budget changes, Phase 6 broader delivery or later parity work.

## Phase 6 — Repeatable validation, performance and delivery

- [x] Capture and investigate **G2** (`docs/known-gaps.md`): the exact failing
  full-family backward-over-forward workload, controls, diagnostic counts and
  fixed-budget correctness/performance evidence. Historical exploratory failure
  without a retained query is not a benchmark or an expected-pass timeout.
- [x] Evaluate **G1** inference failure/recovery designs and add mutation-boundary
  recovery witnesses before offering stronger transaction/session guarantees.
  Preserve the existing API unless a deliberate behavior change is approved.
  **Closed 2026-12-17** for ordinary-error repair/reset/rebuild: 28 owned
  mutation-family boundaries, 672 checks per VM, index/control-state comparison
  and bounded cost evidence. Transactions, external effects and forced termination
  remain explicit exclusions, not unfulfilled recovery promises.

- [x] Add `dev/nlp/run-expert-tests.mjs`, following existing NLP runners:
  adjacent `../wdos` with `WDOS_ROOT` override, real `/home/nlp/expert/...` layout,
  fresh VMs, bounded output/deadlines and explicit per-suite summaries.
- [x] Run each suite in isolation or explicitly reset test registration/state.
  Reject zero-check summaries, missing suites, runtime errors and failed checks.
- [x] Use the compiled CLI for finite captures, with disposable staging and correct
  mount scope: the entry file's parent becomes `/home`, not the repository root.
  Prefer `/tmp` fixtures to `--writable-home` on the real checkout.
- [x] Keep the ten source suite contracts visible; record intentional presentation
  differences. Do not claim Pharo coverage instrumentation exists in wdos.
- [x] Include the new domain reader/schema/expression/loader/round-trip suites and
  frozen micro-expert data in both-VM validation. Pin provenance and verify that
  runtime/tests do not require a live sibling micro-expert checkout.
- [x] Benchmark 8/16/24-fact backward joins with timeouts, plus Rete joins,
  retractions, recursion and aggregate updates. Report warm/cold VM, evaluator,
  workload, timing and memory evidence; run heavy workloads sequentially.
- [x] Investigate memo keys/visited environments/dedup and built-in adapter deltas
  only after a baseline. Retain result/proof/order parity during optimization.
- [x] Document public names, imports, reset lifecycle, explicit inference, paths,
  persistence limits, examples, test commands and unverified host behavior.
- [x] Add the package to `nlp/README.md` and optional runner to `dev/nlp/README.md`
  after implementation exists; test coexistence with ELIZA/VADER/lemma.

**Done when:** a clean staged checkout passes the documented checks without
Pharo, the original source checkout, model downloads or personal session state.

**Phase 6 checklist implementation and scoped staged delivery validation are
present; repeatability/performance gates remain open and this is not a full
Phase 6 or pass-all performance completion claim.**
`node dev/nlp/run-expert-tests.mjs` passes3162/3162 across59 isolated runs,
including actual CLI14 and headless console16 per VM; all original phase
counts/frozen hashes/ten contracts remain. The initial248-file disposable staged
attempt fails the existing reference forward-family repeat scope's datum budget,
with no complete summary; one explicit fresh248-file rerun at
`/tmp/opencode/expert-delivery-hSCMsN` passes3162/3162. Both outcomes are retained;
no automatic retry or budget/expectation change was introduced.
`docs/phase-6.md` and retained
`dev/nlp/expert/phase6-{baseline,diagnostics}.json` describe the new exact
`shares-age-group-with(?x,?y)` fixture, not the missing historical exploratory
query. Fixed-budget baseline is15/20: fresh backward/forward/fact-only110-pair
controls pass, full-rule post-forward query fails in **both** VMs; recursive
Rete16/24 is also limited as recorded. G2 remained open at this baseline. No engine/compiler/budget
change or silent fact-only default was made.

G1 chooses existing explicit reset/rebuild after repairing trusted callbacks;
new actual both-VM recovery33 and real ELIZA/VADER/full-WordNet coexistence12
checks pass per evaluator. Representative mutation boundaries and independent
controls do not promise every-allocation rollback, external-effect reversal or
forced-termination cleanup. Later G1/G3 scoped closures are documented in
`docs/g1-recovery.md` and `docs/g3-failures.md`; G4's later closure is below.
G2 and physical Phase5
acceptance remain open.

### G2 — Focused full-rule matching optimization (2026-12-17)

**Closed for the retained contract.** The full-family post-forward question completes with **110/110
independent ordered pairs in both actual evaluators**, without changing
runtime/compiler, production budgets, rules, frozen inputs or memo/dedup semantics.
`docs/g2-optimization.md` documents early incompatible rule-predicate rejection,
fixed-symbol fact-predicate rejection under known pure matching policies, and
lazy metadata reads after successful unification. There is no new cache/index
to invalidate; unknown unifiers retain full matching. Existing domain scope
resets and explicit legacy private-context resets remain required.

- [x] Retain before/intermediate/after failures and successful full-rule captures.
- [x] Add independent multi-variable/support/proof/recursion/aggregate/negation/
  CF/window/fact/rule/date/policy/depth/view witnesses: **50/50 per VM**.
- [x] Add full frozen family post-forward query, every ordered pair, selected
  proof, unchanged authored/rule/WM identities and cleanup: **121/121 per VM**.
- [x] Re-run all20 controlled benchmarks sequentially: **17/20 pass**, exit1,
  not pass-all. All four G2 controls pass in both VMs.
- [x] Re-run the complete unified catalog: **6780/6780 / 68 isolated runs**,
  all6438 previous checks and752 mapped source assertions per VM preserved.
  The first attempt failed a compiled-console file-creation/readiness race;
  require its complete existing marker, retain all16 assertions/deadlines,
  and record the one explicit passing rerun separately. No automatic retry.
- [x] Same-runtime pre-G2 execution still fails both original budgets; the
  source-free99-file artifact passes342/342 and both full-rule benchmarks,
  query3069ms reference/5138ms compiled. No source/keys/peer/personal-host dependency.
- [x] Final explicit source-frozen full validation again passes6780/6780,
  68 runs, with80 functional SHA inputs and runtime hashes unchanged before/after.
  Final capture: `/tmp/opencode/expert-g2-final-1bnK5j`; earlier outcomes stay recorded.

Two uninstrumented full-rule samples measure query3043/3162ms reference and
5451/5610ms compiled; whole-child/RSS and limits are retained separately.
The larger recursive Rete16/24 reference gates still fail the datum budget;
compiled16 passes4579ms while compiled24 still fails transcript60s. Those
untouched gates are not closed or hidden by G2's exact-workload improvement.
Historical baseline15/20 and initial failed staged/full-catalog attempts above
remain failures, not rewritten successes. G1/G3/G4 decisions and Phase7+ remain
unchanged. The full/staged regression outcomes are recorded in Phase6.

### Exact-indexing follow-up (2026-12-17)

The owner authorized Rete cached-pair indexing, ordered predicate candidate
buckets and measurement-driven structural reductions, while explicitly
postponing general tabling/variant memo redesign.

- [x] Measure fresh-VM linear pair/membership costs before choosing exact keys;
  retain isolated same-runtime pre-change17/20 with all three recursive failures.
- [x] Build bounded update-local first-record pair/membership indexes without
  changing provenance/delta counts or support/CF/context equivalence.
- [x] Build ordered bounded query-local fixed-symbol rule/fact buckets; keep
  variable/nested/empty/non-symbol/unknown-policy full fallbacks and exact views.
- [x] Hoist repeated row/membership work, avoid rebuilding full fact views,
  normalize joined support/CF in one pass, and remove a double memo hash lookup.
- [x] Add120 independent both-VM checks, including reached index-staging errors
  and repaired reset/rebuild; preserve all original/G1/G2/G3/G4 expectations.
- [x] First controlled after benchmark20/20 under unchanged budgets.
- [x] Measure132,650 final domain dedup value comparisons; use exact bounded
  scalar keys only, retaining numeric/nested/custom comparator fallback.
- [x] Record final20-workload/full7020 validation and extended structural
  attribution, with116 inputs SHA-identical around the full run.
- [x] Record source-free staged582 validation and final-code timing repetitions
  in `docs/indexing-optimization.md`.

No automatic retries, source/runtime/compiler edits, personal hosts, new
dependency or evaluator/per-case budget increase. Historical failing evidence
remains intact; arbitrary recursive/native certification is not inferred.
`docs/indexing-optimization.md` and its JSON evidence record7020/7020 /70 frozen
runs (116 SHA-identical inputs),582/582 /six focused source-free workloads and
two final-code timing samples; all20 controlled workloads pass.

### G4-D1 — Approved bounded rounding policy (2026-12-17)

**Decision:** retain half-away-from-zero rounding, integral precision **-12..12**,
and **no value** for unsupported precision/invalid arithmetic; never accept a
successful NaN. The owner approved this choice after reviewing the 40 independent
MiniScript C++ reference vectors. No engine behavior changed.

**Why:** the shipped rules use precision 6. Fractional precision truncation can
hide authoring mistakes; silently capping precision or propagating NaN is not
useful to the current domain. A predictable bounded contract is preferable to
copying every host intrinsic behavior.

**Alternative deliberately not chosen:** wider/host-like precision with fractional
truncation and a positive cap at 15. The eight differences remain explicit in
`dev/nlp/expert/g4-policy.json` and `docs/g4-reference.md`; they are not labeled
reference matches.

**Revisit if:** a real domain requires finer/coarser precision or importing
fractional precision has demonstrated value. Then consider a separately selected
compatibility policy, independently test the intended runtime, and assess existing
domain/proof behavior. Do not silently change this default or introduce NaN.

- [x] Freeze 40 independent reference vectors and a semantic-record SHA-256.
- [x] Record the eight intentional refusals separately from reference outcomes.
- [x] Enforce the approved policy through direct constraints, rule queries,
  selected/default proofs, explicit forward and post-forward queries/proofs.
- [x] Verify failures yield no bindings/conclusions and preserve authored facts;
  free expression operands also refuse unsafe rule registration.

**G4 closed within this supported scope:** `run-phase6.mjs --suite g4-vectors`
passes **960/960 per actual evaluator**. The current unified/staged catalogs
include the suite and frozen fixtures. This is not universal MiniScript/C# or
signed-zero parity. A future policy change is new work, not an unresolved G4 gate.
The corrected unified regression run passes **6438/6438**, 64 isolated runs,
with frozen hashes unchanged. G2's later focused full-rule evidence is above;
larger recursive performance remains separately gated.

## Second milestone — micro-expert feature parity

Phases 7–15 extend the migrated engine into a micro-expert-compatible application.
They do not replace Phases 1–6 or mark any implementation complete. Parity means
the reference's **implemented user capabilities**, supported file/protocol
contracts and independently established behavior—not reproducing MiniScript,
copying its bugs, or implementing every future item in its `TODO.md`.

Pure mechanisms remain Lisp and offline-testable in both VMs. Live HTTP is an
optional compiled Tauri capability; browser/PWA and the ordinary wdos CLI cannot
claim that host capability. Notebook/editor integration gets its own isolated
host adapter and acceptance. Keep explicit forward inference as the default,
even though micro-expert's direct `net.add` API also advances its network.

## Phase 7 — Freeze the parity contract and differential corpus

- [x] Inventory implemented behavior from micro-expert source, tests and docs:
  terms/grammar, schema/domain, temporal operations, proof/missing reports,
  session/CLI, Rete, diagrams, IDs/location, declaration reader/writer, provider
  acquisition, notebook protocol/file and editor affordances.
- [x] Create a feature-to-source-to-witness matrix in `docs/`: each row identifies
  the reference revision/test, target API/host, responsible phase and status.
  Separate required parity, intentional enhancements, host adaptation and genuine
  reference defects. Historical README totals are not a current coverage oracle.
- [x] Freeze independently checked fixtures and transcripts from the reference.
  If its interpreter is available, run only isolated finite tests with dummy keys
  and mocked transport; inspect explicit test summaries, not exit status alone.
  Do not bootstrap/download tools or load personal `.env` files automatically.
- [x] Settle semantic conflicts: reference weak-confidence answers versus Lisp CF
  pruning/consensus, annotated claim identity versus triple stores, inclusive
  moments, arrival ordering, recursive open queries and forward negation support.
  Use explicit domain/application policy or adapter views where necessary;
  never silently change the existing Lisp API to mimic the reference.
- [x] Keep known reference gaps visible: its Rete skips negation and can disagree
  with backward open-head searches. Preserve our supported negation/aggregates/
  CFs and record deliberate extra answers, with independently justified witnesses.
- [x] Extract required cases from `test/run.ms` and the extension's tests.
  Give every implemented feature a positive, refusal, lifecycle and regression
  witness where applicable. Track unknown evidence rather than generating expected
  values from our implementation.

**Done when:** “feature parity” has a pinned, auditable meaning, and every
intentional difference has an explicit decision rather than an unexplained failure.

**Fulfilled 2026-12-17 as a contract/evidence milestone, not full parity.**
`docs/phase-7.md`, hand-authored `docs/parity-matrix.json` and its generated
Markdown view record55 feature rows,12 decisions,20 existing scoped capabilities,
34 deferred targets and one shared open-symmetry limitation. The source inventory
pins102 blobs/610 declarations/1660 static test sites (including16 extension tests)
and four gitlinks; all sites have file-to-feature witness ownership, not claimed
branch or semantic coverage. Source-free audit preserves157 earlier committed
expert inputs byte-exact, including family/expected/Pharo/G4 fixtures.

The audited pure original MiniScript subset passes755/755 checks plus9/9
fake-controller/notebook-file tests with explicit summaries. The independent
fixed-date corpus passes24/24 in C++ MiniScript and each actual wdos VM:
20 equal cases/four explicit CF/negation/rounding deviations. Open symmetry's
missing reverse answer is shared by both backward engines; independent ground
and explicit-forward witnesses expose it rather than claim complete recursion.
All legacy APIs/indexes/budgets and owner-approved G4-D1 remain unchanged.
Full `test/run.ms`/service/session/notebook/submodule execution, live requests,
physical editor/renderer and the Phase5 card remain unexecuted. See Phase7 for
commands, exact hashes/captures, failed scaffold attempts and later closure ownership.
The unchanged full unified catalog passes7020/7020 /70 isolated runs at
`/tmp/opencode/expert-index-validation-j9vWmm`, status0/empty stderr, with131
functional/tool/runtime SHA inputs unchanged around the run. Phase7's24 cases
are separate, not silently counted in that catalog; no automatic retry.

## Phase 8 — Full session, command line and guided questioning

- [x] Add an explicit session model owning facts/rules/schema, settings, component
  paths, mutation history, forward-network lifecycle and optional providers.
  Initially one fresh VM per session is acceptable; demonstrate isolation before
  claiming multiple contexts can share the current global-state engine.
- [x] Implement the reference line dispatcher: ground facts assert, variable
  calls query, `head => body` registers a rule, groupings run a transient body,
  commands start with `/`, and standalone values report how they parse.
  Reserved constraints must not become stored facts through the prompt.
- [x] Provide `/exit`, `/help [NAME]`, `/facts`, `/rules`, `/depth`,
  `/verbose [ON|OFF]`, `/nlp [ON|OFF]`, `/retract`, `/undo`,
  `/forward [PREDICATE]`, `/why`, `/conflicts`, `/mermaid`, and the six
  `/save-*`/`/load-*` component commands. Implement later-phase commands through
  explicit capability checks until their mechanisms land, never silent no-ops.
- [x] Preserve component path memory, quoted paths and bare-name `.kb` completion.
  Validate facts/schema/rules together for component replacement; failed loads
  retain the session and its old paths. Saves remain explicit.
- [x] Support unique-field correction in place, preserving logical arrival order.
  Undo additions, replacements, retractions and whole provider-answer groups;
  invalidate caches and reconcile the retained forward network correctly.
- [x] Port guided missing-fact collection: prefer rule prerequisites to asserting
  the answer, distinguish rule-local/query variables, carry answers across the
  report, skip already-provable facts, confirm ground additions and accept an
  explicitly typed whole fact without treating it as an inferred proof.
- [x] Offer schema enum/boolean choices by number or literal; parse numeric values
  as numbers, re-ask invalid choices, and stop safely on decline, blank input, EOF
  or cancellation. Handle `/undo` and `/retract` during asking without consuming
  unrelated input or leaving a stranded query.
- [x] Match supported options: `--depth` (reference default 8, 0 facts-only),
  `--min-confidence` (default 0), `--verbose`, `--nlp`, `--offline`,
  `--domain`, `--facts`, `--rules`, `--schema`, `--log-level`, help and version.
  Define application options separately from wdos CLI host flags and VM defaults;
  `--min-confidence` is a reporting policy, not secretly the Lisp CF threshold.
- [x] Implement predicate-dashes-to-words output, annotation/weak-confidence
  wording, variable-predicate fallback and consistent proof/missing-fact labels.
  This is deterministic presentation, not an NLP model or semantic paraphraser.
- [x] Keep logs out of machine-readable stdout; support plain/no-color output.
  Inject logging/credentials explicitly instead of importing a host logger or
  reading the user's environment as a side effect of requiring the package.

**Done when:** finite reference session/CLI transcripts, correction/undo and
guided-ask cases pass, with no implicit disk writes or forward inference.

**Implemented as a bounded offline adapter, not complete micro-expert parity.**
`parity/` is a separate guarded entry; Phase5 remains unchanged. One exclusive
empty-KB lease per VM refuses a second session and foreign mutation; shared-VM
independent contexts are not claimed. Ordered claims/history are separate from
legacy engine order/derived/provenance state. Changes discard stale derived
network state and require explicit `/forward` rebuilding. Component loads
revalidate all components; facts replacement clears history, while fact undo
retains/revalidates current rules/schema. Saves require fresh output.
Provider groups are explicitly injected data only, never live acquisition.
`/why`/`/conflicts`, `/mermaid` and `/online` explicitly refuse Phase9/10/12.
Legacy CF pruning, approved rounding and shared open symmetry remain unchanged.
See `docs/phase-8.md` for APIs, bounds, independent reference/VM/CLI evidence,
failure guarantees and the **unexecuted** physical acceptance gate.
Final frozen validation passes **7,337/7,337 /79 isolated runs**, with175
SHA-identical functional/tool/capture/named-runtime inputs. All7,020 earlier
checks remain; Phase8 adds150 per VM plus17 actual CLI captures. The six
original MiniScript session cases and old24-case differential stay separate.
Final source-free staging also passes317/317 focused engine/CLI checks,
12/12 differential target cases and the6/6 capture audit (114 files, four
status0 validators, empty stderr). No Phase9 implementation or Git staging/
commit was performed.

## Phase 9 — Complete temporal, provenance and conflict behavior

- [x] **Phase9 core sign-off:**20/20 exact benchmarks at `expert-benchmark-E9zLgw`;
  full8243/8243 /94 validated runs with206 SHA-identical inputs at
  `expert-phase9-validation-e0noBF` (961801ms evidence wall); source-free1219/1219,
  36 differential cases,18 unchanged capture audits,213 files/nine validators at
  `expert-phase9-standalone-MaTASl`. Prepared production G3 passes12/12 in that full
  run (`expert-g3-failures-hyd5pR`), with original8s/30s timed budgets and every
  readiness/partial-output/status assertion. Owner Option2/B and G1/G2/G4 remain
  unchanged. Earlier counts/failures below are historical; no Phase10 work or commit.

**Approved G3 harness preparation (2026-12-18):** compile the same13 production
dependencies and12 hash-pinned original entry sources in a separate bounded
setup. Fresh real CLI cases retain original8s/30s limits,45s watchdog and output/
readiness/partial-save/status assertions; module bytes occupy the original
paths, with no source fallback or fake helper. Focused12/12 passes at
`expert-g3-failures-J8dbQu`; cold source7786ms is separate observation, not an8s
pass. Earlier cold failures remain failures. No core/runtime/compiler changes.
Full8243/94, source-free1219+36+18 and exact20/20 remain the final sign-off gates.

**Cost follow-up (2026-12-18):** controlled before19/20 and after20/20 use identical
runtime/compiler/interpreter hashes. Exact reference/rete-24 now passes in2878ms
(transitive phase2326ms), with no weakened annotations or budget changes.
Update-local rejection buckets still verify full input/alpha equality, FIRST
duplicates and failed joins. Scoped per-head reconciliation retains unknown/
above-cap/changed-input fallback. Consensus115 checks now pass per actual VM.
The current sign-off contract is full8243/94 validated isolated statuses plus
source-free1219+36+18, with unchanged input snapshots and actual recorded timings.
The outer orchestration bound is derived from the existing per-invocation bounds;
no evaluator/per-case/output budget changes. Final capture status is authoritative.
**Earlier checkpoint counts and blockers below are historical**, not a replacement
for this contract; see `docs/phase-9.md` and the explicit cost SHA layer.

**OWNER DECISION B (2026-12-18):** same walked conclusion + normalized window
(including endpoint convention) + exact full source tuple defines a derived
consensus scope. Unspecified#f groups only with#f; different windows/sources/
stamps never combine. Compatible50%/60% contributions yield80% while preserving
both strengths, proof paths, bindings and actual leaf provenance. Original
EMYCIN and within-scope threshold behavior remain; repeated activation/support
paths deduplicate. Correlated distinct paths follow the existing CF policy,
which is not probability or proof of independence. Base claims stay individual.
Rejected A would make80% only a projection and alter weak/conflicting belief.
The earlier derived-confidence checkpoint is settled, not a new question.
Revisit only for an approved CF/truth, correlation/calibration, source/time or
persistence-model change with independent tests. Full current validation and
source-free/SHA evidence are still pending; see `docs/phase-9.md`.

**OWNER DECISION — Option2:** uniform individually selected core claims for both
numeric legacy temporal and explicit core assertions; no API-based family
identity exemption. Explicit logical projections keep all evidence. Aggregate
count/sum remain DISTINCT-BINDING. Explicit correction identifies old timeframe/
CF/endpoint; plain CF correction addresses only unambiguous unrestricted/unknown
source data. New windows/sources/CF evidence add claims, exact repeats are idempotent.
See `docs/phase-9.md` for rationale, compatibility delta and revisit triggers.
Current direct identity114/114, consensus101/101 and core83/83 pass per actual VM; focused
knowledge90/backward164/forward124/storage53 also pass per VM.
The pre-decision7781/90-run frozen validation finished with199 unchanged SHA
inputs; the761+36+18/nine-validator source-free result is also pre-decision.
Neither is current acceptance. Owner B settled derived confidence: compatible
50/60 contributions yield80, with both strengths/proofs retained. Current full
8215-check/94-run frozen validation remains required. The source-free artifact
passed1191/1191 engine/CLI checks,36 differential cases and18 capture audits
(210 files, nine validators) at `expert-phase9-standalone-Fcaq6l`.
The current benchmark is19/20: reference/rete-24 exceeds the unchanged budget.
The frozen attempt `expert-phase9-validation-LnGdWO` passed the both-VM suites
and ordinary CLI checks with203 unchanged inputs, but hit the unchanged outer900s
deadline before G3/console were recorded. That is a retained failure, not a full
8215/8215 pass. No final sign-off yet.

**ACTIVE owner-directed redesign:** metadata must be core, not opt-in.
Ordinary assertions default to unrestricted time/confidence1/source#f; the same
backward engine, retained Rete, proofs, canonical saves and default session
commands consume actual claims. No automatic clock/user/provider is fabricated.
Core regression83/83, G1 recovery672/672 and indexing120/120 pass per actual VM.
**Historical pre-Option2/B checkpoints:** the SHA audit preserved145 original
inputs with12 explicit layered changes. Full7773/7773 /90 frozen runs passed before the independently found touching-span
correction; core83/83 and immutable differential24/24 pass after it. Final
7781 catalog and761-check source-free delivery were later recorded before the
owner decisions and are not current acceptance. That source-free run passed761/761 engine/CLI checks,36 differential
target cases and18 capture audits (205 files, nine status0 validators) at
`/tmp/opencode/expert-phase9-standalone-euERVo`. The numeric family-versus-explicit
claim boundary was subsequently resolved by Option2; it is no longer a question.
The checklist and opt-in artifact claims below are **historical**, not completion
of this new requirement; see `docs/phase-9.md` for current API/deltas/gates.

- [x] Finish the Phase 4 annotation decisions into a documented compatible domain
  view. Keep separate annotated claims when required, without losing the engine's
  merged support/CF metadata or changing legacy triple query behavior.
- [x] Provide calendar date/time/datetime and duration operations equivalent to
  the reference: strict versus short parsing, formatting, ordering, seconds
  arithmetic, spans and inclusive/reversed-span containment. Test pre-1970 dates,
  leap boundaries, midnight and mixed kinds without relying on Pharo objects.
- [x] Implement query `@ ?when`, literal-moment filtering and bounded
  `add-hours(has-time(...), n)` evaluation. Pin one clock snapshot per question;
  missing/stale place offsets must not be replaced by the machine's local zone.
  Use an explicit trusted wall-clock/zone adapter or injected facts, not monotonic time.
- [x] Preserve conclusion windows, weakest-link reference confidence and source
  selection in compatibility reports, with actual support witnesses. Keep Lisp
  consensus and richer interval unions available and label policy differences.
- [x] Implement `/why` and `/conflicts` for certainty/source disagreements and
  differing service readings for one subject/predicate/moment. Never merge away
  dissent merely to make the reference report look simpler.
- [x] Track provider provenance separately from typed facts; unchanged later-day
  refresh can replace its old source stamp, differing values remain reported
  disagreements, and typed facts must not be overwritten by a service.
- [x] Test reference-compatible arrival order after removal/reinsertion and unique
  correction, plus backward/forward annotation parity under each documented policy.

**Done when:** time-bound questions, confidence/provenance explanations and
conflict reports are reproducible from fixed clocks and annotated fixtures.

**Implemented2026-12-17 within the explicitly selected offline annotated view.**
`parity/phase9` enables actual diagnostics/questions; default Phase8 and Phase5
remain unchanged, including their historical command-refusal/CLI fixtures.
`expert-session-answers` retains actual claim supports, weak/zero confidence,
first child source and reference meet/else-hull windows; richer inclusive union
and legacy CF/interval APIs are separate named policies. Pure temporal operations
use bounded civil arithmetic, strict/short parsing and explicit one-question
wall/zone snapshots; missing/stale places never become machine-zone readings.
Endpoint-distinct injected provider data and authored data remain separate,
including unique-field dissent; updates/removal/reinsertion/history remain leased
and bounded. No acquisition/registry/HTTP/diagram/notebook/editor was added.
136 checks per actual VM,6 exact compiled CLI cases and12 independent original
MiniScript cases (24 target cases) pass. See `docs/phase-9.md` for exact APIs,
format/positive-forward scope, history/failure policy and final frozen/staged
validation artifacts. Historical Phase7/8 evidence is not regenerated; later
implementation SHA changes are explicitly layered in `phase9-delta.json`.
Final frozen validation passes **7615/7615 /88 isolated runs**, preserving all
7337 earlier checks, with194 SHA-identical inputs before/after. Phase8's175-input
audit retains169 unchanged plus six explicit later deltas; all named runtime
inputs and historical reference/expected fixtures remain unchanged.

## Phase 10 — Inspectable forward API and offline diagrams

- [x] **Phase10 complete within documented offline scope:** fixed private runtime
  `wdos-runtime-fR491a`,379 copied files and454 verified runtime/external inputs;
  full8626/8626 /101 validated status0 runs with669 SHA-identical inputs at
  `expert-phase10-validation-c6YV4A`; source-free1602+36+18,227 unchanged files/
  eleven validators at `expert-phase10-standalone-v53pzj`;20/20 same-runtime
  benchmarks at `expert-benchmark-6OyxqT`. Prepared real G3 remains12/12 with
  original timed budgets and source identity. Actual full/stage metadata dates
  are2026-12-19T00:03:23.157Z /00:22:23.226Z, not assumed developer dates.
  All454 inputs match across gates; no mutable-origin lookup, semantic/runtime
  change, source-oracle rewrite, automatic retry, stage/commit or Phase11 work.
  Earlier pending/failure notes below are historical; see `docs/phase-10.md`.

**Owner-authorized fixed-runtime qualification planned:** private
`/tmp/opencode/wdos-runtime-fR491a` has379 source/data/assets files, identical
before/copy/after hashes,111 CLI/VM seeds, no source symlinks/Git/environment/
home images/keys/caches. Origin57665567... is dirty working-tree metadata, not
a clean release. Node/Python system dependencies are pinned and verified.
No origin edits or coordination; same **8626/101**,1602+36+18 and20/20 gates,
same evaluator/per-case/output budgets and production G3 fixture. The first
unused incomplete inventory was refused at seed preflight, not extended/reused.
See `docs/phase-10.md` for manifest/digest/isolation limits; completion pending
the explicitly planned immutable-snapshot runs, not historical focused passes.

**Qualification blocked, not complete:** current full capture
`expert-phase10-validation-evlwp6` (actual metadata2026-12-18T22:45:49.906Z)
validated82 runs/7538 checks, then the runtime VFS import failed at `vfs.js:545`
(`toastProvider` outside its closed class). `node --check` confirms the shared
runtime is invalid; no expert assertion or aggregate timeout caused this failure.
It remains a failed capture. Runtime src/lib/host/seed tracking is now explicit;
the shared runtime must be repaired/frozen before full/staged qualification.
No runtime edits, automatic retries, budget changes or Phase11 work were made.
The subsequent stage `expert-phase10-standalone-mCXpBQ` is also a retained failure:
its runtime guard detected `lib/documentation.lisp`/`lib/editor-file.lisp` edits
during a passing run-phase8 validator. VFS was repaired externally and the seed
had changed; stable current-runtime full/staged/benchmark qualification is still
required. Neither capture is Phase10 completion.

**Implemented surfaces; final qualification pending.** Parent's47-check graph
prototype is preserved. `parity/network.lisp` adds owned exact core edits, one
bounded hold/history group, actual retained inspection/proofs/statistics and
explicit reconciliation, not a reinstall masquerading as incremental behavior.
Retained mode is explicit; legacy default mutation is unchanged. Schema changes
are full-network boundaries. Data/no-op/foreign/fault/unknown/limit policies are
documented in `docs/phase-10.md`; no callback rollback promise or new input owner.
`parity/diagram.lisp` keeps full metadata per visual triple, typed IDs and bounded
escaped Mermaid/SVG; endpoint/self-loop fixes make arrows visible. Separate legend
layout is an explicit reference adaptation. Standard `/mermaid`, `/network` and
fresh pair export are real, with no auto infer/load/write/network/browser/picker.
Both-VM focused47+95+43 checks and13 exact real CLI/export/XML cases pass.
Full8626/101, source-free1602+36+18, current SHA layer and20/20 regression
benchmarks remain required before marking Phase10 complete. No Phase11+ work.

**Started:** `parity/diagram.lisp` provides pure bounded graph/Mermaid/SVG
builders and copied session snapshots; `test-phase10-diagram.lisp` covers the
initial shape/security/family contracts. See `docs/phase-10.md`.
The task group remains open until retained-network APIs, command/export
integration and complete acceptance are implemented.

- [x] Add session-level equivalents of retained network add/retract/hold, facts,
  derived-by-predicate, reasons, explain, skipped/unsupported diagnostics and
  join statistics. Distinguish explicit reconciliation from any separately
  selected auto-advance API, preserving the default inference contract.
- [x] Test caller-owned versus derived claims, multiple justifications, removal
  and reassertion, batched hold, unchanged-input no-op, rule-triggered rebuild
  and stable listing order. Do not artificially skip rules our engine supports.
- [x] Provide pure Mermaid text and standalone SVG builders from facts/schema/
  rules. Text object fields become relations; typed scalar values become node
  attributes; unknown schemas fall back to edges; non-ground facts are skipped.
- [x] Detect a symmetric relation from its swapped-field rule, not a hard-coded
  predicate list. Preserve directed arrows otherwise and avoid duplicate links.
- [x] Escape labels, generate collision-safe node IDs, lay out generations and
  relation labels, and bound nodes/edges/output. SVG must contain no script,
  external resource or executable markup supplied by a domain.
- [x] Implement `/mermaid` text output and explicit `.mmd`/`.svg` export with
  supported failure-safe writes; no external renderer, network or automatic
  browser launch. Test partial-write preservation and both file destinations.

**Done when:** retained-network witnesses pass and independently checked
Mermaid/SVG diagrams render the family and adversarial label fixtures offline.

## Phase 11 — Compatible service documents and declared reply mapping

- [x] Implement a bounded data-only `.grfon` reader/writer for the reference service
  documents. GRFON is not Lisp or JSON: test singleton/empty collections,
  separators and boolean conventions explicitly; never evaluate declarations.
- [x] Port fragment resolution: typed `groups`, `@name`, `use` with local wholesale
  override, stable name-keyed parameter merge, `takes` arguments and typed
  `<placeholder>` substitution. Refuse cycles, missing/wrong-kind references,
  unknown keys, bad argument counts and excessive expansion.
- [x] Maintain one machine-readable schema for allowed keys/list positions and
  descriptions, including the reference describe surface for editor diagnostics.
  Freeze the three shipped `services/*.grfon` and resolved-map expectations.
- [x] Discover documents in deterministic filename order from an explicit services
  folder; validate before registry installation. Imports, scanning and resolution
  alone must never send a request.
- [x] Implement GET parameter validation/coercion for text/int/number/enum/bool/
  coordinates/csv/date/datetime, defaults/ranges/required values, unknown-parameter
  behavior, URL encoding, per-endpoint hosts/keys and secret redaction.
- [x] Map reply refusal, required identity, generated/joined subjects, `about`,
  request bindings, typed JSON paths/fallbacks, `each`/`eachMode`, `once`, parallel
  `series`, coordinates/labels, moments/spans and confidence. Report skipped fields
  rather than inventing values; refuse incompatible units/identity before effects.
- [x] Port stable entity IDs with independently checked normalization/hash vectors,
  empty-identity refusal and preservation of IDs supplied by services.
  Never claim hashes prove real-world identity or eliminate all collisions.
- [x] Test document round trips/resolved maps, malformed JSON/paths, unequal series
  lengths, unit disagreement and complete validation before installing reply facts.

**Done when:** all three reference service documents resolve and transform canned
replies into expected annotated `.kb` facts without MiniScript or network access.

Complete qualification:225/225 per actual VM, including the unchanged40
UID checks; three exact resolved maps/roundtrips and22 independent canned facts.
The current9092/113 full catalog and2068+36+18 source-free gates passed with747
and267 unchanged inputs respectively. See `docs/phase-11-signoff.md`; the ten-file UID
checkpoint and every historical manifest/oracle remain unchanged.

## Phase 12 — Provider registry, acquisition and fresh-reading lifecycle

**Complete within scoped acceptance:** see `docs/phase-12-signoff.md`.
The qualified candidate uses the committed legacy/singleton core and Phase12
overlays, excluding unrelated context-system work. Scoped commits remain.
The history below records earlier incremental status.
`services/providers.lisp` implements explicit owned
acquisition with injected transports, ordered matching, bounded dependency
resolution, attempt memory and grouped undo. Four owner-authorized HyperSpace
documents are copied separately from the unchanged Phase 11 pins. Optional
`net-transport.lisp` and `credentials.lisp` provide explicit compiled-Tauri
selection and mounted-file credential handoff; the maintainer host GEOCODE
search passed HTTP200 and compiled memory-only reply admission/undo.
See `docs/phase-12.md`; full acceptance and live Tauri remain open.

**Compatibility decisions:** `current-user`'s exact known MiniScript body is
adapted to an explicit host callback, never executed; revisit only with a
separately designed safe script host. Positive held city/country confirmation
is required before online geocode rebinding, even when the reply omits it;
revisit only with independent namesake-safe identity evidence. Typed request
fields outrank provider readings. Credential thunks/contexts are transient,
not image-safe; there is no automatic `.env` lookup or default key access.
The user deferred CARTO basemap images, which are not external fact acquisition.
Provider-context undo forgets its attempt; ordinary session undo is reconciled
on the next context check. `services/online.lisp` and the separate guarded
`services/cli.lisp` now integrate explicit online mode, shared-reader asking,
hard offline, attempts, finite `/where`, and one cumulative question budget.
Context schema/rule/settings/day changes invalidate attempts; configuration
changes during callbacks refuse the reply, without rolling back the callback.
Focused209/209 checks per evaluator and4/4 actual compiled CLI cases pass.
Focused source-free acceptance passed868 actual-VM checks (including unchanged
Phase 11 regression suites),24 host checks and4 CLI cases with312 unchanged
files; evidence is recorded in `docs/phase-12.md`.
The `.grfon` directory is `services/providers/`; copied provenance is unchanged.
Full-catalog and separately isolated native acceptance remain open.

**Current extension:** focused280/280 per evaluator (including actual binary-port
transport/cleanup/deadline checks and all24 Open-Meteo endpoint preparations),
33 host cancellation/deadline checks, six exact compiled CLI cases, and two
actual pending-provider CLI signal cases pass. The finite canned example has
honest fixture sources and exact16-fact output. The planned additive full catalog
is9693/122; expanded source-free is1010+33+8. Both pre-endpoint gates have now
passed:122 runs/773 unchanged inputs and318 unchanged source-free files.
The manifests are recorded in `docs/phase-12.md`; they do not qualify later edits.
The native transport uses documented connection controls to bound both head and
body silence, plus an observed total deadline. Blocked-read overrun and native
redirect/physical cancellation qualification remain explicit limits.

**Freshness decision:** retain disagreement in core claims, but omit old online
proof paths when typed/today's data answers the same subject/predicate/exact
window. Do not let stale values keep proving contradicted rules; never equate
different historical windows. Revisit broader proof/normalized-window policy
only with independent evidence, not by deleting dissent or changing core inference.

**Endpoint extension:** all24 explicit Open-Meteo endpoints and allten advertised
capabilities pass656 checks per evaluator, including exact independently authored
claims, binary-port decoding, request selection, grouped undo/repeat/refusal and
unrelated data preservation. The declared previous-runs/single-runs hosts were
missing from both allowlists; add only their exact HTTPS origins. Fourteen host
checks preserve destination/credential refusals. No `provides` is invented for
explicit-only endpoints and no live HTTP is claimed. Development stayed in a
disposable copy until the earlier full gate passed unchanged.
The extended catalog passed11019/11019 across125 runs with776 unchanged inputs.
The source-free gate passed2322 VM checks +47 host checks +eight CLI/cancellation
cases with321 unchanged staged files; integrated functional inputs match.
Verified evidence is recorded in `docs/phase-12.md`. Live compiled-Tauri acceptance
remains open, so Phase12 is not signed off.

**In-VM automation:** guarded `examples/provider-acceptance.lisp` runs56 finite
canned checks without HTTP/credentials/writes and cleans up only its acquired
session. Both actual evaluators pass repeated runs, malformed-fixture cleanup
and existing-owner preservation; the isolated compiled CLI passes too.
The user has separately passed the step-by-step canned IP lifecycle in compiled
Tauri and reported the one-command56-check program passing there, not live
networking or debugger interruption. The earlier full catalogs predate this example.
The separately isolated native card now has a one-call30-check public-geocoding
subset with no API key, `.env` or IP-location lookup. Both evaluators pass its
injected model and failure cleanup. On2026-12-19 the user confirmed a separately
isolated compiled Tauri environment and reported this30-check live run passing.
This accepts only the public-geocoding/repeat/undo/reacquisition/cleanup subset;
native timing/redirect/debugger/key-bearing/forecast checks remain open.
The separate36-check native forecast runner now automates public Paris geocoding,
24-hour temperature/precipitation units/windows/metadata, repeats and grouped undo.
Its injected model and partial-acquisition cleanup pass in both evaluators.
On2026-12-19 the user reported the36-check live forecast run passing in the
isolated compiled Tauri VM. Forecast acquisition/metadata/repeat/undo/cleanup
are accepted for that run; no forecast accuracy, timeout/redirect or debugger
acceptance is claimed.
Controlled debugger automation now holds an unread response body outside provider
guards and reports17 checks per Continue/Abort branch after automatic cleanup.
Four real nested-debugger runs pass68 checks with injected bodies in an interactive
compiled worker/production console, plus foreign-owner and malformed-body cleanup.
On2026-12-19 the user reported both17-check live Continue/Abort runs passing in
the isolated compiled Tauri VM. Controlled body staging/admission/undo/closure
and unwind/session cleanup are accepted for those runs. Physical Host+C,
pending-network interruption, native timing/redirect and general/raw input
recovery remain open.
The26-check native keyed-geocode runner now uses an explicitly selected `.env`
for two public Eiffel Tower searches, with absent-key refusal, redaction,
source/metadata, repeat/grouped undo/reacquisition and cleanup checks. Dummy-key
models and refusal cleanup pass in both evaluators. On2026-12-19 the user reported
the26-check live run passing in the isolated compiled Tauri VM; credential handoff,
keyed admission/redaction/repeat/undo/reacquisition and cleanup are accepted for
that run, with no key value disclosed to the agent. Native timing/redirect,
physical Host+C and pending-network interruption remain open.

**Redirect gap (source audit2026-12-19, opt-in fix implemented):** the shared native reqwest client
follows redirects by default (up to ten), while the provider allowlist validates
only the original URL. The device previously had no provider-selected no-redirect option.
Live keyed workflow success does not establish redirect containment; no key
exposure was observed. Closing this requires an explicit native per-request
refusal mode plus controlled redirect witnesses, preserving ordinary `net`
defaults. The user authorized this change; device `redirect error`, capable
transport marking, distinct native no-redirect commands/client and Expert opt-in
are now implemented. Five Rust loopback tests, network/manual checks and six
actual-VM Expert cases pass. Older transports/backends refuse before HTTP without
fallback. The isolated app/page must be rebuilt; prior live passes do not qualify
the changed transport. The later46-check screenshot records rebuilt-app loopback
redirect/fault/timeout acceptance for that run; physical pending-request cases remain.
The first implementation missed Tauri build-manifest/main-window grants, causing
real IPC body opens to fail despite client unit tests. Registrations are corrected
and regression-tested; the native debug executable is rebuilt. A generated-authority
test now verifies local-main access and other/remote
denial (six Rust redirect/permission tests pass). Full app restart
and the user's fixture rerun are still required; page/Lisp reload is insufficient.
Never widen the provider allowlist or mistake a late URL check for
preventing transmission. This is a `wdos` implementation change, not a parser
extraction or another canned-only acceptance check.

**Controlled network automation:** the temporary capability-scoped loopback server
and46-check VM runner now cover all five same/cross-origin redirect refusals,
default-follow controls, head/body-idle timeouts, HTTP/JSON/encoded-body limits,
closure and recovery. The compiled Node-bridge model passes with no retained
handles/connections. The genuinely pending provider runner plus verified
Continue/Abort helpers passes all four cases/92 checks in an interactive compiled
worker and real loopback requests, synchronized to unsettled Host calls.
Physical Host+C and the rebuilt native Tauri bridge still need user observation.
Final test registration/frozen-input qualification must include these additions.
The real Tauri body-idle check exposed the device body pump losing native timeout
classification (`invalid -7` instead of `busy -8`). A failing regression reproduced
it; the body pump is corrected, ordinary failures stay invalid, and terminal
timeouts never become EOF. The Node model now enforces transport head/idle
deadlines too. The46+92 checks pass without weakening assertions; the real app
must reload the rebuilt page and rerun the suite before acceptance.
The seventh native test verifies partial-body timeout metadata, no end event
and real TCP closure; all seven native tests pass. This adds coverage without
relaxing the live fixture's busy requirement.
On2026-12-20 the user supplied a screenshot of the rebuilt isolated Tauri app
passing all46 loopback checks and cleanup, with head/body observations1013ms
each. Redirect refusal/default-follow, faults, timed waits and recovery are
accepted for that run; physical pending-request Host+C and final frozen-input
validation still remain. No broader timing/platform certification is inferred.
The user also reported the native23-check head Continue case passing after
physical Host+C and the pending-state/release helper, followed by the23-check
physical head Abort case and both23-check physical body Continue/Abort cases.
All four cases/92 checks are user-reported passing in rebuilt isolated Tauri.
Accepted scope is pending-state verification/interruption/branch behavior,
closure/cancellation, busy restoration and owned cleanup for those runs, not
general/raw input or broader platform/hardware qualification.
The user reported the final no-redirect-build public smoke rerun passing:
30 public-geocoding,36 forecast and26 keyed-geocode checks with cleanup and no
key disclosure. The requested rebuilt-Tauri live profile is accepted within its
recorded scope. Runner registration, frozen-input qualification and scoped
completion commits remain.
Final qualification is isolated from the user's in-progress context-system core
changes: committed4d6fa92 core/peers plus Phase12 overlays, without overwriting or
reverting user work. Historical9092 cases/pins/budgets remain unchanged.
The current575-file runtime/native-source/manual capture has its own Phase12 pin,
explicitly a private dirty-working-tree artifact, not a clean release.
Final plans:11921 checks/cases/134 runs; source-free3126 VM +89 host +64 CLI
checks/cases/17 validators. Both passed unchanged:1631 catalog inputs and341
source-free files. Final evidence and boundaries are in `docs/phase-12-signoff.md`.

- [x] Implement ordered `provides` matching, unknown-slot/literal discrimination,
  `about` rebinding and `from` predicate/term request filling. Generated IDs are
  not sendable place names; declared request parameters alone go on the wire.
- [x] Resolve missing request fields through other declared capabilities before
  asking the user, with one cumulative dependency/step/call budget. Refuse cycles,
  stop after success, fall through failures and never contact providers for
  irrelevant goals. Keep this orchestration outside the pure inference engine.
- [x] Connect explicit online sessions to wdos `'net` on compiled Tauri, with
  bounded bodies/timeouts, checked status, cleanup and cancellation. Capability
  refusal on browser/CLI is visible; injected transports cover both VMs offline.
- [x] Implement request-attempt memory, repeat-question suppression, whole-answer
  undo and forgetting the originating attempt. Distinguish attempts from reusable
  valid data and do not promise retry/cache features the reference has not built.
- [x] Prefer fresh facts when filling requests, refresh relevant earlier-day
  provider readings, fall back to old facts only when refresh cannot answer and
  emit one stale note per actually used reading. Keep typed facts authoritative.
- [x] Test disagreement versus same-claim refresh, invalid-reply atomic refusal,
  one reply's grouped history, failures followed by another provider, offline
  zero-call behavior and unchanged unrelated facts.
- [x] Provide the reference IP-location, geocode search/reverse/fallback and
  Open-Meteo endpoint capabilities from compatible declarations. Check city/
  country/name agreement including missing city and normalization cases; never
  silently forecast for a namesake.
- [x] Provide an explicit finite location-to-`.kb` example equivalent to `where.ms`
  and fixed-response weather examples with units and time windows. IP location is
  approximate network location, not GPS; never fetch it at package import.
- [x] Inject keys through an explicit trusted host adapter; test absent-key refusal
  before transmission and redact logs/URLs. `.env` interoperability is optional
  and explicit, never access to the user's personal credentials by default.

**Done when:** canned acquisition/refresh/undo chains pass in both VMs, and
separately authorized compiled-Tauri checks prove the supported live workflow.

## Phase 13 — Notebook file and engine protocol parity

**Headless scope accepted (2026-12-20):** `notebook/file.mjs`,
`protocol.lisp`, `host.mjs` and `cli.mjs`, documented in `docs/phase-13.md`.
The final source-free headless gate passed1017/1017 checks/six validators,
358 unchanged source files and650 runtime/dependency inputs, including the
current owned-state core's session/provider regressions.
Evidence: `/tmp/opencode/expert-phase13-gate-LCBBn3/manifest.json`.
All staged sources matched the working candidate after qualification; only
completion documentation changed afterward. Headless implementation committed
as548f8ea; later native additions remain uncommitted.
This is not a re-label of Phase12's isolated historical11921-check candidate.

**Compatibility decisions:** retain version-1 source-only JSON and reference
output/failed/draw/done/numbered-ask markers. Strictly reject unsupported file
versions/shapes rather than silently coercing them. Escape literal marker-like
payloads with one backslash at both peers; old unmodified controllers do not
decode those literals. A next-cell start during an ask declines that ask and is
retained, never swallowed. Collect complete bounded frames before effects, but
preserve per-line refusal/continued execution with no cell rollback claim.

Use a fresh compiled VM per notebook, not the narrower backward-only shared-VM
context API. One active cell/32 queued; queued cancellation does not execute,
running cancellation/restart/close discards unsaved state and settles jobs/asks.
Epochs invalidate late callbacks. Sources and selected domain snapshots are
read-only, dotfiles/environment keys are omitted, and no personal init loads.
The CLI is hard offline; `/online`/`--online` cannot grant network capability.
Native-online attachment is now implemented by `notebook/native.lisp` and
`native-host.mjs`: a same-origin actual-Tauri factory, fresh readonly memory home,
compiled worker and lazy `/online` provider context. Trusted caller selection
supplies declarations/day/optional credential text; no OS file/environment read.
It shares the controller/protocol with the plain hard-offline CLI.
Native compatibility: day and adapter/credential selection are trusted host
configuration, not cell arguments; `--online`/`--day` refuse. On attaches once,
Off retains facts/attempts but prevents acquisition, and restart loses unsaved
state/attachment. The existing provider kernel requests selected credentials
before any acquisition (including public/local), not only keyed requests.
No automatic dotenv/OS environment lookup is added. Native stream cancellation
is idempotent; public virtual exit precedes termination to refuse late handles.
The expanded gate passed1122/1122 checks/eight validators, with365 unchanged
staged sources matching the live candidate and650 unchanged runtime/dependency
inputs. Evidence: `/tmp/opencode/expert-phase13-gate-1qoSRP/manifest.json`.
Only completion documentation changed afterward. This qualifies injected native
adapters/actual compiled hosts, not physical Tauri or the Phase15 full matrix.
Physical native factory/page acceptance remains unverified; see the separately
authorized card in `docs/phase-13-native.md`. No app was launched automatically.
Phase14 editor work and Phase15 differential sign-off remain unstarted.

- [x] Support version-1 `.kbnb` JSON cells with kind/language/source and no saved
  execution output. Reject unsupported versions/shapes and preserve Markdown.
- [x] Add a guarded notebook host sharing the session dispatcher and ask logic.
  Accept `<<kbnb:cell>>` framing and emit compatible output/failed/draw/done
  markers, numbered asks and answer/decline handling, with exact finite witnesses.
- [x] Bound framing/source/output, handle marker-like user text without protocol
  injection, and reject stale ask IDs. An unfinished/failed cell must not consume
  the next cell's source or strand the stream.
- [x] Keep one session per notebook and one cell executing at a time; cancel queued
  cells without running them. Define running cancellation, restart and close
  semantics explicitly—forced VM termination may discard unsaved session changes.
- [x] Refuse cell `/exit`; restart belongs to the host. Preserve `/verbose`/`/nlp`
  settings across cells, schema-guided asks, Mermaid/SVG MIME output and continued
  execution after a refused line. Use actual single-pass inference for output.
- [ ] Default notebooks to offline/no acquisition; `/online` explicitly attaches
  capabilities and cannot override a hard `--offline` policy. Use an isolated
  network-capable host only where supported; a plain CLI protocol host stays offline.
  **Implementation complete, native acceptance pending:** CLI is always hard
  offline; the trusted native entry attaches only on explicit `/online`, refuses
  unsupported/hard-offline before discovery, and keeps selected credentials lazy.
  The actual compiled host is tested with injected HTTP; physical factory/page
  acceptance is separate and full Phase13 native parity is not signed off.
- [x] Test decline/EOF, stale answers, cancellation/restart, settings/domain change
  invalidation, two-notebook isolation and unchanged authored domain files.

**Done when:** compatible files and protocol traces work with the real compiled
engine, not only a fake controller, and no notebook implicitly writes or fetches.

## Phase 14 — Editor and console host integration

**Implementation candidate (2026-12-20), testing deferred by user direction.**
`editor/` now contains an independent optional notebook provider, compatible KB
grammar, separate GRFON highlighting, explicit runtime/Node24/domain configuration,
workspace-trust gates, bounded compiled sessions, nonce-scoped Answer/Skip boxes,
coalesced streaming, Stop/Restart and strict static SVG rendering. Explicit service
describe/validate actions use the actual compiled Lisp resolver; Testing-panel and
CLI discovery/filter/run adapters retain per-case summaries and refusal statuses.
No editor installation, launch, test run or native/credential access occurred.
`docs/phase-14.md` records the deferred acceptance card.

**Compatibility decisions:** do not replace an installed extension or file
association; use `wdos-expert-notebook` as an optional Open With provider while
retaining the KB language ID. VS Code must select an absolute standalone Node24+
executable, never Electron/ambient MiniScript. Editor notebooks remain permanently
offline even in trusted workspaces; native attachment belongs to a separate
supported host. Config/domain changes close the old snapshot, running cancellation
discards the VM, and a stopped session requires explicit Restart. Diagram HTML/
scripts/styles/external resources refuse rather than render unsanitized. Service
validation is explicit data-only work, not auto-execution on keystrokes. Original
Lisp test names are discovered statically; each selected body runs in a fresh VM,
with zero/missing/multiple/nonzero summaries refusing. Coexistence dependencies
are copied only from explicitly packaged source trees.

- [x] Choose an isolated integration path: extend a compatible knowledge extension
  with a selectable wdos backend or provide a separate adapter. Do not silently
  replace the user's installed MiniScript extension or modify its checkout.
- [x] Preserve `.kb` highlighting/language configuration and `.kbnb` open/create/
  serialize/run/restart/stop behavior. Treat service `.grfon` diagnostics and the
  source-derived schema description as an explicit authoring surface.
- [x] Provide live ask boxes with context/Answer/Skip, streamed text, failed-cell
  status, SVG/Mermaid output and serialized runs; closing/restarting must resolve
  outstanding asks. Sanitize rendered output and require workspace trust before
  executing source or enabling network.
- [x] Define project/domain/runtime configuration for wdos without requiring
  `MINISCRIPT_EXE_PATH`; changing it starts a fresh session. Keep the editor host
  separate from both core runtime code and the existing wdos Lisp extension.
- [x] Add a test-discovery/run adapter with per-case records, file/name filtering,
  explicit nonzero/missing-summary failure and no-match refusal. Preserve useful
  Testing-panel behavior without claiming the runtime/compiler's tests are ours.
- [x] If a richer in-console workbench is useful, use the optional wdos
  `(require 'console-ui)` standard library, never revive `/home/ui` copies.
  Keep the line/CLI application usable without it; one UI loop owns its restoring
  screen/input, and scopes close before images. This is host adaptation, not a
  prerequisite for protocol parity.
  **Decision:** the independent notebook editor supplies the richer workbench;
  another console reader/screen scope is not needed. The ordinary CLI stays usable.
- [ ] Run controller/protocol/serializer fixtures plus a separately authorized
  manual card for actual VS Code and supported Tauri/browser presentation.
  Fake VS Code tests do not certify real rendering, keyboard or platform behavior.

**Done when:** users can author domains and run isolated notebooks against wdos,
with clear lifecycle/capability limits and separately recorded physical acceptance.

## Phase 15 — Differential sign-off and feature-parity release

**Release infrastructure implemented; acceptance intentionally pending.**
`release-plan.mjs` and `run-phase15.mjs` provide a plan-only default and an explicit
final frozen-copy run: original catalog, current notebook gate, editor adapters,
independent answer/metadata differentials, existing scaling and finite retained
updates/diagrams/canned-series/tours. Every result/refusal and unchanged-input
snapshot is retained; no fixture refresh, retry-as-pass, network or physical
automation is added. `package-phase15.mjs` creates only a fresh self-contained
candidate with explicit frozen runtime, extension/resources, fixtures/provenance/
notices and copied coexistence dependencies. `tours/` adds finite offline examples.
No tests/benchmarks/package/install/publish commands were run in this increment.
See `docs/phase-15.md` and its additive55-capability `phase-15-matrix.json`.

**Compatibility decisions:** historical runtime pins/capture/decision files remain
unchanged; current implementation is an additive overlay, never a relabelled
historical pass. Explicit tests and physical cards still block full parity.
The extension remains private/UNLICENSED pending owner licensing review; existing
third-party/runtime notices stay intact. A package is not permission to install
or publish. Family/scaling and metadata-bearing canned series are finite benchmark
workloads, not general speed/latency/RSS claims. New roadmap semantics remain out
of scope.

- [ ] Complete the Phase 7 matrix with passing evidence, intentional differences
  and any remaining host gaps. A deferred required feature blocks full parity;
  name a narrower milestone instead of marking it complete.
- [ ] Run the original Lisp regressions plus domain, session, temporal, Rete,
  diagram, declaration, provider and notebook fixtures in fresh bounded VMs.
  Compare reference answer sets/metadata, text/protocol contracts and state effects,
  not just suite counts or performance anecdotes.
- [ ] Validate extension/controller and actual compiled protocol-host tests; keep
  live HTTP and physical editor/Tauri acceptance as separate explicit gates.
- [ ] Benchmark reference-style family scaling, unchanged updates, add/retract/
  hold, rule replacement and diagram/series processing with frozen clocks.
  Record host/evaluator/limits and no unsupported “faster than MiniScript” claims.
- [x] Package Lisp/runtime fixtures without sibling-checkout dependencies. Pin
  domain/service provenance/licenses, test notices, help/examples and the parity
  matrix; preserve existing source and user data.
- [x] Publish finite offline tours for family, guided asks, correction/undo,
  conflicts, forward reasons, diagrams and notebooks; live tours require explicit
  online selection and describe where credentials/location data go.
  **Authored local tours only:** no external publication; acceptance is deferred.
- [x] Leave future micro-expert roadmap ideas—new constraints, fuzzy predicates,
  embeddings/chat models, retry/backoff/cache policies, max-age settings and
  persisted attempts—outside the parity checklist unless separately approved.

**Done when:** every implemented-reference capability has reproducible acceptance
or an expressly approved host/semantic adaptation, with no blanket certification
of untested platforms and no regressions in the stronger Lisp engine.

## Deferred work and decision gates

- **Independent expert sessions:** required for Phase 13 notebook isolation;
  per-notebook fresh VMs may satisfy it. A shared-VM context API remains a separate
  decision. Do not bind global engine state invisibly to a chatbot.
- **ELIZA integration:** optional explicit adapter only after standalone acceptance.
  Authored facts/query templates must be separate from user text, and explanations
  must expose actual inference. No natural-language-to-Lisp evaluation or changes
  to ORIGINAL's deterministic policy.
- **Other NLP analysis:** source `lisp-expert/nlp/` contains a separate annotation/
  parser project; it is not a dependency or part of this expert migration.
- **Weather:** source `weather/` is a separate optional consumer. Offline fixtures
  remain useful for temporal regressions, but its Pharo REPL/client port is not
  required by micro-expert parity. Phases 11–12 implement the reference's declared
  services instead, with wdos `'net` and explicit host acceptance.
- **Logging/io/system:** do not migrate whole supporting frameworks just because
  source demos import them. Add narrow adapters only for an established need.
- **New features:** multi-interval/OAV/settings persistence, automatic inference,
  incremental built-in adapters and Prolog extensions require separate decisions
  after source behavior has been preserved.
- **Format versus engine parity:** adopting micro-expert's domain files does not
  require services/notebooks for the first migration milestone. They become
  required parity surfaces in Phases 7–15. MiniScript itself, exact cosmetic proof
  layout and known reference bugs remain outside the target; broader `.kb`
  behavior must have explicit compatibility decisions, never silent omissions.

## Evidence and references

- Source: `lisp-expert/CLAUDE.md`, `expert/README.md`, `expert/TODO.md`,
  the ten expert implementation files and their test suites,
  `specs/00-libraries-and-tests.md`, `specs/01-console-views.md`,
  `specs/02-comparisons.md`, and `run-tests.sh`.
- Domain source: `/home/trey/projects/micro-expert/data/schema.kb`, `facts.kb`,
  `rules.kb`, `README.md`, `docs/wiki/kb-grammar.md`, `src/knowledge.ms` and
  `test/schema.ms`. Review found format/semantic differences; no MiniScript or
  migrated Lisp domain tests were executed for this task-list update.
- Parity review: micro-expert `src/session.ms`, `options.ms`, `temporal.ms`,
  `rete.ms`, `mermaid.ms`, `uid.ms`, `location.ms`, `where.ms`, `providers.ms`,
  `notebook.ms`, `services/*.grfon`, `src/services/`, `test/run.ms` and its case
  inventory; `docs/provider-documents.md`, `docs/provider-schema.md`,
  `docs/wiki/07-the-notebook.md`, `08-declaring-a-service.md`,
  `vscode-knowledge/README.md` and `TODO.md`. Source/doc review only; no reference,
  live-service, editor or migrated-runtime checks were executed for these phases.
- Target conventions: `lisp-wdos/nlp/README.md`, `dev/nlp/README.md`,
  `dev/nlp/run-eliza-tests.mjs` and `nlp/eliza/TODO.md`.
- wdos: `docs/manual/04-source-files.md`, `08-glossary.md`,
  `10-hash-tables.md`; `src/cog/interpreter.js` library/global-cell behavior,
  `src/cog/builtins.js` require, `lib/compiler/compile.lisp` library handling,
  `lib/compiler/runtime.lisp` require, and `lib/test.lisp`.
- Consult manual chapters 3, 5, 6, 12 and 13 before implementing the corresponding
  storage/image/cleanup/console/network adapters. Documentation/source inspection
  for this plan is not an executed migration or runtime certification.
