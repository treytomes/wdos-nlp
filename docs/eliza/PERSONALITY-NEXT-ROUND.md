# Personality: next-round automated evidence and joint review

2026-12-20. This implements the autonomous testing portion of the
[19/20/29 regroup](REGROUP-19-20-29.md), not additional personality dimensions,
historical PARRY reconstruction. The subsequent scoped user walkthrough is
recorded below separately from automated evidence.

## Delivered

| Work | Evidence |
| --- | --- |
| Complete low/middle/high grid | All81 combinations of four traits, with independent task/factual winners and declaration-order ties; identical owners, complete traces, no trait drift, factual availability, intent/concise/no-suggestions precedence |
| Multi-turn state | Factual interruption invalidates the old pending question; misunderstanding/greeting/correction/cancel/reopen sequences preserve their explicit contracts |
| Fixed-input repetition | Fresh high-initiative owner repeats its first suggestion on its third `notes` turn; exact output witness is retained without rejecting input |
| Two-bot study | Two fresh personality-enabled owners use the existing Phase16 finite exchange driver; retain actual traces, observed recurrence, limits and final copied settings |
| Cross-policy isolation | Scored/unscored replies and personality decisions agree; positive/negative wording cannot edit traits; explicit Expert user preferences remain separate claims |
| Unsupported composition | Phase24 context and Phase27 recall refuse strategy/1; Phase28 methods refuse a personality-owned selector slot without mutation; personality refuses ORIGINAL/foreign selectors |
| Compiled controls |320×216 synthetic viewport, preview through resize/focus recovery/Apply, midconversation defaults/Cancel, draft/caret and earlier-decision preservation |

The focused runner passes **118 existing +1812 next-round +38 isolation checks
per actual evaluator**. The1812 include1782 matrix checks (22 per cell) and30
sequence/study checks. The compiled CLI also runs the full matrix and finite
study example. Actual compiled Chat/worker fixtures pass separately.
The existing Phase28 wording-policy/fault-injection suite also passes136 checks
per evaluator after the ownership fix.

The normal ELIZA runner invokes these focused and Chat checks. Separate VADER
regressions again pass4703 scorer and5832 trace checks per evaluator.
The first expanded full ELIZA/Expert rerun stopped in Phase27's compiled CLI
at its existing30000ms deadline,after both131-check topic model suites passed.
An isolated `node tests/eliza/run-eliza-topics-tests.mjs` rerun exited0,including CLI,
compiled Chat and allowlist checks. This does not establish the cause of the
deadline failure. The second full regression exited0,including Phase27,the new
personality checks,existing Phase28 regression,compiled CLI and expanded Chat/
image fixtures. No deadline was widened. The first failure remains unexplained.

The ownership tests found a real bug: Phase28 disable/context/inspection APIs
treated any occupied core selector-state slot as their own. This could overwrite
or misreport personality's ten-slot state. They now validate the eight-slot
wording-policy layout and current script before access. Existing fault-injection
tests may wrap a selector while preserving its valid state; that remains supported.

## Finite studies and execution

`experiments/personality-study.lisp` exposes:

```lisp
(eliza-personality-sequence-study traits inputs)
(eliza-personality-two-session-study left-traits right-traits start turns input-limit output-limit)
```

They create private unscored strategy/1 sessions and explicitly attach personality.
Passing `strategy` alone to the older profile study still means **legacy replies**.
No caller session,scorer,ambient reply extension,network,history corpus or physical
device enters these studies. All fixtures/settings are independently authored.

Sequence limits:1..16 inputs,each<=256 scalars/32 expanded words/4 clauses,
<=8192 full output scalars. The exchange driver retains its1..16 turns,
<=4096 total input/8192 retained output bounds and its explicit stop reasons.
Output clipping is visible; recurrence is observed `(speaker,input,reply)`
repetition,not proof of a whole-state cycle or general chatbot quality.

From the project root:

```sh
node tests/eliza/run-eliza-personality-tests.mjs
node tests/eliza/host/personality-checks.mjs
node ../wdos/bin/wdos.mjs nlp/eliza/example.lisp personality-studies
```

In a compiled console with the project mounted:

```lisp
(run-file "nlp/eliza/examples/personality-studies.lisp")
```

The CLI command deliberately enters through the root dispatcher: its `/home`
mount contains the whole ELIZA package,not only `examples/`.

## Findings to review together

1. **The number grid is stable,not smoothly expressive.** Band positions within
   one authored band are equivalent. For task requests,verbosity currently has
   no vote unless `explain` is eligible. Directness versus verbosity matters on
   known factual questions. Decide whether these distinctions are understandable.
2. **There are only two suggestion phrasings.** Repeated `notes` alternates them,
   then repeats. This is an honest finite-policy limit,not adaptive conversation.
   Decide whether a clarification/review/close option would improve repetition.
3. **Bot-to-bot replies fall outside the exact-input vocabulary.** Both become
   clarification-oriented and stop after four exchanges on observed recurrence.
   The curious bot asks which part of notes to clarify; the active bot asks whether
   the task is notes or testing; the next pair repeats those exchanges. High initiative does
   not magically understand another bot's prose. This is evidence against a
   broad conversation claim,not evidence that more trait values solve it.
4. **The misunderstanding flag is observational today.** It persists through
   greeting/factual interruption,but a pending clarification followed by `yes`
   can still offer a suggestion and clear it. Tests record that current behavior;
   they do not declare it useful. Choose whether to make it a real eligibility
   guard,change the acknowledgment semantics or remove the unused distinction.
5. **Composition is deliberately restricted.** Expert claims can coexist as an
   independently owned evidence store; Phase24/27/28 conversational adapters do
   not thereby become one combined strategy policy.

No policy was automatically changed to make these witnesses look better.
Previous-reply/topic guards,presets and a new clarification policy remain
separate implementation decisions after this review.

## Scoped user acceptance and remaining joint tasks

On2026-12-20 the user completed the seven-step
[walkthrough](PERSONALITY.md#scoped-user-walkthrough): factual answer/readable
Ctrl+E,preview/Cancel,curiosity/initiative contrast,verbosity/concise precedence,
correction/cancel/abstention,and draft/caret/resize/leave-return/normal exit.
The initiative change felt "a bit pushier" but "the right response". This is
scoped practical acceptance in the user's console,not a platform-wide claim.
No engine/hardware identity or independent directness contrast was established.

- [x] Perform the scripted usefulness walkthrough and record observed strategy/
  follow-up/control behavior without inferring general conversational usefulness.
- [ ] Decide whether to retain/reweight directness versus verbosity.
- [ ] Decide what repeated clarification and unresolved misunderstanding should do.
- [x] User checks the existing numeric composer preview/Apply/Cancel,notices,
  midconversation edits,draft/caret and leave-return in their actual console.
  Reset-to-default and additional platform/hardware cases remain untested by
  the user; synthetic coverage is not physical acceptance of those cases.
- [ ] Compare directness independently with other settings held fixed; do not
  infer that comparison from the initiative/verbosity tests.
- [ ] Keep Phase26's intermittent debugger refusal separate; a passing personality
  fixture or a later full regression does not explain that issue.

The first numeric-control tranche has scoped walkthrough acceptance. Broader
policy review remains open. No graphical slider panel is claimed or agent-driven
personal app/image/clipboard/device access performed.
