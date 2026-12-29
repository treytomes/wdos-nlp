# Phase 1 — frozen contract and compatibility evidence

Reviewed and executed **2026-12-16**. Only Phase 1 is implemented.

## Provenance and redistribution gates

| Input | Pinned revision / evidence |
| --- | --- |
| lisp-expert | `9af692cc77d756cd12ad51c3f05708090f0cb6ed` |
| micro-expert | `274dda965bd1fdadc7274c6241abef9d8d3267a8` |
| wdos used for probes | HEAD `c6fb742f5ce31464e62cbd1c3b3fcbf50bed415a`, **with existing uncommitted changes**, not a clean-release certification |
| Instructions | No applicable `AGENTS.md` found in target/source trees or target ancestors checked; source `CLAUDE.md` reviewed. wdos skill, manual index/map, chapters 4/6/10 and relevant glossary entries read before probes. |

The source/export/suite/name inventory is
`dev/nlp/expert/source-inventory.json`. It reads **pinned Git blobs**, not mutable
source files, using wdos's reader for static structure only. It records hashes,
imports and imported export names, global definitions/setters, macro symbols,
qualified accesses, source collisions and a target name for every binding.

**lisp-expert reuse is authorized for this migration.** On 2026-12-16 the user
confirmed: “`lisp-expert` is mine. That's all the authorization you need.”
The absence of a notice in the pinned source is recorded, not a remaining blocker.
This authorization permits the requested copying/adaptation; it does not invent
a public license or change the source checkout. No engine or suite bodies have
been copied into the port. Original execution captures are now recorded below.

micro-expert's root `LICENSE` is MIT, copyright 2026 Trey Tomes. Its three data
files are frozen **byte for byte**, including comments, UTF-8 and final newlines,
at `domains/family/`; the complete notice accompanies them as
`LICENSE.micro-expert`. `provenance.json` pins SHA-256 and byte lengths. The normal
probe runner needs neither original source checkout. The optional inventory
regenerator needs both source repositories and never executes them.

## Source and suite inventory

The ten top-level files contain **508 top-level binding definitions**, including
the macros. Counts below are static facts, not coverage or executed check totals.

| Module | Definitions | Exports | Role |
| --- | ---: | ---: | --- |
| knowledge-base | 84 | 45 | OAV/SPO stores, CF, intervals, recency, hooks |
| inference-core | 74 | 32 | Rules, validation, unification, support, agenda |
| backward-chaining | 89 | 18 | Queries, memo, time, negation, aggregates |
| forward-chaining | 101 | 3 | Rete, agenda, truth maintenance |
| explanation | 63 | 13 | Proofs, tracing, missing facts, questioning |
| persistence | 25 | 2 | Legacy version-1 data serialization |
| names | 2 | 2 | Display naming |
| data | 8 | 1 | Explicit legacy family setup |
| views | 48 | 13 | Pharo presentation adapter |
| main | 14 | 0 | Application/demo, not quiet library |

Every suite name, test-definition name and file hash is in the JSON inventory.
Static check forms include checks nested under branches/procedures; they are
**not** promised `n/m` summaries.

| Source suite (`expert/test/test-*.lisp`) | Test definitions | Static check forms |
| --- | ---: | ---: |
| knowledge-base | 48 | 90 |
| inference-core | 22 | 123 |
| names | 2 | 7 |
| data | 4 | 6 |
| temporal | 8 | 21 |
| backward-chaining | 74 | 167 |
| forward-chaining | 40 | 124 |
| explanation | 42 | 130 |
| persistence | 8 | 50 |
| views | 28 | 96 |

The explanation suite contains the host send
`[[(smalltalk FileLocator) temp] fullName]` at line 373. The inventory substitutes
one marker **only to statically read that expression**; its original hash is
retained. This is another future test adaptation, not executed portable Lisp.
Source test helpers (`fresh`, `reset-all`, etc.) are also inventoried. Future
suites run in separate fresh VMs; test registration must not accumulate.

Runtime evidence for the dated run (Node.js `v25.8.2`; hashes are observations,
not a requirement that later `WDOS_ROOT` overrides use these exact files):

| Runtime input | SHA-256 |
| --- | --- |
| `assets/wasm/wdos-runtime.wasm` | `40393f1e6743efe47777332c5892e25fe051445a0543428de817df4dc0000559` |
| `assets/wasm/wdos-compiler.wasm` | `8719ccb178b37dafc2a5c2356b3d0a7b8b830398edcd3d137bf05ca59e1c53ae` |
| `src/cog/interpreter.js` | `0bef98efa13f99471355583489f6ef911c58346c755e44522c8a87304a9461c8` |
| `src/cog/builtins.js` | `7d0044a8a033f669b36a6253d799ab25c6845ae18dc3f02e0e94af465ea47056` |
| `tools/cog-transcripts.mjs` | `5be7dd402a553583852c796735218a4f0a75741e715fa6c09c7281e60eb27c2f` |

### Original Pharo baseline: captured

The user supplied a newly built `~/projects/cog-lisp/pharo/cog-lisp.image`.
`node dev/nlp/expert/capture-pharo.mjs --write` executes the ten pinned original
suites, the family demo and first/second persistence runs through the existing
`cog-lisp.sh`. Results and raw stdout/stderr are in
`dev/nlp/expert/pharo-baseline/`; `metadata.json` records runtime revision,
dirty status, image/launcher hashes, exit status and capture hashes.

| Suite | Executed checks |
| --- | ---: |
| knowledge-base | 90/90 |
| inference-core | 137/137 |
| names | 7/7 |
| data | 6/6 |
| temporal | 21/21 |
| backward-chaining | 167/167 |
| forward-chaining | 124/124 |
| explanation | 150/150 |
| persistence | 50/50 |
| views | 96/96 |
| **Total** | **848/848** |

Family and both persistence runs exit 0 with empty stderr. Backward/explanation
suites each emit two expected depth-limit warnings; the runner requires their
exact stderr and rejects anything else. Actual totals exceed static check-form
counts where helpers execute assertions more than once.

Isolation: a fresh `/tmp/opencode/expert-pharo-*` directory holds a pinned
`git archive`, copied image/changes/sources and all writes. The Pharo working
directory is the private image folder (required for its relative changes file);
program paths are absolute. Only the two persistence scratch paths and the
explanation suite's temporary-directory expression are relocated in staged
copies. Assertions/engine code are unchanged. Raw captures can contain these
unique scratch paths; they are evidence, not automatically byte-stable oracles.
Each case gets EOF stdin, 120 seconds and a 4 MiB capture limit, with coverage
disabled. No interactive/live/weather program or personal settings/credentials
were loaded; no tools were downloaded/built. The source and supplied image were
not modified. The saved persistence file belongs only to the staged example.

`dev/nlp/expert/expected.json` contains independent **source-test contracts and
hand-derived frozen-family answers**, clearly labeled by origin. They are not
Pharo/MiniScript execution captures; the separately recorded Pharo baselines
supplement rather than replace them. No expert wdos acceptance is inferred from
the primitive probes. Historical coverage claims remain historical.

## Naming and import contract

**Do not transplant source namespaces.** The two conflicting source names are:

| Name | Owners | Target private names |
| --- | --- | --- |
| `%option` | KB positional options; views named options | `%expert-kb-option`, `%expert-views-option` |
| `%activation` | backward (5 arguments); forward (4) | `%expert-backward-activation`, `%expert-forward-activation` |

The exhaustive map in the inventory uses these rules:

1. Source exports become `expert-NAME`; exported `*NAME*` becomes
   `*expert-NAME*`. Examples: `expert-assert-spo`, `expert-eval-query`,
   `expert-run-inference`, `expert-defrule`, `expert-with-tracing`,
   `*expert-spo-kb*`, `*expert-rules*`. No old unprefixed compatibility aliases.
2. Source `%NAME` becomes `%expert-MODULE-NAME`, using tags `kb`, `core`,
   `backward`, `forward`, `explanation`, `persistence`, `names`, `data`, `views`,
   `app`. Nonexported bare names become `%expert-MODULE-internal-NAME`;
   nonexported `*NAME*` become `%expert-MODULE-state-NAME`.
3. The distinctions in rule 2 are necessary: **one explanation module has both
   `collect-missing` and `%collect-missing`**. Stripping `%` indiscriminately would
   create a new collision. The 508 resulting engine targets are unique.
4. “Private” means an ownership convention, **not enforced access control**.
   Qualified test accesses map through their actual owner, e.g.
   `expert/forward-chaining:*rete-beta-memories*` becomes
   `%expert-forward-state-rete-beta-memories`. Do not rely on colon qualification.
5. Rename binding references, global `set!` targets, setters, callback/hook
   registrations, macro templates and qualified test accesses through the same
   owner-aware map. Do **not** prefix datum predicates, event symbols, user logic
   variables, strings or arbitrary quoted knowledge. Imported references use
   the dependency's public map, not the importing module's private prefix.
6. Keep `syntax-rules` for `expert-defrule` and `expert-with-tracing`; rewrite
   their private helper references explicitly. Hygienic lexical binding does
   not isolate mutable global helper cells from another global definition.
7. Remove `library` declarations in portable modules (or treat them only as
   documentation); use file-relative one-argument `require`. Replace
   `first/second/third/fourth` by `car/cadr/caddr/cadddr` where appropriate.
   If CL APIs remain necessary, require all of `'cl` explicitly and accept its
   globals; **never** pretend `'only` provides isolation.

Public prefixing is an intentional API change. None of the 508 target spellings
occurs in the scanned wdos libraries or existing NLP Lisp files. The peer scan
also inspects primitive/special definitions in the wdos JS implementation.
It conservatively inventories symbol occurrences (including lexical/quoted
ones), not a guarantee against every future extension/dynamic definition.
Unprefixed risks include `%report` (test), `%payload`/`%text` (input-event),
`%compare`/`walk` (compiler), `indexed` (word-bag), `heading` (ELIZA chat), and
`day` (regex demo). Some are local occurrences, not actual global collisions.
No real NLP applications were loaded or altered to test coexistence.

The only exported source macros are `defrule` and `with-tracing`; all their
referenced symbols are recorded. No engine `define-macro` was found. All 15
qualified spellings used by source suites are listed in the inventory, including
Rete memories/index/join counters and explanation helpers. External Pharo
console exports are unavailable locally; their import is **excluded from the
portable engine**, not assumed equivalent to wdos console or console-ui.

### Executable witnesses and limits

`probes/kb.lisp` and `probes/forward.lisp` are deliberately tiny witnesses, not
engine stubs. They demonstrate distinct private helpers, a public setter,
shared global updates through another importing file, callback registration
and a hygienic macro using its expert-owned helper despite lexical shadowing.

Executed from the lisp-wdos root:

```sh
node dev/nlp/expert/review-inventory.mjs --write
node dev/nlp/expert/review-inventory.mjs
node dev/nlp/expert/run-phase1.mjs
node dev/nlp/expert/run-phase1.mjs --vm reference
node dev/nlp/expert/run-phase1.mjs --vm compiled
```

Result: three frozen data hashes pass; **reference 30/30; compiled 30/30**.
The separate fresh-VM selective-import witness also passes its deliberately
different expected contract: reference imports `fourth` despite `'only '(first)`;
compiled reports an arity error, then confirms `fourth` is unbound.
Both host scripts also passed `node --check`; scoped `git diff --check` reported
no errors. All new artifacts remain untracked/committed-ready; no commit or
staging operation was performed.

The 30 checks cover require caching/identity; macro lexical shadowing/shared
cells; distinct helper arity; cross-import shared writes and hooks; structural
nested triple hash keys/replacement/type distinctions; stable sort/ties;
left-to-right `map`, `append-map`, `filter-map`, `for-each`; nested parameter
restoration on return/error; `dynamic-wind` cleanup order; CF positive, negative,
mixed, full conflict and exact arithmetic; numeric `1`/`1.0`; exposed unexported
globals and qualified shared-cell reads/setters.

The runner stages only probes in fresh memory VFSs under
`/home/nlp/expert/probes`, loads runtime libraries, and uses actual wdos
`typeLines`/Machine kernels. The parent enforces **90s per VM process** and
**256KiB captured output**, checks positive exact summaries and PASS counts,
and refuses unexpected errors/stderr. The upstream compiled transcript host
has its own 60s deadline. A timeout/refusal is failure, not a passed empty suite.
Direct `--vm` is a focused developer mode; the parent command supplies the
outer process limits. Forced host termination does not certify Lisp cleanup.

### Glossary discrepancy (not a runtime prerequisite)

`wdos/docs/manual/08-glossary.md`, `library`, says only exports are imported and
qualified names provide access. Chapter 4, “Libraries and require,” explicitly
says **wdos has no namespaces**. Verified implementation:
`src/cog/interpreter.js` `defineGlobal`/`qualify` share cells,
`src/cog/builtins.js` ignores extra require arguments, and
`lib/compiler/compile.lisp` treats declarations as names and unqualifies
recognized aliases; `lib/compiler/runtime.lisp` defines one-argument `require`.
The probes confirm this behavior. Do not fix runtime/docs as part of this port.

## Phase 1 closure

- Owner authorization resolves reuse of the original expert code.
- Ten original suites and family/persistence transcripts are captured in isolation.
- The owner agreed to move actual binding/template/test rewriting to Phase 2.

**Phase 1 is complete.** No unresolved namespace assumption remains. Phase 2
and all later phases remain unimplemented; original Pharo success is not a claim
that the expert engine already runs in wdos.
