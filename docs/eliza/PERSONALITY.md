# Phases20/29: explicit task state and numeric strategy traits

**Implemented experimental tranche,2026-12-20.** Phase20's architectural
comparison and Phase29's first numeric-control implementation share one
independently authored `strategy/1` profile and session-owned adapter.
This is **not PARRY**, a psychiatric simulation, a personality assessment,
an LLM or a clinically useful tool. This finite experiment remains separate from
the new default [BASELINE character](BASELINE-PROFILE.md) and independently
authored [PARRY-inspired study](PARRY.md). ORIGINAL and DOCTOR remain preserved.

## Historical lesson and evidence limits

[Phase19's source ledger](TRADITIONS.md) selects:

- P3: Colby,Weber,Hilf's1971 *Artificial paranoia*,section4,printed pp6–15.
  The paper describes MLISP/PDP6/10 implementation, prepared linguistic replies,
  Fear/Anger/Mistrust with different persistence and thresholds, personal versus
  topic data, ordered scanning and context-directed follow-ups. These are
  **the fictional model's variables**, not measurements of a user. Its arithmetic
  parameters are expressly illustrative, not psychological calibration.
- P1: RFC439,published1973,records the1972 SAIL-PARRY/BBN-Tenex-DOCTOR exchange.
- P2: the pinned2026 reanimation instead pairs the recovered PARRY image with
  original CTSS ELIZA and transfers turns manually. It reports missing supporting
  files and late1974 file choices, not a rebuild of P3's exact program.

Read-only preservation review selected
[sailing-on-arpanet `fc4fb68ba2e5e9121cfe812165e4b6c94499c8e9`](https://github.com/larsbrinkhoff/sailing-on-arpanet/tree/fc4fb68ba2e5e9121cfe812165e4b6c94499c8e9):
the tree,`[PAR,BLF]/qparry` and `parry.dart`. The former is small network-access/
diagnostic configuration, not model strategy source; the latter is binary archive
material and its naive text decoding is **not** an MLISP listing. P2 spells one
added support file `QPERRY`; the inspected tree spells it `qparry`. Do not silently
identify these as a byte-identical artifact.

No MLISP model source,emulator or image was imported or executed. Exact historical
state updates,source/image correspondence and per-artifact reuse licenses remain
unverified. Any faithful reconstruction needs separately pinned dependencies,
verified encoding/support-file repairs and explicit isolated-execution approval.
No equation,clinical framing,archived dialogue or historical parameter is copied.

**Lesson used here:** explicit program state can constrain eligible conversation
strategies before wording is chosen. Our task state and numeric settings below
are original designs,not approximations to the historical affect variables.

## Traits: stable settings, not user attributes

Each is an exact integer0..100,default50. Authored bands are0..33,34..66,67..100,
mapped to0,1,2. Adjacent positions in a band can be behaviorally identical;
no probabilistic or psychometric precision is implied.

| Setting | Observable effect |
| --- | --- |
| Curiosity | Raises `clarify` rank: ask which part of an explicit task to clarify |
| Directness | Raises `answer`/`acknowledge`: prefer a compact known answer or a simple task acknowledgment |
| Initiative | Raises `suggest-next-step`: offer an authored reversible option, never execute it |
| Verbosity | Raises `explain`: include a fuller authored explanation, never invent a fact |

For the same `notes` input: all-low chooses acknowledgment,high curiosity chooses
clarification,and high initiative chooses a suggestion. For `What is ELIZA?`,
high verbosity chooses an explanation containing the answer; high directness can
favor the compact answer. This changes **strategies**,not merely adjectives.

No VADER value,Expert confidence,topic relevance or user wording learns/adjusts
traits. Numeric settings are the bot's declared behavioral policy,not inferred
facts about a person.

## State and selection

The typed dialogue vector is `#(goal pending unresolved phase)`:

- Goal: `#f`, `notes` or `testing`.
- Pending question: `#f`, `goal` or `step`.
- Unresolved misunderstanding: Boolean; set by explicit misunderstanding or an
  unrecognized input,not inferred emotion.
- Phase: `clarify`, `offer` or `close`.

Finite input classes recognize independently authored requests such as
`What is ELIZA?`, `notes`, `I want to organize notes`, `testing`,
`I mean testing`, `yes`, `next`, `cancel`, `stop`, `unclear`, `hello`.
Unknown text remains inert text and receives honest clarification,not an invented
answer. Complex/compound inputs are not claimed to be understood.

1. Existing core validates input and stages optional scoring.
2. The adapter derives one event and staged next state.
3. Known factual answers constrain eligibility: both `answer` and `explain`
   contain the known answer. Curiosity cannot replace it with a question.
4. Explicit eligible intent wins; confirmed `concise`, `ask-help` or
   `no-suggestions` preferences constrain the remaining choice. An ineligible
   intent is visibly refused,not converted into a false factual answer.
5. Rank eligible strategies by band times weight: directness3,others4.
   Strict `>` preserves the declared candidate order on ties.
6. Render one authored template and stage one per-strategy rotation.
7. Core commits state,counters,score and reply once only after successful work.

`yes` after a pending task clarification can select a suggestion under the same
traits that selected clarification before. `I mean testing` explicitly replaces
the goal. `cancel` clears the goal and closes the task; `next` after that has no
eligible strategy and honestly abstains. Suggestions do not authorize actions.

Limits remain the core4096-scalar input/output,128-word/32-clause normalization and
existing128-event/16384-string-scalar/4096-node trace quotas. There are8 finite
input classes,6 result strategies including abstention,one4-slot state vector,
four traits,six two-position rotation counters and at most1000000 accepted turns.
There is no additional search,inference,network,logging or transport budget.
Rejected/scoring/quota failures cannot partially commit the staged session.

The existing selector seam handles copying/reset/accepted/bypass actions.
`personality` is an additive single-pass trace event containing the trait
snapshot,prior/new state,eligible strategies,rank contributions,template id,
source turn and override reason. Ctrl+E renders that actual evidence.
Ctrl+D remains independent optional VADER arithmetic. Inspection never reruns
selection,rotation,inference or scoring.

## Explicit APIs and numeric controls

```lisp
(require "nlp/eliza/integrations/personality.lisp")
(define bot (make-eliza-personality))
(eliza-personality-set! bot
  '((curiosity . 100) (directness . 0) (initiative . 0) (verbosity . 50)))
(eliza-reply/trace bot "notes")
(eliza-personality-settings bot)
(eliza-personality-decision bot)
```

`make-eliza 'strategy` alone is the legacy profile without personality.
`make-eliza-personality` explicitly enables it. `eliza-personality-enable!`,
`eliza-personality-off!`, `eliza-personality-context!` and
`eliza-personality-cancel!` are unscored actions on one owner.

The first controls are keyboard-accessible **labeled numeric composer fields**
shared by finite CLI and standard Chat:

```text
/traits begin
/traits curiosity 100
/traits directness 0
/traits initiative 0
/traits verbosity 50
/traits apply
```

`/traits defaults` edits the detached preview; `/traits cancel` discards it.
`/traits status`, `on`, `off`, `reset-state` are explicit controls.
`/strategy intent explain` and `/strategy preference concise` set declared
constraints; `unspecified` clears them. Commands are at most256 scalars and are
never sent to the responder/scorer. All values/endpoints/bands are available in
the status string; a small console notice may clip it,without changing data.
The existing Chat's explicitly requested leading-`=` USER Lisp evaluation remains
a separate unscored application command,not part of personality selection.

The existing `ui-draw-slider!` is a painter with application-owned value/capture
updates,not a ready numeric controller. We reuse the existing composer rather
than invent another widget/input loop. **No graphical slider panel is delivered.**
Apply rejects a stale preview if a conversation/settings change occurred.

## Ownership, lifecycle and portability

- Every session owns its settings,state,counters and evidence. No global map or
  Expert conversational KB is introduced. Simple eligibility/arithmetic needs no
  inference; any future proof-bearing reasoning must use isolated `nlp/expert`.
- Off clears transient dialogue and resumes exact legacy strategy replies and
  counters; it does not retroactively feed personality turns into legacy rotation.
- New/reset clears dialogue,personality rotations and accepted count but retains
  numeric settings and enable choice. Switching to another profile detaches the
  selector. Repeated Chat attachment does not reset or rescore.
- Chat clear discards presentation history and transient dialogue but preserves
  stable traits,rotation and scoring counts. Preview is cancelled on clear/new.
- Trait edits do not rewrite earlier message traces. Inspection returns copies.
- `eliza-personality-snapshot` returns version1 data with exact strategy/1 target,
  typed state and counters. Latest evidence is deliberately omitted; the caller
  or Chat retains it. Restore validates all fields before attaching to an explicit
  owner and copies them. No callbacks,UI state,backend handles or automatic disk
  persistence enter this snapshot.
- Ordinary compiled session images retain the existing Chat history/latest
  evidence. Fresh-worker restore and explicit reattachment were tested in a
  disposable memory home,not the personal app. Save only after scopes close.

## Validation and remaining acceptance

[Next-round evidence](PERSONALITY-NEXT-ROUND.md) adds the full81-combination grid,
multi-turn/repetition/two-bot studies and cross-policy refusal tests. It records
current policy limits without changing them and separates the remaining joint review.

`node tests/eliza/run-eliza-personality-tests.mjs` passes118 independent checks in
each actual evaluator and compiled CLI,including low/middle/high contrasts,
band endpoints,ties,explicit constraints,corrected goals,pending cancellation,
copy ownership,invalid values,scorer/quota failure preservation,disabled parity
and portable settings/state restoration. Quiet imports and absent VADER pass.

`node tests/eliza/host/personality-checks.mjs` passes actual compiled Chat/worker
fixtures for numeric preview/Apply/Cancel,visible strategy differences,
Ctrl+E/D,exactly-once VADER,draft/caret,resize/recovery,Continue/Abort,repeated
attachment and fresh-worker image restoration. These are synthetic host tests,
not physical hardware or human usefulness certification.
Both warm UI images and cold data/model images preserve canonical owners and
state through first UI import; clear/profile-switch isolation also passes.

Separate VADER regressions pass4703 scorer and5832 trace checks per evaluator.
The full `node tests/eliza/run-eliza-tests.mjs` ELIZA/Expert regression rerun exited0,
including existing suites,Phase16/19,118 personality checks per evaluator,
compiled CLI and compiled Chat/image fixtures.
Phase26's intermittent debugger refusal is not explained by these checks.

Phase20 is complete for the architectural/original-toy scope. Phase29's initial
numeric-control implementation has **scoped user walkthrough acceptance** on
2026-12-20. Independent directness comparison,broader policy review and optional
graphical control enhancement remain separate work.

### Scoped user walkthrough

**Performed with the user,2026-12-20.** The user confirmed the factual answer,
readable Ctrl+E,detached preview/Cancel,curiosity-driven clarification and follow-up,
initiative-driven suggestion,verbosity/explicit concise preference,correction/
cancellation/abstention,and draft/caret preservation through resize/leave-return
with normal exit. Higher initiative felt "a bit pushier" but "the right response";
the verbosity/concise contrast was interesting and worked as expected.

This accepts the seven-step card below in the user's actual console. Platform/
engine/hardware were not specified. It does not certify every numeric combination,
independent directness usefulness,physical reset-to-default,image restoration,
debugger behavior,OS devices or broader conversational usefulness. Repetition and
unresolved-state redesign remain open decisions,not inferred requirements.

Reusable card,in your compiled wdos console:

```lisp
(run-file "nlp/eliza/examples/personality-chat.lisp")
```

1. Send `What is ELIZA?`; Ctrl+E should show the actual strategy/traits.
2. Preview curiosity100,initiative0,directness0; Cancel once,then repeat and Apply.
3. Send `notes`,then `yes`: do clarification and the following option make sense?
4. Apply curiosity0,initiative100,directness0; send `notes` again. Is the change
   useful and predictable rather than just different?
5. Try verbosity100 on `What is ELIZA?`,then `/strategy preference concise`.
6. Send `I mean testing`,`cancel`,`next`. Are correction and abstention honest?
7. Edit a draft; resize/leave-return and exit normally. No OS/device access or
   personal images are required for this card.

Please report confusing/repetitive behavior separately from control/rendering
failures. We should revise the authored policy from that evidence,not claim realism.
