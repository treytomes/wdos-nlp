# Phase 7 feature → source → witness matrix

Generated from [parity-matrix.json](parity-matrix.json); do not edit this view by
hand. Every row inherits reference revision `274dda965bd1fdadc7274c6241abef9d8d3267a8`. Hashes, source
declarations and exact static check IDs/lines are in
`dev/nlp/expert/phase7-inventory.json`; the many-to-many witness index is
`dev/nlp/expert/phase7-witness-map.json`. “Reference tests” means pinned source
evidence, **not** that those tests were executed or ported. See
[phase-7.md](phase-7.md) for actual captures and exclusions.

Status and target state are independent: a host adaptation can still be deferred;
an intentional enhancement describes an explicit difference, not universal
superiority. Shared witness profiles supply positive/refusal/lifecycle/regression
admission/reset controls; feature-specific corpus and original suite witnesses
supplement them. Future profiles are requirements, not passed checks.

**Current owner decisions:** Option2 preserves individual numeric/core claims.
OptionB combines compatible derived contributions within conclusion/window/full
source scope while retaining every strength and proof. Final acceptance remains
determined by full8243/94 and source-free1219+36+18 captures; the exact20/20 cost
gate is restored. See [phase-9.md](phase-9.md). Historical decisions are unchanged.

| ID / capability | Reference implementation | Reference tests | Target API / host | Phase; status; target state | Decisions / corpus / target controls |
| --- | --- | --- | --- | --- | --- |
| P7-F01 Scalar terms, variables, numeric/text distinction and quoted delimiters | `src/triples.ms` | `test/display.ms`<br>`test/knowledge.ms` | domain/reader.lisp; expert-domain-read-facts<br>both VMs, offline | 2; implemented; scoped | P7-D08<br>P7-C02, P7-C22<br>profile: domain |
| P7-F02 Three-document grammar, comments/continuations, calls/head=>body/groups and diagnostics | `src/knowledge.ms` | `test/knowledge.ms`<br>`test/display.ms` | expert-domain-read-schema/facts/rules<br>both VMs, offline | 2; implemented; scoped | P7-D08<br>P7-C06, P7-C19<br>profile: domain |
| P7-F03 Schema primitives/enums/unique in both directions, last-wins, unknown predicates | `src/schema.ms`<br>`src/knowledge.ms` | `test/schema.ms`<br>`test/loaders.ms` | domain/schema.lisp; expert-domain-stage<br>both VMs, offline | 2; implemented; scoped | Required parity within stated scope<br>P7-C07<br>profile: domain |
| P7-F04 Schema-first domain/component loading and frozen family | `src/domain.ms`<br>`src/engine.ms`<br>`src/facts.ms`<br>`src/rules.ms` | `test/domain.ms`<br>`test/loaders.ms` | expert-domain-load!/load-components!/install!<br>both VMs, explicit VFS | 2; implemented; scoped | P7-D10<br>P7-C01<br>profile: storage |
| P7-F05 Binding equality and ordered numeric comparisons | `src/triples.ms` | `test/relations.ms`<br>`test/proofs.ms` | expert-domain-equal-env; domain goal registry<br>both VMs, offline | 2; implemented; scoped | P7-D09<br>Pinned suites / future requirement<br>profile: domain |
| P7-F06 Backward existential negation, and/or, branch-local bindings | `src/triples.ms`<br>`src/knowledge.ms` | `test/proofs.ms`<br>`test/absence.ms` | expert-domain-query; domain-not<br>both VMs, offline | 2; implemented; scoped | Required parity within stated scope<br>P7-C04, P7-C05<br>profile: backward |
| P7-F07 Nested add/subtract/multiply/divide, unresolved/invalid no-value | `src/triples.ms` | `test/proofs.ms` | domain/goals.lisp; whitelisted expressions<br>both VMs, offline | 2; implemented; scoped | Required parity within stated scope<br>P7-C03<br>profile: domain |
| P7-F08 Bounded rounding versus C++ host precision | `src/triples.ms` | `test/proofs.ms` | domain/goals.lisp; existing G4 vectors<br>both VMs, offline | 6; intentional-enhancement; scoped | P7-D07<br>P7-C20<br>profile: domain |
| P7-F09 Weak reference answers versus signed CF pruning/consensus | `src/triples.ms`<br>`src/session.ms`<br>`src/options.ms` | `test/notebook.ms`<br>`test/session.ms`<br>`test/proofs.ms` | Core metadata in ordinary assertions/queries; default signed threshold/consensus retained; explicit reference/union policies admit zero/weak claims through the same engines<br>both VMs pure; default session and explicit truth policies | 9; intentional-enhancement; scoped | P7-D01<br>P7-C11, P7-C12<br>profile: annotated |
| P7-F10 Exact authored SPO/at/CF identity and provenance sidecar | `src/triples.ms`<br>`src/knowledge.ms` | `test/knowledge.ms`<br>`test/session.ms` | *expert-domain-claims*; expert-domain-assert!<br>both VMs, offline | 4; implemented; scoped | P7-D02<br>Pinned suites / future requirement<br>profile: metadata |
| P7-F11 Inclusive/reversed literal spans, strict versus short moments | `src/temporal.ms` | `test/temporal.ms`<br>`test/knowledge.ms` | expert-domain-at-contains?; separate wall-calendar views<br>both VMs, explicit calendar | 4; implemented; scoped | P7-D03<br>P7-C08, P7-C09<br>profile: metadata |
| P7-F12 Direct authored @variable and literal query filtering/proof | `src/triples.ms` | `test/proofs.ms` | Ordinary domain query/prove and default annotated session questions retain actual base/derived windows and claim identity; literal scopes filter claim carriers rather than max-CF triple projections<br>both VMs, offline | 9; implemented; scoped | P7-D03<br>P7-C10<br>profile: annotated |
| P7-F13 now/clock/add-hours/add-days and variable/call spans/place offsets | `src/triples.ms`<br>`src/temporal.ms` | `test/proofs.ms`<br>`test/providers.ms` | expert-temporal-*; expert-session-answers reference/union; has-time and bounded add-hours/add-days; one injected canonical wall/zone snapshot, missing/stale zone yields no value; no host clock or location acquisition<br>both VMs pure, explicit trusted injection; no native zone certification | 9; host-adaptation; scoped | P7-D03<br>Pinned suites / future requirement<br>profile: temporal<br>Unknown: Finite format whitelist; clock calls in authored rules and machine/location acquisition remain refused/deferred, not inferred from fixtures. |
| P7-F14 Derived conclusion windows, weakest confidence/source and conflict reports | `src/triples.ms`<br>`src/rete.ms`<br>`src/session.ms` | `test/proofs.ms`<br>`test/rete.ms`<br>`test/session.ms` | Same backward and retained Rete claim/support metadata; actual leaf proofs, reference half-open meet/else hull and explicit inclusive union; default real why/conflicts with unknown sources preserved<br>both VMs, offline; exact compiled CLI separately | 9; host-adaptation; scoped | P7-D01, P7-D02, P7-D03<br>Pinned suites / future requirement<br>profile: annotated |
| P7-F15 years-since and birthdays/leap calendar | `src/triples.ms`<br>`src/temporal.ms` | `test/relations.ms`<br>`test/temporal.ms` | expert-domain-years-since; explicit as-of<br>both VMs, explicit date not monotonic clock | 2; host-adaptation; scoped | P7-D03<br>Pinned suites / future requirement<br>profile: domain |
| P7-F16 Selected structured proofs, constraints, missing prerequisites and plain reports | `src/triples.ms` | `test/proofs.ms`<br>`test/absence.ms` | expert-domain-prove/explain/missing-facts; expert-format-proof<br>both VMs, offline | 4; host-adaptation; scoped | P7-D11<br>Pinned suites / future requirement<br>profile: proof |
| P7-F17 Empty/quiet import, explicit query/forward, reset/rebuild after ordinary errors | `src/engine.ms`<br>`src/rete.ms` | `test/rete.ms`<br>`test/session.ms` | expert-reset-kb/rules; explicit expert-domain-run-inference!<br>both VMs; real CLI failure evidence separate | 6; intentional-enhancement; scoped | P7-D06, P7-D10<br>P7-C21<br>profile: recovery |
| P7-F18 Finite recursive/open queries and symmetry visited-guard incompleteness | `src/triples.ms`<br>`src/rete.ms` | `test/recursion.ms`<br>`test/relations.ms`<br>`test/rete.ms` | expert-domain-query; explicit forward as separately selected view, no tabling<br>both VMs, bounded | 8; reference-defect; shared-limitation | P7-D05<br>P7-C13, P7-C14, P7-C23, P7-C24<br>profile: backward |
| P7-F19 Positive Rete joins, shared memories, independent support/retraction/repeat | `src/rete.ms` | `test/rete.ms` | expert-run-inference; expert-domain-run-inference!<br>both VMs, explicit forward | 3; implemented; scoped | P7-D04, P7-D06<br>P7-C15, P7-C17, P7-C18<br>profile: forward |
| P7-F20 Forward not deliberately supported beyond reference skipped rules | `src/rete.ms` | `test/rete.ms` | snapshot-aware domain-not and bounded negation closure<br>both VMs, explicit forward | 3; intentional-enhancement; scoped | P7-D06<br>P7-C16<br>profile: forward |
| P7-F21 Legacy signed CF, OAV/inheritance, count/sum and half-open intervals | `src/triples.ms`<br>`src/rete.ms` | `test/proofs.ms`<br>`test/rete.ms` | expert-* legacy APIs remain extra capabilities, not .kb syntax parity<br>both VMs, offline | 3; intentional-enhancement; scoped | P7-D01, P7-D03, P7-D09<br>Pinned suites / future requirement<br>profile: legacy |
| P7-F22 Domain/schema/facts/rules data-only canonical writers | `src/knowledge.ms` | `test/knowledge.ms`<br>`test/session.ms` | expert-domain-write-*; fresh-domain/component save<br>both VMs, explicit VFS | 4; implemented; scoped | P7-D08, P7-D10<br>Pinned suites / future requirement<br>profile: storage |
| P7-F23 Line dispatcher: facts, questions, rule registration, groupings and values | `src/session.ms`<br>`src/main.ms` | `test/session.ms` | expert-session-dispatch!; scalars/whitelisted expressions; temporal values remain Phase9<br>CLI text and both VMs pure | 8; host-adaptation; scoped | Required parity within stated scope<br>Pinned suites / future requirement<br>profile: session |
| P7-F24 Session ownership, mutation history, independent contexts and settings | `src/engine.ms`<br>`src/session.ms` | `test/session.ms`<br>`test/notebook.ms` | expert-session-open/close!; exclusive empty-VM lease; second object/foreign mutation refuses, no shared-VM contexts<br>one fresh VM per session; isolation by refusal | 8; host-adaptation; scoped | P7-D10<br>Pinned suites / future requirement<br>profile: session |
| P7-F25 /exit/help/facts/rules/depth/verbose/nlp and component slash commands | `src/session.ms`<br>`src/options.ms` | `test/session.ms`<br>`test/options.ms` | parity/init.lisp command table; Phase5 unchanged; remembered paths only after successful fresh save/validated load<br>CLI text and caller-owned ports | 8; host-adaptation; scoped | Required parity within stated scope<br>Pinned suites / future requirement<br>profile: session |
| P7-F26 /retract/undo and unique correction preserving logical arrival | `src/session.ms`<br>`src/knowledge.ms` | `test/session.ms`<br>`test/providers.ms` | ordered claims, exact SPO/at/CF retraction, correction/group fact undo; facts loads clear history, undo preserves/revalidates current schema/rules<br>both VMs, explicit | 8; host-adaptation; scoped | P7-D02, P7-D04<br>Pinned suites / future requirement<br>profile: session |
| P7-F27 /forward predicate/why/conflicts and retained network reconciliation | `src/session.ms`<br>`src/rete.ms` | `test/session.ms`<br>`test/rete.ms` | Default forward/why/conflicts use real retained inference and bounded selected-support diagnostics; exact endpoint retraction/undo and explicit reconciliation; no alternate positive-only chainer required<br>CLI text, offline | 9; host-adaptation; scoped | P7-D01, P7-D06<br>Pinned suites / future requirement<br>profile: provenance |
| P7-F28 Guided rule-first asking, local/query variables, carry answers, confirm ground facts | `src/session.ms`<br>`src/triples.ms` | `test/session.ms`<br>`test/absence.ms` | expert-session-question!; actual prerequisite search, local labels, recomputation, explicit typed-fiat labels; bounded32 rounds<br>one caller-owned reader; both VMs pure | 8; host-adaptation; scoped | P7-D11<br>Pinned suites / future requirement<br>profile: asking |
| P7-F29 Enum/boolean/numeric answer choices, EOF/decline/retry/undo/retract during ask | `src/session.ms` | `test/session.ms`<br>`test/schema.ms` | parity/asking.lisp; strict scalars, numbered/literal choices, three attempts and same-reader mutations<br>CLI and both VMs injected ports; no physical/notebook claim | 8; host-adaptation; scoped | Required parity within stated scope<br>Pinned suites / future requirement<br>profile: asking |
| P7-F30 Application options depth8/facts-only0/min-confidence0/offline/domain/components/log/help/version | `src/options.ms`<br>`src/main.ms` | `test/options.ms`<br>`test/notebook.ms` | parity/cli.lisp; min-confidence labels legacy-selected answers, no reference consensus claim; hard offline, injected logger<br>CLI text; no HTTP capability | 8; host-adaptation; scoped | P7-D01, P7-D12<br>Pinned suites / future requirement<br>profile: session |
| P7-F31 Predicate-dash words, weak-confidence wording and variable-predicate fallback | `src/triples.ms`<br>`src/session.ms` | `test/display.ms`<br>`test/session.ms` | parity/reports.lisp; deterministic dash words/annotation labels; variable predicates explicitly refuse under D08<br>both VMs pure text; not NLP model | 8; host-adaptation; scoped | P7-D01, P7-D11<br>Pinned suites / future requirement<br>profile: session |
| P7-F32 Plain/no-color and logs separate from machine stdout | `src/main.ms`<br>`src/session.ms` | `test/absence.ms`<br>`test/session.ms` | existing pure reports/CLI; Phase8 optional explicitly injected severity-filtered logger, no environment import<br>CLI text; console colors scoped | 5; host-adaptation; scoped | P7-D11, P7-D12<br>Pinned suites / future requirement<br>profile: reports |
| P7-F33 Provider claim refresh, authored protection, two-service disagreement and stale readings | `src/session.ms`<br>`src/providers.ms`<br>`src/triples.ms` | `test/session.ms`<br>`test/providers.ms` | expert-session-provider-group!/retract-claim!/conflicts; endpoint-distinct provider claims and authored claims retained, nonolder same-identity endpoint stamp replacement in place, one group undo, injected unit disagreement refusal; actual acquisition/stale-request orchestration remains Phase12<br>both VMs pure injected groups; no live provider certification | 9; host-adaptation; scoped | P7-D02<br>Pinned suites / future requirement<br>profile: provenance<br>Unknown: No registry, attempts, transport, automatic stale refresh or declared JSON/name mapping. Provider endpoints are supplied provenance, not authenticated services. |
| P7-F34 Mermaid graph schema entity/value classification, IDs, labels and escaping | `src/mermaid.ms` | `test/mermaid.ms` | parity/diagram.lisp; typed sequential IDs, all claim metadata per visual group, bounded escaped Mermaid/SVG data<br>both actual VMs pure; no renderer claim | 10; implemented; scoped | Required parity within stated scope<br>Pinned suites / future requirement<br>profile: diagram |
| P7-F35 Symmetric relation detection, undirected edges and deterministic SVG layout | `src/mermaid.ms` | `test/mermaid.ms`<br>`test/rete.ms` | Verified one-condition variable-swap symmetry; bounded breadth-first layout/legend, clipped visible arrows/self-loops and metadata<br>both VMs pure; XML structure tests, physical rendering separate | 10; host-adaptation; scoped | P7-D05<br>Pinned suites / future requirement<br>profile: diagram<br>Unknown: Generation/legend placement is an explicit deterministic adaptation, not byte-identical reference layout. |
| P7-F36 /mermaid text/file, SVG and notebook image MIME | `src/session.ms`<br>`src/notebook.ms` | `test/session.ms`<br>`test/notebook.ms` | Standard /mermaid and explicit fresh .mmd/.svg pair; full prevalidation, no auto infer/IO, non-atomic prefix preservation<br>Real CLI/VFS and both-VM memory export; notebook remains Phase13 | 10; host-adaptation; scoped | P7-D10<br>Pinned suites / future requirement<br>profile: diagram<br>Unknown: Notebook image MIME is deferred; no browser/picker/native rendering or atomic replacement claim. |
| P7-F37 Deterministic squeezed entity IDs and generated-term recognition | `src/uid.ms` | `test/uid.ms` | services/uid.lisp; independently pinned Unicode/numeric IDs<br>both VMs pure/compiled CLI | 11; implemented; scoped | Finite hash/spelling limitations explicit<br>profile: service-uid |
| P7-F38 Location lookup into facts/session/UTC offset, reply refusals | `src/location.ms`<br>`src/services/declared.ms` | `test/location.ms` | future declaration-driven pure location reader; explicit acquisition<br>fixtures both VMs; live compiled Tauri only | 12; host-adaptation; deferred | P7-D12<br>Pinned suites / future requirement<br>profile: future |
| P7-F39 GRFON declaration read/write/resolve, schema and safe no-code data | `src/services/document.ms`<br>`src/services/describe.ms` | `test/document.ms` | Real GRFON/schema; three exact independent maps/roundtrips<br>both VMs | 11; implemented; scoped | No read/eval substitute<br>profile: service-documents |
| P7-F40 Groups/references/use/takes, typed fragments, cycles/arity/unknown-key refusals | `src/services/document.ms` | `test/document.ms` | Typed bounded expansion/wholesale overrides/stable merges<br>both VMs pure | 11; implemented; scoped | Arity/cycle/kind refusals<br>profile: service-documents |
| P7-F41 Sorted service-folder loader, bad-file isolation, three shipped declarations | `src/services/loader.ms` | `test/serviceLoader.ms`<br>`test/document.ms` | Explicit sorted VFS data catalog, whole bad-file refusal<br>both VMs | 11; intentional-enhancement; scoped | P7-D10, P7-D12; no registry/startup scanning<br>profile: service-documents |
| P7-F42 Declared request parameter coercion/range/enums/bool/list/date/required validation | `src/api/http_client.ms`<br>`src/services/declared.ms` | `test/parameters.ms`<br>`test/arguments.ms`<br>`test/declared.ms` | Pure GET preparation/defaults/strict validation/redaction<br>both VMs and CLI | 11; host-adaptation; scoped | No HTTP or environment keys<br>profile: service-requests |
| P7-F43 Declared reply once/each/series/units/annotations, identity and missing fields | `src/services/declared.ms` | `test/declared.ms`<br>`test/geocoder.ms`<br>`test/openmeteo.ms` |22 original facts; paths/series/about/labels/units and existing grouped admission<br>both VMs/CLI | 11; host-adaptation; scoped | Whole refusal before effects;32-fact admission cap<br>profile: service-replies |
| P7-F44 Key injection/redaction, GET deadlines/status/JSON refusal and offline capability | `src/api/http_client.ms`<br>`src/services/declared.ms`<br>`src/dotenv.ms` | `test/declared.ms`<br>`test/geocoder.ms`<br>`test/dotenv.ms` | future explicit credentials/transport; no dotenv import side effects<br>mock both VMs; live compiled Tauri only | 12; host-adaptation; deferred | P7-D12<br>Pinned suites / future requirement<br>profile: future |
| P7-F45 Provider registry/shape matching, about/from/request fill and generated-term refusal | `src/providers.ms` | `test/providers.ms` | future pure registry and request preparation<br>both VMs pure | 12; deferred; deferred | Required parity within stated scope<br>Pinned suites / future requirement<br>profile: future |
| P7-F46 Recursive acquisition, one-attempt request memory, ordered fallback and freshness | `src/providers.ms`<br>`src/session.ms` | `test/providers.ms` | future bounded explicit acquisition state machine<br>mock both VMs; live compiled Tauri only | 12; deferred; deferred | P7-D04, P7-D12<br>Pinned suites / future requirement<br>profile: future |
| P7-F47 Provider-answer whole-group undo, unique correction and unit/name disagreement refusal | `src/providers.ms`<br>`src/session.ms`<br>`src/services/declared.ms` | `test/providers.ms`<br>`test/geocoder.ms` | Phase8 injected-data group admission/undo exists; actual declared service answers/unit/name disagreement handling remain Phase12; no transaction<br>both VMs fixtures, optional compiled Tauri | 12; deferred; deferred | P7-D02, P7-D10<br>Pinned suites / future requirement<br>profile: future |
| P7-F48 Notebook framing cell/out/failed/draw/ask/answer/decline/done and stale IDs | `src/notebook.ms` | `test/notebook.ms`<br>`vscode-knowledge/test/kbnb-session.test.js` | future bounded notebook protocol host<br>pure both VMs; Node compiled process adapter | 13; host-adaptation; deferred | Required parity within stated scope<br>Pinned suites / future requirement<br>profile: future |
| P7-F49 Notebook session ownership, EOF/cancel, /exit refusal and explicit /online | `src/notebook.ms`<br>`src/engine.ms` | `test/notebook.ms` | future notebook lifecycle/capability guard<br>isolated process; never implicit HTTP | 13; deferred; deferred | P7-D12<br>Pinned suites / future requirement<br>profile: future |
| P7-F50 Version1 .kbnb ordered code/markdown cells, line-array source, no saved outputs | `vscode-knowledge/kbnb-file.js` | `vscode-knowledge/test/kbnb-file.test.js` | future compatible file serializer<br>pure Node/VFS, no VS Code required | 13; deferred; deferred | Required parity within stated scope<br>Pinned suites / future requirement<br>profile: future |
| P7-F51 Fake-controller queued execution, failure continuation, queued cancel, ask boxes and save bytes | `vscode-knowledge/kbnb.js` | `vscode-knowledge/test/kbnb.test.js` | future editor notebook controller<br>mock VS Code first; physical host later | 14; host-adaptation; deferred | Required parity within stated scope<br>Pinned suites / future requirement<br>profile: future |
| P7-F52 Editor real process stdout/warning distinction, state across cells, restart/stop and draws | `vscode-knowledge/kbnb-session.js` | `vscode-knowledge/test/kbnb-session.test.js` | future wdos compiled script bridge<br>fresh processes, no personal .env or session | 14; host-adaptation; deferred | P7-D12<br>Pinned suites / future requirement<br>profile: future |
| P7-F53 .kb language highlighting/comments/bracket configuration | `vscode-knowledge/package.json`<br>`vscode-knowledge/syntaxes/knowledge.tmLanguage.json`<br>`vscode-knowledge/language-configuration.json` | Unknown dedicated tests; static evidence only | future editor language registration<br>mock/static first, real editor separate | 14; host-adaptation; deferred | Required parity within stated scope<br>Pinned suites / future requirement<br>profile: future<br>Unknown: No pinned dedicated grammar test; static implementation and README only. |
| P7-F54 Editor settings/project/interpreter selection and GRFON diagnostics from describe schema | `vscode-knowledge/extension.js`<br>`src/services/describe.ms` | `test/document.ms` | future explicit wdos runtime/declaration schema adapter<br>editor mock first; physical editor separate | 14; host-adaptation; deferred | P7-D12<br>Pinned suites / future requirement<br>profile: future<br>Unknown: vscode-miniscript is a pinned gitlink, not an inventoried implementation tree; no dedicated knowledge-extension settings test. |
| P7-F55 Original runner preflight and delegated cli/repl/logging/notes-example boundary | `src/main.ms`<br>`src/session.ms` | `test/run.ms`<br>`test/repl.ms` | future host command/IO adaptation, not ported submodule internals<br>bounded CLI/console; full original runner unexecuted | 8; host-adaptation; deferred | P7-D12<br>Pinned suites / future requirement<br>profile: future<br>Unknown: Pinned gitlinks are recorded; their full source/tests and the notes example are outside this source inventory. Historical aggregate totals are not an oracle. |

## Decision register

### P7-D01 — Confidence policies are distinct

**Choice:** Retain signed legacy CF consensus, threshold/pruning and domain max-CF projection. Do not map reference min-confidence to *expert-cf-threshold*: it labels weak answers, not filters them.

**Adapter requirement:** Phase8 may add an explicitly named nonnegative reference report/query policy over claims with threshold zero and weakest-support confidence. It must independently test zero/weak claims, alternate supports and mixed evidence; temporarily changing a global threshold alone is NOT sufficient consensus parity.

**Ownership:** Existing approved legacy policy retained; later opt-in adapter design is Phase8/9.

**Independent witnesses:** `P7-C11`, `P7-C12`, `test/test-knowledge-base.lisp`, `test/test-g2-regression.lisp`.

### P7-D02 — Claims are not the triple store

**Choice:** Preserve exact authored SPO/at/CF sidecars, excluding source/fetched from same-claim identity, with current source refresh/authored protection. Triple projection cannot certify reference two-service answers, confidence-distinct answers, exact annotated retraction or provider correction.

**Adapter requirement:** Phase8/9/12 session admission must own ordered claims and history, and select explicit annotated views; never erase metadata to make differential rows equal.

**Ownership:** Phase4 policy retained; broader session claim semantics deferred.

**Independent witnesses:** `test/test-phase4-domain.lisp#claim-identity-source-and-query-time`, `test/session.ms`, `test/proofs.ms`.

### P7-D03 — Temporal axes and conclusion policies stay separate

**Choice:** Domain literal moments are inclusive/reversed wall-calendar or clock views; legacy intervals remain numeric half-open. No epsilon conversion, implicit timezone, monotonic-as-Unix clock or fabricated @variable conclusion window. Current source and Lisp half-open derivation can both use a hull for disjoint supports; equality with literal inclusive matching is NOT inferred.

**Adapter requirement:** Phase9 must freeze calls/place clocks, strict/short equivalence, support intersection/hull/union and written-at versus derived windows independently. Claims concerning unsupported mixed axes/zones refuse.

**Ownership:** Earlier temporal policies retained; full temporal adapter Phase9.

**Independent witnesses:** `P7-C08`, `P7-C09`, `P7-C10`, `test/test-phase4-domain.lisp`, `test/test-forward-chaining.lisp#a-derived-fact-from-facts-that-never-meet-holds-over-their-span`.

### P7-D04 — Logical arrival order is a session view

**Choice:** Legacy prepend/base ordering, agenda salience/specificity/recency and exact ordered indexing are unchanged. Corpus answer sets deliberately do not assert MiniScript arrival/discovery order.

**Adapter requirement:** Phase8 ordered session claims/history must preserve unchanged positions on correction and append re-added facts. Phase10/12 reports consume that view; no engine sort or indexed-bucket reordering.

**Ownership:** Existing indexing and engine order retained; session adapter Phase8.

**Independent witnesses:** `test/rete.ms`, `test/session.ms`, `test/test-indexing.lisp`, `test/test-g2-regression.lisp#multi-variable-alternate-supports-and-stable-order`.

### P7-D05 — Open symmetry is a known shared limitation

**Choice:** Reference backward visited guarding loses reversed answers in fully open symmetric queries despite ground and forward proofs. The current Lisp public domain wrapper shares that limitation for the minimal witness. Do not label Lisp backward as complete or deliberately drop correct forward answers.

**Adapter requirement:** Phase8 may expose explicit finite forward/fact-only query views; a new completeness/tabling policy is NOT authorized here. Document bounded recursion and keep ground/open/forward witnesses separate.

**Ownership:** No engine change; any general query redesign requires new authorization.

**Independent witnesses:** `P7-C13`, `P7-C14`, `P7-C23`, `P7-C24`, `test/rete.ms:515-529`.

### P7-D06 — Explicit forward and stronger supported negation

**Choice:** Reference Rete skips not(...) bodies and add runs the network. Lisp keeps explicit run-inference, supported bounded snapshot negation/aggregates, independent justifications and truth maintenance. Extra supported conclusions are intentional, not failures; do not silently forward-fire on admission.

**Adapter requirement:** Phase8 /forward must state which policy/view ran; report reference skipped features as reference limitations. Keep cycle/refusal/recovery evidence and existing budget bounds.

**Ownership:** Earlier owner-approved explicit inference/negation retained.

**Independent witnesses:** `P7-C15`, `P7-C16`, `P7-C17`, `P7-C18`, `test/rete.ms:230`, `test/test-domain-forward.lisp`, `test/test-forward-chaining.lisp`.

### P7-D07 — G4-D1 unchanged

**Choice:** Approved half-away rounding, integral precision -12..12, invalid/no-value and no NaN. Existing 40 independent C++ vectors, 32 matches/eight deliberate deviations remain authoritative; P7-C20 is a supplemental fractional case, not a replacement oracle.

**Adapter requirement:** A different precision policy needs separate owner approval and independent captures; no widening/capping or expectation regeneration.

**Ownership:** Owner approved G4-D1, no new decision needed.

**Independent witnesses:** `P7-C20`, `dev/nlp/expert/g4-policy.json`, `dev/nlp/expert/g4-reference.json`, `test/test-g4-vectors.lisp`.

### P7-D08 — Bounded strict data grammar, not arbitrary MiniScript text fallback

**Choice:** Keep exact two-field authored predicates, quoted text/numeric distinction, bounded readers/writers and unknown expression/variable-predicate refusals. Reference pipe convenience forms and unknown nested-call fallback text are not silently accepted. Canonical writer always quotes text, so byte formatting is not parity.

**Adapter requirement:** Later line/value dispatcher may support explicitly labeled reference conveniences with separate tests; never use read/eval/load on data or relax existing canonical admission.

**Ownership:** Existing bounded grammar policy retained.

**Independent witnesses:** `P7-C02`, `P7-C06`, `P7-C19`, `P7-C22`, `test/test-domain.lisp`, `test/test-phase4-domain.lisp`.

### P7-D09 — Legacy API and extra capability preservation

**Choice:** Domain binding equality does not replace legacy comparison-only equal. Signed CF, OAV/inheritance, localized count/sum, rule CF/salience and private memo-context reset remain explicit extra legacy APIs. Unsupported canonical export refuses rather than erases fields.

**Adapter requirement:** Future parity APIs remain separately named; do not change global matching/threshold/memo semantics or claim those extra forms are micro-expert .kb syntax.

**Ownership:** Existing migration/API policy retained.

**Independent witnesses:** `test/test-domain.lisp#expression-and-binding-semantics`, `test/test-g2-regression.lisp`, `test/test-persistence.lisp`.

### P7-D10 — Host ownership/storage and bounded failure guarantees

**Choice:** One KB per fresh VM, explicit VFS paths, stage-before-install, fresh non-atomic/non-durable saves, explicit reset/rebuild for ordinary errors. No multi-session transaction, callback rollback, forced-termination cleanup or Pharo renderer assumption.

**Adapter requirement:** Later session/path/publication adapters must specify ownership and capabilities; preserve G1/G3 witnesses, exact canonical/frozen inputs and legacy persistence version1 exclusions.

**Ownership:** Earlier approved bounded policy retained.

**Independent witnesses:** `P7-C21`, `test/test-phase4-storage.lisp`, `test/test-g1-recovery.lisp`, `dev/nlp/expert/check-g3-failures.mjs`.

### P7-D11 — Proof/report semantics versus presentation bytes

**Choice:** Preserve selected proofs, prerequisite classification and user variable origins. Existing Lisp proof data/text need not byte-match MiniScript merged-reason trees, primed rendering, ANSI or words; current whole-fact /ask is not the reference guided ask.

**Adapter requirement:** Phase8 needs independent report/ask transcripts for multiple derivations, depth exhaustion, failed bindings and already-provable prerequisites. No physical console/editor claim from fake controllers or headless cells.

**Ownership:** Current report API retained; guided presentation adapter Phase8.

**Independent witnesses:** `test/proofs.ms`, `test/absence.ms`, `test/test-explanation.lisp`, `test/test-phase5.lisp`.

### P7-D12 — No automatic network/environment/editor authority

**Choice:** Inference is offline. Future HTTP needs explicit credentials, mocked transport first and compiled Tauri capability; browser/PWA and ordinary wdos CLI do not provide live HTTP. No personal .env, live service, startup lookup, native app/editor launch or dependency bootstrap in Phase7.

**Adapter requirement:** Phase11-14 pure fixtures and explicit host adapters, bounded deadlines/output, complete protocol markers and refusal before effects. Fake-controller evidence is not physical renderer/editor acceptance.

**Ownership:** Explicit user authorization/capability needed for later live acceptance.

**Independent witnesses:** `dev/nlp/expert/capture-phase7-reference.mjs`, `dev/nlp/expert/differential-phase7.mjs`, `docs/manual/13-network-resources.md in WDOS_ROOT`, `vscode-knowledge/test/kbnb.test.js`.
