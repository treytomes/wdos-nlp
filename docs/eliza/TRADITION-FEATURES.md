# Phase19 decisions: capture features, not formats

**Research/design contract,2026-12-20.** The [source ledger](TRADITIONS.md)
distinguishes published architecture from our local observations. This document
selects useful mechanisms and finite future acceptance cases. It does **not**
implement Phase20–22, claim AIML conformance or install another default profile.

## A.L.I.C.E. lesson: native authored conversation features

Reference evidence is Wallace's early account A1 and the July2001 AIML1.0A
transitional DTD A2—not AIML2, Program AB or the2013 foundation “brain”.
A2 establishes available constructs, not exact evaluator behavior. We borrow
ideas, not XML tags, category content, matching semantics or interpreter code.

`eliza-tradition-features` exposes an owned, finite11-row plan. Its `design`
evidence and `implemented? #f` apply to this plan, not a claim that existing
ELIZA mechanisms are absent. Proposed rows are not runtime capabilities.

| Feature | Decision / existing seam | Independently authored acceptance case |
| --- | --- | --- |
| Categories / authoring | Reuse versioned Lisp rules, author validation and inspectable declarations | A malformed rule leaves the prior independent profile intact |
| Captures | Reuse wildcard/group captures and capture-local reflection; not AIML numbering | Show captures for an authored pattern and their single reflection pass |
| Precedence | Reuse explicit rank and declaration order; do not reproduce Graphmaster ordering | Two matching rules have an explainable winner; a failed higher-ranked pattern does not shadow a successful lower rule |
| Previous reply (`that` idea) | Proposed opt-in context with copied last successful reply and rule id | After an authored question, `yes` matches only in that session; another session and a reset do not inherit it |
| Topic context | Proposed explicit conversational topic; **not** Phase27's remembered user facts | A topic switch removes old contextual eligibility; clear restores context-free selection |
| Redirects | Reuse delegation first; assess separate bounded text normalization only if needed | A simple alias reaches one canonical rule; a cycle refuses before state commits or scoring repeats |
| Predicates | Proposed allowlisted per-session slots for explicit authored data, not user profiling | A user-provided workshop preference can be inspected, corrected and forgotten without modifying another session |
| Conditional templates | Proposed finite equality/presence tests over slots; not evaluation of Lisp input | Missing is different from explicit false; chosen branch and reads are exposed in the existing trace |
| Alternatives | Reuse deterministic rotation and the explicit choice hook | A repeated input cycles while a fresh session starts at the first alternative |
| History | Proposed bounded copied history with explicit lifecycle; no automatic transcript files | Overflow discards only the oldest declared entries; reset/forget clears them; inspection never changes selection |
| External effects | Exclude XML parsing/validation, entities, scripts, applets, system commands and implicit I/O | Code-looking input stays text; no parser or extension can execute it |

### Proposed native extension contract

These are **candidate limits**, not changes to current core budgets:

- Use native Lisp data and existing author validation. At most16 contextual
  guards per rule,8 allowlisted slots with values at most256 scalars, one active
  topic at most64 scalars, one previous reply at most256 scalars plus full-length
  metadata, and8 copied input/reply pairs of at most256 scalars each.
- A truncated previous reply must not silently count as a full-string match.
  Prefer stable rule ids for exact provenance; refuse a guard requiring an
  unavailable full reply. History is not evidence of user identity or emotion.
- Require explicit opt-in on an independent profile/session. ORIGINAL and
  DOCTOR stay untouched. No ambient adapter, new global conversational KB or
  mutation of the caller's declarations.
- Read candidate guards from one pre-turn snapshot. Preserve the current
  rank/order pipeline; context only removes ineligible candidates. Missing slots
  fail equality tests; presence is separate from a stored `#f`.
- Stage writes and commit once after successful bounded rendering. Blank, quit,
  refusal and aborted turns do not commit feature state. Define reset, profile
  switch, correction and forgetting explicitly before adding image support.
- Keep delegation's original-input rematch distinct from text-rewriting
  redirects. If rewriting is justified later, bound to4 hops and256 scalars per
  rewritten input; detect repeated targets/text and fail without partial commits.
  Redirects must not call the scorer again or start another input reader.
- Keep output within the existing4096-scalar limit; never grow trace/event,
  evaluator or transport budgets. Record source rule, guard results, branch,
  redirect path and committed writes in the existing single-pass trace.
- If eligibility needs proofs, use isolated `nlp/expert` contexts. Template
  presence/equality tests are data operations, not a second inference engine.
  Keep authored relevance separate from proof. VADER remains wording evidence;
  no slot or transition is inferred psychological truth.
- Preserve Chat composer/caret, one input owner and exactly-once scoring.
  Ctrl+E explains the actual turn; Ctrl+D stays separate VADER analysis.

Before implementation, first assert existing rank/capture/delegation/rotation
witnesses, then add pure contextual model tests, then single-pass engine tests
and only then Chat/stream/image integration. Run identical corpus inputs against
fresh independent profiles. No historical reply is an answer key.

## PARRY lesson: a separate explicit strategy model

P3's1971 model uses internal Fear/Anger/Mistrust and scanning/strategy context;
these are the authors' fictional model variables, not measurements of a user.
The paper describes prepared replies, topic data and context-directed follow-ups.
This differs from simply ranking ELIZA keywords or choosing a warmer response.

**Candidate Phase20 experiment:** a separate, independently authored workshop
assistant with3 named task states (`clarify`, `offer`, `close`), at most8 event
kinds,24 declared transitions and16 authored reply templates. Event extraction
uses literal authored requests, not VADER or inferred mental states. Require
deterministic transition selection, state-before/event/state-after traces,
explicit reset and abstention. Use the shared corpus's repetition, ambiguous
input, topic shift and contradiction cases plus at most16-turn runs.

No historical equations, diagnoses, conspiracy scenario, parameter copying or
claim of PARRY recreation. No borrowed source/image/emulator dependencies.
At most256 input and4096 output scalars per turn; bounded feedback exchanges
reuse Phase16. Keep this a sibling experiment unless a specific generic context
mechanism proves useful in ELIZA. Execution requires Phase20 authorization.

## Jabberwacky lesson: retrieval and explicit data ownership

J1 describes stored conversational material and contextual matching, but not
reproducible indexing, ranking, feedback or retention semantics. Treat those as
unknown, not a license to train on public users.

**Candidate Phase21 experiment:** a separate offline retrieval toy over at
most16 independently written dialogue pairs, each input/reply at most256 scalars.
Ship a versioned manifest with author/provenance and use only those pairs.
Propose exact-token overlap with an explicit previous-example tag as context,
stable declaration-order ties, a declared minimum score and abstention below it.
These are our design choices, **not** Jabberwacky's algorithm.

Explain the source-example id, matched tokens, context contribution, rejected
candidates and tie rule. No interpolation may invent a historical reply.
Corpus ingestion is a separate explicit action; ordinary conversation never
writes, trains or logs. Any later data editing needs validation, versioning,
reversibility and separate authorization. Reject examples containing unsafe
personal-data requests or executable effects before activation; never display
an unsafe candidate merely because it ranks first.

Test repetition, context mismatch, contradiction, unsafe examples and abstention
with the common finite corpus. Keep state to one context tag and at most8 copied
turns; output at most256 scalars; bot pairs at most16 turns under explicit
cumulative budgets. No scraping, service calls or archived dataset import.
Execution requires Phase21 authorization.

## Documentation-only and permission gates

- Exact PARRY executable/source/reconstruction corrections and historical
  evaluation; no operating a1974 image to “finish” a1971 paper comparison.
- Proprietary Jabberwacky search/learning rules and historical user conversations.
- AIML compatibility, XML syntax, version-specific wildcard priority, random
  sampling, arbitrary scripting/HTML and unreviewed ALICE category “brains”.

The current decision is **no third-party code, rules or dataset reuse**.
Unknown licenses are a no-use gate, not a research failure or inferred consent.
P3's repository access terms and printed copyright are recorded separately;
neither licenses PARRY software. Any later reuse requires exact artifact pinning,
full notices, dependency review and separate authorization.

Phase19 can conclude as a source-backed design review with these explicit
unknowns. Future phase implementation must not quietly expand into an AIML
interpreter, a historical clone or a new training corpus.
