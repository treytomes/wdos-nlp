# Phase27 — structured topics and relevance-based recall

This was delivered as an **opt-in ORIGINAL adapter**. It now explicitly supports
BASELINE too, and standard BASELINE startup enables it. The pure core's memory
policy remains unchanged.
Phase23's isolated Expert contexts supply typed record facts and eligibility
support; ELIZA separately supplies authored extraction, relevance and wording.
VADER supplies neither facts nor recall authority. No LLM, learning, world-truth,
diagnosis, general semantic understanding or historical compatibility is claimed.

Phase27 is complete within its declared opt-in scope: implementation, the final
combined automated regression and the separate human usefulness walkthrough
are accepted. Broader conversational quality and native qualification are not
claimed.

## Short walkthrough

Use a fresh compiled session with the updated source folder mounted:

```lisp
(run-file "/home/nlp/eliza/examples/topics-chat.lisp")
```

This explicit example uses ORIGINAL/structured memory without requiring VADER.
Ordinary `init.lisp` now has `(define eliza-app-topics? #t)`, enabling structured
memory at compatible ORIGINAL/BASELINE startup, alongside
independently configured VADER/reply selection, in Chat and CLI. Other startup
profiles skip this incompatible integration; direct attachment still refuses.
Require/load of the initializer remains core-only.

Enter each line separately:

1. `My garden has roses` — ordinary ORIGINAL reply; store t1.
2. `clouds` — fallback, not an immediate FIFO reminder.
3. `flowers` —
   `Earlier you said: "my garden has roses". Would you like to return to this topic?`
4. `/topics why` — yellow notice: `related-topic / t1` and origin.
   Ctrl+E shows the actual topic decision; Ctrl+D remains separate VADER arithmetic
   when scoring/detail is enabled.
5. `/topics show t1` — wrapped **Topics (inspection)** data, not a fake speaker turn.
6. `flowers` — no repeated automatic reminder: cooldown/one-time use applies.
7. `/topics correct t1 My garden has tulips` — supersede t1 with t2.
8. `/topics resume t2`, then `continue` — explicitly return to the correction.
9. `/topics forget t2`, `/topics list` — remaining superseded t1 is ineligible.
10. `/topics clear`, `/topics off`, then Escape.

Review whether the reminder is useful, proportionate and inspectable. Tests
cannot answer that human question. The finite no-UI example is
`(run-file "/home/nlp/eliza/examples/topics.lisp")`.

### Scoped user acceptance — 2026-12-20

The user ran the interactive walkthrough and described the third-turn reminder
as useful, “like a gentle nudge back towards coherent sentences.” They confirmed
that inspection worked, appreciated the authored gardening category, and
confirmed that explicit resume recalled the corrected tulips statement rather
than roses. They then confirmed that forgetting behaved as expected and the
overall memory felt helpful without being intrusive.

This closes the scoped human usefulness gate. The user did not separately
report the repeated-`flowers` cooldown result or Ctrl+E/D behavior; those retain
their automated evidence, not new physical sign-off. The host/platform was not
recorded, and this acceptance does not certify general semantic understanding,
all conversational cases or broader native input/rendering behavior.

## API and authored domain

```lisp
(require "/home/nlp/eliza/integrations/topics.lisp")
(define session (make-eliza))
(define topics (make-eliza-topics session)) ; initially disabled
(eliza-topics-enable! topics)
(eliza-topics-reply topics "My garden has roses")
(eliza-topics-reply topics "clouds")
(eliza-topics-reply/trace topics "flowers")
(eliza-topics-inspect topics)
(eliza-topics-decision topics)
(eliza-topics-release! topics)
```

Independent sessions require independent adapters; there is no global map or
shared mutable conversation KB. `topics-chat.lisp` adds finite
`eliza-topics-chat-submit!`, existing-loop `eliza-topics-chat-resume! topics chat
[stats?]`, and `eliza-topics-stream-run`. No new input reader/owning loop is added.

`domains/recall/{schema,rules,facts}.kb` defines `eliza-recall/1`, independently of
Phase23's `eliza-topics/1` example. No common seed disclosures exist. Typed binary
predicates encode label/content/source, creation/mention turns, extraction/report
kind, active/superseded/expired status, unused/used state and confirmation/
supersession. Existing Expert readers/unification/backward queries supply
`topic-related`, `resumable-topic`, `recall-candidate` and actual support routes.

Finite one-clause prefix rules recognize `My`, `I like`, `I enjoy`,
`I am working on` as reports, and `I want`/`I need` as requests—not preferences.
`I do not like` or recognized statements with `not`/`never` are conservatively
unconfirmed; literal quotes are quoted. Explicit Phase28 wording limitations
persist in stored classification: quotation→quoted; other limits→unconfirmed.
Exactly one whole-word group must match: gardening, music, work, family, study,
sleep, exercise or cooking. Multi-label/multi-clause/third-party/unrecognized
inputs are not silently promoted. These are English-oriented **syntactic guards**,
not subject, quotation, sarcasm, language or semantic detectors.

Copied version1 records retain stable ID, canonical content, label, original
source/excerpt, extraction rule/kind, creation/latest mention, latest source,
status/use/recall and confirmation/supersession references. Identity is exact
`(label, canonical content, original kind)`. Repetition updates recency without
another topic or replacing the original origin. Different subjects/kinds are
not merged. Content normalizes case/punctuation/contractions; the reminder is
not a verbatim transcript quote. The bounded original excerpt is separate.

## Eligibility is not relevance

Expert proves active reported/explicitly confirmed record eligibility. Automatic
recall also requires unused state; explicit resumption may use an already-used
record. Quoted/unconfirmed/request records need explicit confirmation.

ELIZA then applies this separate policy:

- Selected ORIGINAL rules always win, including fixed verse, delegation and
  choices. Explicit intent/preferences/limitations suppress automatic recall.
- A fresh/updated report is not interrupted by an older automatic reminder.
  Current quote/negation/third-party or task-leading syntax also suppresses it.
- Candidates need a whole-word label match and age2..64 accepted adapter inputs.
  Rank=`4 × distinct matched group words`, plus1 for mention within8 inputs.
  These are policy numbers, not probability, certainty or understanding.
- Order: rank, newest mention, stable ID. Top-two gap<2 abstains. Another active
  same-label record can require clarification even if not logically eligible.
- One automatic recall/topic; global three-input cooldown. Repetition does not
  rearm use. Explicit ID resumption bypasses automatic age/use/cooldown limits,
  not useful-rule/task precedence. Expired/superseded records cannot resume.

No recall is normal. After64 inputs without mention a record expires but stays
inspectable until forget/re-mention. Re-mention refreshes status/age, not prior use.
Turns are an adapter-lifetime ordinal clock, not civil timestamps or confidence.
Blank/quit/commands/review do not advance it.

## Controls, corrections and privacy

`/topics on/off/status/list/show ID/why/forget ID/clear/confirm ID/correct ID
explicit-statement/resume ID/intent NAME/recover` are bounded controls.
Tools toggles/inspects. Phase28 controls/menus remain available when loaded.
`show` adds a presentation-only inspection message/ID; commands never score.
`why` copies the last accepted topic/control decision, never re-infers.

Confirmation preserves original kind/origin and records explicit user action;
it does not certify world truth or permission. Correction needs an unambiguous,
unnegated labeled report and a free slot. It creates a new ID, supersedes only
the named old record and records a control source. Ambiguous/quoted/negated/
duplicate/quota corrections refuse intact, not silently resolve contradictions.
No confidence correction substitutes for value replacement.

Resume selects the next accepted input's topic without submitting it. Intent
values: `unspecified`, `debugging`, `factual-answer`, `continue`, `clarify`;
these suppress recall, not generate task answers. Refusal preserves pending
metadata; accepted input consumes it. History clear drops pending constraints
but preserves records. Disable clears structured data/backend; re-enable starts
empty. Profile switches clear data and disable on unsupported profiles; returning
requires explicit enablement. `/new`/`eliza-topics-reset!` clear conversation
and structured data.

Legacy FIFO/rotation/scoring are preserved where left; enabled-mode inputs are
not retrospectively fed into FIFO. Forget does not clear the legacy FIFO or
transcript, securely erase copies or revoke returned strings/proofs. IDs/control
IDs/Chat epochs/input clock do not rewind within an adapter lifetime.
No automatic disk writes, telemetry, networking, credentials/providers, forward
inference or personal initialization edits occur.

## Origins, images and publication

Origins survive history eviction as bounded excerpt/reference. Chat references
include an adapter Chat-object epoch and monotonic ID; availability requires the
same object/epoch and retained **You** message. New Chat objects, inspection/error
rows or reused row positions cannot silently rebind an origin. Missing means
unavailable, not a replacement message. Numeric API source IDs are caller-declared
references, not authenticated receipts. The optional association retains only
the already bounded Chat model, never reparses its history.

`eliza-topics-snapshot` returns format1 owned data, domain/profile versions,
records, clocks/IDs, enable choice, pending metadata and verified facts.
It excludes backend, latest query/trace, Chat association, caches and input/
worker/port authority. Release adapters before explicitly saving bare snapshots.
`eliza-topics-restore session snapshot` checks exact schema/rules/version,
profile and data/fact/provenance consistency before reconstructing a backend.
Latest decision is absent; restore never recalls/scores. Pending metadata waits
for future accepted input. Portable old Chat origins remain unavailable rather
than guessing by ID. Arbitrary live/old-core/type image migration is not promised.

Core integration runs only on the explicitly staged session, including Phase28
clones; nested foreign calls have another root. Original accepted source is
scored once. Extraction/update/query/rank/reply/trace use private state and
verified fresh Expert candidates. Final unused→used facts are verified after
complete reply/trace construction and before live publication. Refusal preserves
core memory/counters/scores/offers, records, metadata and prior publication.
Candidates release on unwind. Supports describe eligibility **before** marking
used; inspection reuses those historical supports, not a new query.

An active-backend fault refuses input before scoring until explicit `recover`
rebuilds from last-published records, clears latest evidence and preserves pending
constraints. It does not trust damaged backend facts or replay old inputs.
Arbitrary private-callback/USER Lisp effects are not transactional or sandboxed.
Accepted Chat presentation failure retains honest “Do not resend” handling.
Control decisions do not rewrite the last conversational reply trace.

| Bound | Value |
| --- | --- |
| Topics, including inactive |8; refuse overflow, no silent eviction |
| Content / excerpt |160 scalars each |
| Facts |10..12/topic, at most96; inherited cap128 |
| Candidate visits / alternatives |8 /8 |
| Eligibility work |One query/input,12000 charged operations,12 engine levels |
| Data/output |8192 nodes/32768 scalars/depth24 |
| Input |Existing4096 scalars/128 words/32 clauses; no widened VM budget |
| Lifetime input/topic/control/Chat epoch counters |1000000; explicit exhaustion |

## Validation

`node tests/eliza/run-eliza-topics-tests.mjs` passed **131 checks per actual evaluator
and compiled CLI** on2026-12-20, plus the finite example. Synthetic compiled
console tests pass configured startup, actual recall/list/show/off/on,
Ctrl+E/D, scoring, draft/caret, resize/recovery, real menu, Continue/Abort,
caller/input cleanup and independent portable fresh-worker images.
The cold-image fixture found/fixed first Chat import redefining canonical core
session types; first UI/stream imports now preserve already present core.
The exact allowlist/configured CLI and full rerun results are recorded in STATUS.

The final combined ELIZA runner exited0, including the existing
ORIGINAL/DOCTOR/Phase14/24/28, CLI/console/workbench/image suites, Phase23
contexts and the new Phase27 fixtures. One finite20-input workload measured300ms
reference and220ms compiled; these include policy/validation/backend work and
are headless fixture observations, not physical latency guarantees.

The63-file exact runtime allowlist also passed a configured compiled CLI sequence
through recall, `why`, wrapped-data `show`, `off` and quit. The first CLI fixture
found command handling outside the stream loop's guarded continuation; this was
fixed rather than weakening the inspection/continuation checks. The retained
VADER rerun passed4703 scorer/5832 trace checks per evaluator. No bundle or
publishing occurred. A finite20-input benchmark runs separately from the unit
test datum to preserve the reference evaluator's unchanged time budget; timings
are fixture observations, not physical latency promises.

Cases cover unrelated/related input, precedence, repetition, quotation/negation,
ambiguity, correction/confirmation/forgetting, age/expiry/quota, copied inspection,
source epochs/eviction, nested independent sessions, Phase28/scorer parity and
input/render/trace/backend/candidate failure preservation. These are headless/
synthetic observations, not physical Tauri/OS latency, universal language
qualification or human conversational-usefulness approval.
