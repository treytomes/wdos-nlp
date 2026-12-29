# Phase 2 — backward-only implementation

Implemented and tested **2026-12-16**. **Phase 2 is complete within its
backward-engine scope.** With the owner's approval, three source
explanation/report checks are assigned to Phase 4 and remain unexecuted.

## Scope and adaptation

Source is the owner's authorized pinned lisp-expert revision
`9af692cc77d756cd12ad51c3f05708090f0cb6ed`. Runtime files are
`knowledge-base.lisp`, `inference-core.lisp`, `backward-chaining.lisp`,
`names.lisp`, `data.lisp` and quiet `init.lisp`. No original checkout edits,
runtime/compiler edits, forward engine, `.kb` parser, full explanation module,
personal initialization, browser/Tauri or network work.

`dev/nlp/expert/adapt-phase2.mjs` is optional **maintainer generation**, reading
pinned Git blobs and the Phase 1 owner map. It is not a runtime dependency.
It rewrites executable binding references, setters, callback registration and
macro templates; removes library/selective-CL declarations; uses Scheme
selectors. Quoted knowledge, strings, case labels, logic variables, event names
and `defrule` head/body data stay unchanged. Procedure docstring call names track
the public/private rename. Runtime/test files are committed-source artifacts;
the test runner needs neither source checkout nor generator.

Source imports and test entry are adapted, not their expected values. Test
helpers are suite-owned `%expert-test-*`; tests run in separate VMs. Public
bindings use `expert-*`, exported globals `*expert-*`; private names follow the
module map in `dev/nlp/expert/source-inventory.json`. For example:

| Source binding | Port |
| --- | --- |
| `assert-spo`, `reset-kb` | `expert-assert-spo`, `expert-reset-kb` |
| `defrule`, `set-rules!` | `expert-defrule`, `expert-set-rules!` |
| `eval-query`, `query-as-of` | `expert-eval-query`, `expert-query-as-of` |
| `load-family-data` | `expert-load-family-data` (explicit legacy fixture) |
| KB `%option` | `%expert-kb-option` |
| backward `%activation` | `%expert-backward-activation` (five arguments) |
| backward `*memo-table*` | `%expert-backward-state-memo-table` |

Ownership is a naming convention, not enforced namespace privacy. There are no
old-name aliases. The other modules' maps remain reserved, not implemented.

## Preserved engine contract

- One shared KB per VM: empty OAV/base/derived stores, rule list, CF/interval/
  recency tables. Only explicit family setup seeds facts/rules; repeated setup
  is idempotent. `init.lisp` only imports definitions.
- Mutation event order and cache hooks remain source-owned. Base CF reassertion
  replaces the CF; derived evidence uses signed consensus and pruning. CF default/
  threshold, strongly negative versus inconclusive negation are unchanged.
- Structural unification with occurs check; fresh variable origins; provenance
  in internal environments and its removal from public environments; stable
  salience/specificity/recency ordering. Global setters invalidate memo through
  the public lifecycle.
- Backward goals include boolean operators, comparison-only old Lisp `equal`,
  numeric comparisons, inheritance, time scoping and localized nested count/sum.
  Distinct-binding aggregation, zero-match values and source errors are retained.
  Intervals are half-open `[start,end)` with unbounded endpoints, not the deferred
  micro-expert inclusive annotation semantics.
- Depth/visited protection and source memo behavior remain unchanged; the source
  depth tests still emit exactly two depth-limit warnings. No VM budget changes.
  Source memo keys do **not** include depth; changing private depth/view state
  still requires the source's explicit memo reset.
- Backward queries do not forward-fire or mutate derived memory. The optional
  family example checks sorted independently established four-child answers,
  unchanged base-list identity, empty derived memory and unbound forward entry.

Repeated **require** preserves stores, hooks and memo; do not reload engine
modules with `load` to preserve a live KB. A fresh explicit module load initializes
its globals again, as the source does. Documentation follows wdos manual
chapter 4 (“Libraries and require”, “Macros in files”) and chapter 10's structural
hash-table semantics; the Phase 1 namespace/glossary discrepancy is unchanged.

## Explanation dependency: precise deferral

The pinned backward suite requires `explanation.lisp` only for
`run-and-display-query-multi-var` (original lines 269–279). Its three assertions
check report text contains `child1`, `child2` and `?c` after querying two bindings.
The production backward module has **no** explanation dependency.

Inspected pinned `explanation.lisp`: imports at lines 11–14; the report at
493–510 computes `missing-facts-on-failure` before printing. That procedure
(122–126) delegates failure cases to the rule-following missing-fact collectors
(54–120). A success-only report replacement would bypass that real contract.
Rather than selectively imitate the report or port Phase 4's missing-fact
mechanism without approval, this implementation explicitly defers those checks.

The exact test body, with binding references adapted, is retained in
`test/deferred-explanation.lisp`; the backward suite explicitly points to it.
The file is not loaded by the Phase 2 runner. It needs the real
`expert-run-and-display-query` API and the backward suite's reset helper when
Phase 4 lands. No checks were weakened, silently dropped, or counted as passed.
No global report/forward stub was added. The original Pharo capture remains
**167/167**, while the wdos engine subset is honestly **164/164**. The three report
checks are now an explicit open Phase 4 task. Phase 2 engine acceptance is complete;
the report checks are not counted as passing engine checks.

## Actual evaluator results

From lisp-wdos repository root:

```sh
node dev/nlp/expert/run-phase2.mjs
node dev/nlp/expert/run-phase2.mjs --vm compiled
node dev/nlp/expert/run-phase2.mjs --suite migration
node dev/nlp/expert/run-phase2.mjs --suite load-order
node dev/nlp/expert/run-phase2.mjs --suite example
node dev/nlp/expert/run-phase1.mjs
node dev/nlp/expert/review-inventory.mjs
```

| Suite | Reference | Compiled | Original Pharo |
| --- | ---: | ---: | ---: |
| knowledge-base | 90/90 | 90/90 | 90/90 |
| inference-core | 137/137 | 137/137 | 137/137 |
| names | 7/7 | 7/7 | 7/7 |
| data | 6/6 | 6/6 | 6/6 |
| temporal | 21/21 | 21/21 | 21/21 |
| backward engine subset | 164/164 | 164/164 | full suite 167/167 |
| migration | 44/44 | 44/44 | new |
| independent load order | 12/12 | 12/12 | new |
| guarded finite example | 5/5 | 5/5 | new |
| **Accepted Phase 2 subset** | **486/486** | **486/486** | not a full-suite parity total |

No numeric expectation/tolerance changes. Source totals are frozen in
`dev/nlp/expert/pharo-baseline/metadata.json` and captures, not regenerated.
Phase 1 remains reference **30/30**, compiled **30/30**, three byte-exact family
hashes, and the two intentional selective-import witnesses. Static inventory
remains ten modules/ten suites, 508 unique peer-free target bindings.

Migration tests cover quiet empty import, cached identity/hooks, lexical shadowing
of macro helpers, hostile unprefixed `%option`/four-argument `%activation` helpers,
unchanged datum names, shared setters, CF/time/rule cache invalidation, provenance,
fresh origins, tracing unwind and backward-only family invariants. These hostile
helpers are test peers, **not** a fake forward package or forward coexistence proof.
The independent load-order VM asserts before importing backward; late hooks and
cached alternate import order must work. The example suite also executes the
actual guarded file and the runner requires its exact finite output.

The runner uses the actual wdos `typeLines`/Machine reference and compiled kernels,
fresh memory VFSs, package paths `/home/nlp/expert`, and real `/lib` files. Parent
process bounds are **90 seconds and 1 MiB per VM/suite**; the existing compiled
transcript host bounds itself to 60 seconds. Exact positive summaries and PASS
counts are required; failures/runtime errors, unexpected warnings or host stderr
refuse the run. Forced host termination does not certify cleanup.

Tested runtime: adjacent `/home/trey/projects/wdos`, HEAD
`c6fb742f5ce31464e62cbd1c3b3fcbf50bed415a`, **existing uncommitted runtime work**;
Node `v25.8.2`. `WDOS_ROOT` overrides the checkout. This is working-tree evidence,
not certification of a clean runtime release, Pharo coverage, all ten expert
suites, performance, native UI or full project parity.
