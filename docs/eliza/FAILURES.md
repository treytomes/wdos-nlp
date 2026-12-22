# Phase16: inspectable failures and finite repetition studies

These tools expose authored-rule weaknesses, not improved understanding.
They do not change ORIGINAL, install another default profile, hide invalid edits,
or classify generated bot turns as human sentiment. They are optional Lisp
libraries; Chat, its composer/caret, Ctrl+E/Ctrl+D, and its single input owner
remain on their existing paths. No network, file writes or personal session
operation is involved.

## Why a fluent answer can still be a failure

`eliza-reply/trace` still executes **one** responder/scorer pass. Its additive
version1 `failures` field counts actual-path observations:

| Reason | Meaning |
| --- | --- |
| `pattern-miss` | A tested clause did not match the decomposition. Aggregated counts avoid crowding out match/delegation events. |
| `required-empty` | The pattern matched but a required capture was empty. |
| `ordered-skip` | An earlier accepted decomposition in the same topic suppressed testing this one. This is **not** a pattern miss. |
| `no-candidate` | The ordinary rule scan found no acceptable candidate. An adapter or memory can still supply the reply. |
| `target-miss` | The selected delegation target failed to rematch the original clauses; fallback wins rather than the next candidate. |
| `policy-disabled-recall` | The profile disables legacy FIFO recall. |
| `recall-not-due` | A queued FIFO topic exists but periodic recall is not due. |
| `memory-empty` | FIFO is enabled but has nothing queued. |

The final `decision` separately says `rule`, `memory`, `fallback`, `blank` or
`quit`. Counts can coexist: no candidate plus empty memory plus fallback is
normal. Structured-topic adapters retain their own eligibility/relevance
evidence; these FIFO reasons do not pretend to explain an enabled adapter.
Invalid profile installation or staging still fails whole-policy validation;
it is not converted into a conversational-sounding fallback.

The compact counts survive detail truncation without changing the128-event,
16384-string-scalar or4096-data-node detail budgets. Per-clause pattern misses
are **counts only**, with the existing chronological rule-level `rule-miss`
witnesses. Readable Ctrl+E trace summaries show the counts; rendering or copying
a trace cannot rotate responses, recall memory or score another turn.
Old version1 traces without this additive field still render.

## Fixture coverage and shadowing

```lisp
(require "nlp/eliza/experiments/failures.lisp")
(define report
  (eliza-coverage-report 'original
    '("I feel" "I feel sad" "I need rest. I want help." "table")))
(for-each (lambda (line) (display line) (newline)) (eliza-study-lines report))
```

The source may be a registered profile id/current descriptor or an
`eliza-author` draft. Drafts undergo full validation but are **not installed**.
Every fixture uses one fresh, independent, unscored session, so results measure
first-turn script selection, not accumulated memory or response rotation.

The structured report includes:

- Per-rule selection counts and accepted-match/not-tested witness inputs.
- Actual same-priority declaration-order losses, with fixture inputs.
- Exact duplicate patterns **and requirements within one ordered topic**.
  This narrow static check identifies suppression in the ordinary scan, not
  global unreachability: delegation can still explicitly reach that rule.
  Differing patterns are not assumed equivalent or subsumed.
- Exact repetitive authored templates, by `(rule zero-based-index)` references;
  at most64 details with total count/truncation metadata.
- Repeated **full** outputs with earlier witness inputs; clipped prefixes are
  never used to assert output equality.
- Explicit incomplete-trace metadata. A rule not selected by these fixtures is
  `not-selected-in-fixtures`, not “unreachable” or “fully covered.”

Limits:1..16 fixtures,256 original scalars/32 expanded words/4 clauses each,
8192 cumulative **full** reply scalars. Exceeding cumulative output refuses the
report, without changing any live session. Retained fixture replies are clipped
to256 scalars with original lengths. Match witnesses include actual delegation
rematches; they are not claims that the rule won the top-level scan.

## Identical-input experiment

```lisp
(define comparison
  (eliza-repetition-study 'original
    '("I feel sad" "I FEEL sad!" "I feel calm" "I feel sad")))
```

Two independent sessions compare ordinary rotation with an explicit
`reject-identical` study policy. The latter rejects a normalized input equal to
the previous accepted conversational input **before** calling its responder.
Rejected rows have no invented trace and do not advance counters. Blank/quit
still bypass conversational processing and retain that prior comparison input.
Nonadjacent repeats after another accepted input are allowed.

ORIGINAL's normal repeated-FEEL answers remain “Why do you feel sad?” then
“When do you feel sad?” The alternate study rejects the second input, so its
next accepted FEEL uses the second template. This is an experiment result, not
a new Chat/profile default or automatic refusal of repeated human wording.
Limits are the same16 bounded fixtures and8192 combined full reply scalars.

## Bounded two-session study

```lisp
(require "nlp/eliza/profiles/workshop.lisp")
(define exchange
  (eliza-two-session-study 'original 'workshop "Hello" 6 2048 4096))
```

Arguments are left profile, right profile, **explicit starting text**, maximum
turns, total input-scalar budget and total retained output-scalar budget.
Even identical profiles get two independent fresh sessions. A receives the
starting text, B receives A's reply, then A receives B's reply. Each submitted
turn keeps its actual single-pass trace; no scorer or ambient topic adapter
is installed. Reports contain copied data, not executable session authority.

Hard limits are1..16 turns,1..4096 total input scalars,1..8192 retained output
scalars, and256 scalars/32 words/4 clauses for each submitted input. The study
stops at the first limit, blank/quit or repeated `(speaker,input,reply)` exchange.
Oversized generated next input is not submitted. Output exhaustion clips the
retained reply with original length and explicit truncation metadata, then stops;
the trace keeps its separately bounded evidence. Repeated same-speaker outputs
and exchange recurrence cite earlier turn numbers.

**Observed exchange recurrence is not a proven whole-state cycle:** response
counters or memory may differ behind the same text. Neither repetition nor
fluent-looking output establishes reasoning, intelligence or improved
understanding. No endless autonomous conversation is available.

## PARRY is not another DOCTOR profile

PARRY is a different architecture associated with explicitly modeled internal
state and conversational strategy, not ELIZA decomposition/reassembly with
different answer strings. Phase16 implements **neither** PARRY nor a diagnostic
model of a person. Deeper source/architecture investigation remains in
Phases19–20; numeric trait experiments have their own Phase29 gate.

[RFC439](https://www.rfc-editor.org/rfc/rfc439) was published on21 January1973
and records an18 September1972 exchange: PARRY ran at SAIL, DOCTOR at BBN Tenex,
accessed from UCLA/SEX. The archive's
[pinned2026 reanimation report](https://github.com/jeffshrager/elizagen.org/blob/077a08117e24780bfba087f1986892800198effd/blog/parry-parries-again.html)
calls its demonstration a **quasi-replication**. It pairs recovered PARRY with
Weizenbaum's original CTSS ELIZA, rather than the downstream BBN Lisp ELIZA
in the historical pairing, and transfers turns by hand instead of emulating
the original network. Those are material differences. Our finite toy pairing
is further removed and is not an exact replication of either exchange.
These two source pages were reviewed on2026-12-20; no historical program was
executed or imported and no transcript was copied into fixtures.

## Run and validation

With the project mounted as `/home`:

```lisp
(run-file "nlp/eliza/examples/failures.lisp")
(run-file "tests/eliza/failures.lisp")
```

From the host checkout, the root launcher keeps CLI imports within its scoped
home (executing the nested example directly would exclude its parent imports):

```sh
node ../wdos/bin/wdos.mjs nlp/eliza/example.lisp failures
node tests/eliza/run-eliza-failure-tests.mjs
```

The focused runner passes73 independently authored checks per actual evaluator,
the existing173 trace and103 extension checks per evaluator, and the compiled
CLI suite/finite example. Cases cover single-pass scoring, read-only inspection,
independent rotations, exact witnesses, invalid drafts, truncation, budgets,
blank/quit and observed recurrence. Imports remain quiet and VADER-free.
The unified `node tests/eliza/run-eliza-tests.mjs` regression also invokes the
focused runner and exited0 on2026-12-20, including the existing ELIZA/profile/
authoring/teacher, CLI, synthetic Chat/recovery/Continue/Abort, Phase14/24/28/23/27
and fresh-worker image checks. Phase16 is complete within this declared scope.
This is headless mechanism/CLI evidence, not physical UI, usefulness or
historical-execution certification. Phase26's unresolved native/synthetic
recovery qualification remains separate.
