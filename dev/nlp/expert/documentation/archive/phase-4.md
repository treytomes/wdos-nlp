# Phase 4 — explanations, domain round trips and legacy persistence

Implemented **2026-12-16**. Phase 4's done criteria are fulfilled for the
documented offline proof/domain surface, not Phase 5 presentation, Phase 9
temporal/provider parity, inference transactions or OS durability.

## APIs and entries

```lisp
(require "/home/nlp/expert/domain/explanation.lisp")
(expert-domain-load! "/home/nlp/expert/domains/family")
(expert-domain-query "has-age(tim,?n)" "2026-12-16")
(expert-domain-prove "has-age(tim,?n)" "2026-12-16")
(expert-domain-explain "has-age(tim,24)" "2026-12-16")
;; NEW destination only; /tmp is ephemeral, memory /home is not persistent.
(expert-domain-save! "/tmp/my-family-copy")
```

Use `domain/writer.lisp` without explanation when proofs are unnecessary.
`expert-domain-write-{schema,facts,rules} document` return pure bounded strings;
`expert-domain-snapshot` returns revalidated live base-only staging.
`expert-domain-load-components! schema-path facts-path rules-path` performs
schema-first three-file replacement. `expert-domain-load-component! kind path`
validates replacement with the other live components. Kinds are `schema`,
`facts`, `rules`. `expert-domain-save-component! kind new-path` writes a new
file only; `expert-domain-save! new-directory` uses the three canonical names
in a fresh directory. Existing outputs refuse. Component path memory/undo/REPL
commands and providers remain later phases. Imports are quiet; nothing installs
home init, loads a domain, fires inference, fetches or saves automatically.

## Explanations

`explanation.lisp` is the real authorized pinned-source port under the owner
name map: `expert-prove`, `expert-trace-query`, `expert-explain`,
`expert-explain-query`, `expert-format-proof`, missing-fact operations,
noninteractive/interactive querying and `expert-run-and-display-query`.
The original 150 assertions and three transferred backward report checks run.
The Pharo temporary-directory expression becomes `/tmp`. wdos's default error
stream follows captured output: the test helper routes only the exact depth
warning back out, preserving the original exact trace oracle. Exactly two
original warnings are required, not arbitrary stderr.

Proofs preserve complete body bindings and variable-origin mapping through
`expert-plain-term`; pretty rule/binding text uses the user-written origins,
while structured environments retain their real fresh binding identities.
Supplied solution lists, including empty selection, skip
the top-level query. Built-ins still evaluate their own goals: this is actual
proof search. Reports render already obtained results rather than rerunning/
scoring a top-level question. A counting witness verifies selected base proofs.
Questioning accepts caller-owned input ports and caller output scopes; input
is data, not code. EOF/blank input stops the original questioning flow; richer
guided asking and application retry limits remain Phase 5/8.

Domain adapters scope the actual unifier, calendar, fact view and proof engine.
Binding equality, arithmetic/comparison/calendar and existential not stay
built-ins, never missing fact predicates. Domain group proofs retain actual
children/full bindings; legacy proof shapes stay unchanged. Domain fact leaves
append `(claims ...)`. Derived facts are re-proved from base facts/rules, not
misclassified as authored evidence. A finite real forward/backward/proof case
passes; unrestricted full-family combined proof/performance remains **G2**.

## Annotation decisions

Unannotated reader triples remain unchanged. Annotated entries are
`(domain-claim triple written-at cf source)`; normalized sidecar claims are
`(triple written-at cf source)`, independent of merged legacy SPO storage.

- `@` accepts literal date/clock/datetime and `[start,end]`. Short dates use day
  1; short clocks second 0. Gregorian validation includes pre-1970/leap-century
  cases. Exact written spelling/reversed order remains metadata and identity.
- Containment is inclusive, reversing endpoints for comparison. Date/datetime
  share an explicit wall-calendar scale; clocks have a separate midnight scale.
  Mixed clock/calendar spans refuse. Dates mean midnight, not a whole day.
  No epsilon conversion, inferred local zone, Unix/monotonic substitution or
  implicit now. Schema remains strict canonical text; years-since still uses an
  explicit canonical as-of date. Zone offsets, place clocks, at-expression calls
  and invented conclusion windows remain Phase 9 and refuse.
- Literal query `@` evaluates rules over a filtered **base-claim** view, including
  untimed claims. Retained derived windows are not treated as authoritative;
  mixing legacy base half-open intervals into this surface refuses. Retracted
  claims disappear. Variable `@ ?when` queries/proofs enumerate authored base
  claims with exact written-at bindings, not fabricated rule conclusion times.
  Variable-at textual/missing traces explicitly refuse.
- `~ p%`: decimal, attached percent, exact p/100, range 0..100, default 1.
  The legacy signed consensus/threshold policy remains unchanged; a domain
  triple projects maximum admitted CF, not complete reference weakest-link/
  conflict parity. Zero confidence persists but may fail the engine threshold.
- `# token fetched-moment` is data, never interned/looked up as code. The token
  has a slash, <=256 characters, and retains spelling. Nonempty sides are an
  explicit hardening of source's loose slash test. No acquisition/refresh runs.
- Identity is scalar-value SPO + exact at spelling + CF, excluding source,
  fetched time, recency and supporting-fact justifications. A duplicate provider
  identity refreshes its source stamp in place; an authored source-free claim
  cannot be overwritten by a service stamp. Different CF/value/at claims remain
  separate. Unique constraints use exact at spelling in either field direction,
  not overlap. Reassertion retains the independent legacy assertion clock.
  Broader service/conflict authority remains Phase 9/12.

Use domain admission for metadata-aware changes. Export detects raw legacy CF
changes rather than emitting stale metadata. Successful legacy loading detaches
optional domain metadata through `legacy-kb-loaded`; raw resets retain their
earlier API. This is one KB per VM, not independent sessions.

## Canonical writers

Writers reparse/compare values, types, ordered rule structure and metadata before
I/O. Text is quoted; numbers stay numeric and variable-looking text stays text.
Predicate spellings/duplicate schema entries remain. Comments, whitespace,
entry-line numbers and component filenames are not semantic payload: output is
canonical with newly numbered diagnostics. No `.kb` load/eval occurs.
Explicit default `~ 100%` may be omitted on writing; its value remains 1.
There is no source quote escape: embedded quotes/newlines refuse. Nonterminating
or >16-place exact decimals refuse rather than become text. Accumulation retains
the Phase 2b document/entry/count limits. Signed CFs, rule CF/salience, legacy
built-ins and half-open base intervals explicitly refuse canonical export.
Use explicit legacy interchange, not an undocumented canonical extension.
Derived WM/OAV/settings/session images are not authored domain components.

## Legacy and G3 guarantees

`persistence.lisp` exports `expert-legacy-save-kb` and `expert-legacy-load-kb`,
not canonical aliases. Version 1 remains one `(cog-lisp-kb 1 (facts records)
(rules rules) (assertion-clock n))` datum. The original 50 checks retain full
validation of shapes, versions, duplicates, CF/interval/recency and trailing/
empty data before replacement. Input is bounded to 262144 characters before
the data reader; no arbitrary payload evaluation. Independent two-interval
tests preserve original **first interval only** behavior. OAV/settings/derived
memory are excluded; schema version 2 and session-image work remain deferred.
Legacy save is direct-write, not durable/atomic replacement.

Retained witnesses: `test-phase4-storage.lisp`, `test-phase4-provider.lisp`.

| Failure | Supported guarantee |
| --- | --- |
| Validation/schema/component | No active store/document/claim/listener/cache mutation |
| Installation fact-dirty hook | Earlier base/claim mutation and external effects remain; later facts/rules do not install; reset/reload is the tested recovery control |
| Save prevalidation | No mkdir/output callback |
| Fresh write failure after schema | Attempts only three owned-file/empty-directory cleanup; active KB/preexisting destinations unchanged |
| Callback creates unrelated file then fails | Unowned file survives; nonempty directory remains; failure is visible |
| Actual provider no-space at facts write | Schema wrote first; failure propagates; ordinary unwind closes handles; owned cleanup succeeds in the tested provider |
| Direct component/legacy failure | Partial/truncated new output may remain; no replacement guarantee |
| `/etc` refusal | Nothing created; disposable `/home`/`/tmp` controls succeed |

Fixtures are actual disposable MemoryProvider mounts, not OPFS/Host durability
certification. Three writes are **not atomic publication**; concurrent readers
can observe a partial fresh tree. Cleanup is best effort, not hostile-concurrency
protection. No OS fsync/rename guarantees were verified, so no durable-save API
is advertised. Arbitrary callbacks/signals/native traps/forced host termination
remain non-rollback-safe. **G2's later focused full-rule110-pair evidence is in
`g2-optimization.md`; G4's later bounded-policy closure
is in `g4-reference.md`. G1's later scoped recovery closure
is documented in `g1-recovery.md`. G3's external/termination
portion remains a named limitation.**

## Acceptance

Run `node dev/nlp/expert/run-phase4.mjs`, then `run-phase3.mjs`,
`run-phase2b.mjs`, `run-phase2.mjs`, `run-phase1.mjs` and
`review-inventory.mjs` from the same directory. `WDOS_ROOT` selects the runtime.
Phase 4: **368/368 per VM** (original explanation150, legacy50, transferred
report3, domain/proof105, storage51, provider9). Previous phases remain
**295/233/486/30 per VM**; Phase 2b intentionally evolves annotation expectations
while retaining malformed/rule negative coverage and all 233 assertions.
Frozen hashes/Pharo captures/independent expected.json are unchanged.

Fresh actual Machine kernels, exact positive summaries/PASS counts, 90s/1MiB
outer bounds and unchanged upstream budgets; errors/warnings/no-match/missing
summaries/timeouts refuse. A concurrent reference forward-family run hit its
wall budget; isolated/sequential reruns pass without increasing limits. That
failed run is not a pass or an exact G2 reproduction. No source/runtime/compiler
edits, staging/commits, personal hosts, UI/network or subdelegation occurred.

Runtime evidence is working-tree wdos HEAD
`c6fb742f5ce31464e62cbd1c3b3fcbf50bed415a` with the existing unrelated dirty
games/UI/sound/compiler work, Node `v25.8.2`, not a clean-release certification.
`node --check` passes for the Phase 4 runner and maintainer seed adapter; wdos's
reader accepts all 44 package Lisp files. Unknown VM/suite, missing and duplicate
selectors refuse, with no success summary; scoped whitespace checks pass.
`adapt-phase2.mjs --phase4` is an optional **initial seed generator**, not an
idempotent updater of subsequent hand-written adapters/test portability changes.
