# Phase23 — explicit Expert domain contexts

Phase23 reuses `nlp/expert` for typed claims, structural unification, backward
queries and owned evidence. It does **not** add another inference engine or
automatically extract facts from conversation. ORIGINAL, DOCTOR, response banks,
FIFO memory, VADER, Chat and its input owner are unchanged. Phase27 will supply
conversational extraction, relevance and recall policy.

## Finite example

In a fresh wdos session with this source folder mounted as `/home`:

```lisp
(run-file "/home/nlp/eliza/examples/expert.lisp")
```

Expected first two lines:

```text
A: confirmed + like -> complete
B: same IDs + avoid -> no-answer
```

The example then prints A's actual supporting evidence and an ordinary ORIGINAL
reply. The inference result is **authored eligibility**, not a usefulness rank,
diagnosis, sentiment or proof of a real-world preference.

For an explicit reusable context:

```lisp
(require "/home/nlp/eliza/integrations/expert.lisp")
(define conversation (make-eliza))
(define facts (make-eliza-expert-context conversation))
(eliza-expert-admit! facts "message-1" "topic-1" 1
  'confirmed "gardening" 'like)
(eliza-expert-query facts '(?message eligible-topic ?label))
(eliza-expert-evidence facts)
(eliza-expert-release! facts)
```

Loading the adapter is quiet and does not create a context, read domain files,
load lexicons, open input or start an application. Explicit construction reads
the schema/rules as data; `facts.kb` documents the empty defaults rather than
installing shared disclosures. It never evaluates `.kb` text. Ordinary ELIZA
startup does not import Expert.

## Authored domain, metadata and meaning

`domains/topics/{schema,rules,facts}.kb` use Expert's existing reader/semantics.
The version is `eliza-topics/1`; there are **no shared seed disclosures**.
Mutable fact, rule, schema and evidence data are copied for each context.

Each explicitly supplied disclosure has a message ID, topic ID, nonnegative
turn number, report kind, label and preference:

- IDs:1..128 scalars; label:1..256 scalars; turn:0..1000000.
- Kind:`user-reported`, `quoted`, `unconfirmed`, `confirmed`.
- Preference:`like`, `avoid`.
- `mentions-topic`, `has-turn`, `report-kind`, `topic-label` and
  `topic-preference` are typed facts. Unique fields refuse conflicting metadata
  before any publication. Corrections use explicit exact replacement.
- A two-step authored rule derives `confirmed-topic`, then `eligible-topic`
  only for confirmed + like. Quoted/unconfirmed/user-reported alone do not
  satisfy that rule.

The caller supplies these classifications. There is no subject, quotation,
truth, emotion or sarcasm detector. Turn numbers are typed ordinal metadata,
not invented civil timestamps or certainty factors. ELIZA IDs live in predicates;
they are not disguised as Expert service/fetched-time source metadata.
Expert's real source/time/confidence fields remain available through the generic
context API and retain endpoint identity and actual fetched metadata.

`eliza-expert-claims`, `eliza-expert-query` and `eliza-expert-evidence` return
copies. `eliza-expert-retract!` removes an exact claim; `eliza-expert-replace!`
stages exact old/new claims as one undo group. `eliza-expert-undo!` and
`eliza-expert-reset!` affect only this context, not ELIZA's conversation.
Changing the owner's profile refuses further use; release and explicitly create
a new context. It never silently transfers disclosures to another profile.
Different domain versions likewise require explicit new construction or verified
snapshot restoration, not automatic migration.

## Real isolation in Expert

The new `nlp/expert/context-state.lisp` routes engine state through an explicit
owner. `expert-state-module` expands existing Expert source reads/writes to
owner-cell access; it does not copy or regenerate an engine implementation.
Only the current **owner pointer** is dynamically scoped. KBs, rules, tables
and caches are never temporarily swapped into the global KB.

Owned cells cover OAV/SPO/base/derived claims, claim order/revisions, assertion
clock/recency, rule definitions/freshening, query memo and live carrier caches,
working memory, inference snapshots, listeners/extension registrations, domain
definitions and forward caches when that optional module is present.
Each domain query freshly binds its execution policies, visited-goal stack
and candidate index, so a nested caller's transient query state cannot leak.
The selected confidence policy is legacy, annotation windows reference,
facts-only false and civil query time absent. These are execution settings,
not swaps of another context's facts or caches.

The old globals remain the legacy default outside an owner scope; the existing
singleton `parity/session.lisp` API remains singleton and is not used here.

`expert-context-create`, `expert-context-call` and `expert-context-release!`
are the low-level boundary. The backward-only
`expert/domain/context.lisp` adds validated domain ownership and publication.
Two contexts can be live, queried interleaved and explicitly nested in the same
VM. Each owner permits one active call; this is not concurrent threads or another
VM/worker. No transient host ports/VM handles are needed.

Registered callbacks are trusted code, not a sandbox. Contexts own their
listener collections; a malicious callback can still explicitly mutate an
unrelated global or perform external effects. Such effects are not rolled back.
Provider registries, credentials, network services, personal files and the
Expert application are not imported by this adapter. Forward inference remains
an explicit separate API; loading/admitting/querying does not run it.

## Queries, actual evidence and bounds

The selected structured query surface is positive SPO, bounded `and`/`or`,
`equal` and `not-equal`. Existing Expert freshening, repeated-variable matching,
occurs checks, backtracking and branch isolation are reused. Negation,
aggregation, clock/service calls and undeclared query predicates return
`unsupported`, not a fabricated false answer.

A result has `status`, `answers` and `work`:

- `complete`: owned logical answer groups.
- `no-answer`: completed search found no answer, **not real-world falsity**.
- `incomplete`: the12-level engine search bound was reached.
- `quota`: cumulative work, alternatives or copied-evidence budget was exceeded.
- `unsupported`: preflight refused the selected construct/data.

Incomplete/quota results contain no partial answers. Retrying explicitly with a
valid request starts with clean memo/live-carrier caches; different queries
cannot accumulate an unbounded retained cache. Unknown backend failures quarantine that
backend and require explicit `eliza-expert-recover!`; they never trigger an
automatic responder retry.

Answer rows reuse `expert-project-solutions`: bindings, answer claims, exact
support claims and actual evidence environments/carrier paths. These are owned
proof references from the completed query, not a new `expert-prove` search.
`eliza-expert-evidence` only copies the retained result; it does not re-query,
score or advance recency. No additional Ctrl+E/D view or input loop is installed.
Inference confidence remains distinct from statistical probability, VADER
polarity, conversational relevance and logical truth.

Limits per generic domain context:

| Data/work | Bound |
| --- | --- |
| Base claims / authored rules |128 /32 |
| Admission group / undo groups |16 /32; refuse, never evict |
| Validated document/snapshot |8192 visited nodes,32768 text scalars, depth24 |
| Individual string / term structure |8192 scalars; finite acyclic plain lists/scalars |
| Query branches / search depth |8 per `and`/`or` /12 engine levels |
| Query work |20000 charged evaluator/unifier operations maximum |
| Alternatives |64 default, explicit1..128 maximum at intermediate result sets too |
| Copied support/output |Same8192-node/32768-scalar/depth24 budget |

Charged work is an implementation counter, not CPU time. Candidate inventories
are additionally bounded by the admitted facts/rules. History has at most32
bounded documents (about1Mi scalar text before representation overhead). No VM
fuel/journal/ABI limit was increased.

## Publication and faults

Admission/group/replacement/retraction/undo prevalidate the complete next
document and history budget. A fresh candidate engine receives this owner's
registered hooks, then installs through existing Expert APIs without inference.
Candidate installation receives a separate document copy; actual base claims,
rules/schema and empty OAV/derived stores are verified against the staged
document. A successful-but-mutating hook cannot silently publish unexpected
facts or alias the owned model. Only a verified successful candidate is published.
The previous engine remains usable
after schema/quota/candidate-hook refusal; no ELIZA session state is touched.
The candidate is discarded after installation failure. Arbitrary callback side
effects remain outside this guarantee.

Publication clears stale query/proof state, preserves claim order and assertion
recency independently of reconstruction order, and releases only the old owned
engine. Reset clears facts/history/recency. Unknown failures during an active
backend operation mark that backend faulted. Explicit recovery reconstructs
last-published claims and resets transient caches/hooks to module defaults; it
does not promise to restore an interrupted computation or failed callback effects.
After a backend fault, recovery replays published fact order with a fresh
assertion clock rather than trusting potentially modified backend recency.
Typed turn/source metadata in the published claims remains unchanged.
Released contexts cannot be recovered.

## Images and explicit persistence

Use `eliza-expert-snapshot` for portable data: format/version, authored document,
facts, publication revision and assertion recency. No engine, listener closures,
memo, working memory, input owner, worker or port handle is in that snapshot.
`expert-domain-context-restore` verifies the exact version **and** supplied
schema/rules before constructing a new backend. Undo history/latest query are
deliberately not restored.

`eliza-expert-detach!` keeps a snapshot in the wrapper and releases its backend;
`eliza-expert-attach!` explicitly verifies/rebuilds it for the same profile.
For fresh-worker images, the tested portable path saves bare snapshots after
releasing live wrappers, then imports matching sources and reconstructs them.
Do not rely on migration of live context/type definitions or old Phase28 images.
No automatic disk write, `.kb` save, personal image restoration or publication
occurs. wdos's explicit image Save remains distinct from these data APIs.

## Validation

```sh
node tests/eliza/run-eliza-expert-tests.mjs
node dev/nlp/run-expert-tests.mjs
node tests/eliza/run-eliza-tests.mjs
```

On2026-12-20, focused tests passed **60 Expert ownership/domain checks and31
ELIZA adapter checks per actual evaluator**, the finite example, compiled CLI
and a data-only fresh-worker image round trip. They cover contradictory sessions,
identical IDs, multi-step/multiple answers, exact sources, correction/undo,
retraction, invalidation, branch/occurs/freshening behavior, nested ownership,
legacy isolation, candidate/backend faults, limits and exact version/recency
restoration. The evidence-reader test makes query evaluation throw to prove
that presentation does not re-infer.

The exact standalone-app allowlist now includes58 runtime files, including the
optional adapter, three domain documents and its backward-only Expert dependency
graph. An isolated compiled CLI executed that exact allowlist successfully.
No application bundle was written or published; the ignored local Hayward PDF
remains unbundled.

One focused run measured20 warm interleaved finite queries at121ms reference
and133ms compiled. Whole fixtures including imports/setup took2457ms/11761ms.
These are headless fixture observations, not physical latency, numerical
performance guarantees or universal compatibility. The full ELIZA regression
passed, including Phase14/24/28, VADER observation, CLI, Chat and images.
The complete legacy Expert catalog also passed8626 checks across101 runs. Its
initial aggregate run hit the900-second host deadline after all VM suites and
the first three CLI suites passed. The remaining14 CLI,12 G3 failure-contract
and32 console checks passed in targeted runs. G3's dependency inventory was
updated from13 to14 with an explicit assertion that `context-state.lisp` is
captured; its12 original fixture hashes and runtime checks were unchanged.
This is segmented regression evidence, not a claim that the timed-out invocation
itself succeeded, nor requalification of the separate provider/network work.

Phase23 is complete for this explicit domain/context scope.
No conversational-usefulness or physical Chat/OS acceptance is claimed for this
explicit data-only adapter.
