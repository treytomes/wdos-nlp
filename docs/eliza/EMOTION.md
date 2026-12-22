# Fictional emotion drift — implementation plan and contract

Both BASELINE and PARRY retain a private three-component vector:
**concern,irritation,guardedness**,each an exact integer0..100. These are authored
character variables,not subjective feelings,measurements of the user or historical
PARRY equations. Stable personality traits remain separate.

## Authorized tasks

- [x] Implement a shared,versioned pure state/update/query module.
- [x] Use different resting states and sensitivities for BASELINE and PARRY.
- [x] Stage one update per accepted turn,including fallback/topic recall;
  delegation must not repeat it. Blank/quit/control/inspection/failure do not drift.
- [x] Use VADER's already-staged evidence only,never call the scorer again.
- [x] Gate wording evidence by quotation/subject/mixed/declared limitations.
  Negative wording increases concern,not irritation; positive wording does not
  establish trust. Explicit authored challenge/repair/reassurance cues are separate.
- [x] Bias eligible authored replies without overriding explicit preferences,
  factual availability,topic ownership or the exact Bible verse.
- [x] Provide copied introspection and actual transition/selection trace evidence.
- [x] Test both VMs, multi-turn trajectories,bounds,recovery,profile isolation,
  refusal/single-pass scoring,reset and fresh images; exercise compiled Chat/CLI.
- [x] Keep historical source unbundled and ORIGINAL/DOCTOR unchanged.

## Initial original model

| Setting | BASELINE | PARRY |
| --- | --- | --- |
| Resting concern/irritation/guardedness |10/5/10 |15/10/35 |
| Per-turn return step toward rest |3 |1 |
| Maximum negative-wording concern input |6 |10 |
| Explicit challenge irritation/guardedness input |10/12 |16/18 |

Negative-only wording supplies `4 + round(2*neg)` concern for BASELINE and
`6 + round(4*neg)` for PARRY. These original integer buckets deliberately permit
accumulation above the return step; they are not calibrated psychological units.
Trust questions add guardedness8/18; fear wording adds concern6/12; repair adds
concern4/guardedness2. Reassurance subtracts12/10 from each component.

Each eligible accepted turn moves one return step toward rest,then applies bounded
inputs and clamps0..100. There is no wall-clock timer. A reassuring turn reduces
levels but does not erase a tense history. VADER positive-only wording may reduce
concern by2; it never reduces guardedness. Missing evidence still allows the
declared slow return,not a fabricated neutral VADER observation.

Model1 wording input required a single unquoted first/second-person clause.
Model2 also uses bounded explicit reported subject context for a following
`it`/`that`,excluding object criticism and clearing context on topic changes.
Mixed positive/negative evidence and explicit limitations suppress it. The same
quote/subject/limitation guard applies to authored interpersonal cues. Exact
challenge phrases increase irritation/guardedness; explicit repair increases
concern,not anger; trust questions increase guardedness. Explicit reassurance
reduces all components. This syntactic vocabulary is deliberately finite.

BASELINE at concern>=35 enters concerned mode,favors acknowledgment and suppresses humor; irritation
or guardedness>=40 favors direct,low-pressure clarification and suppresses
proactive suggestions. Stable traits still rank eligible alternatives. PARRY
uses concerned/direct/guarded modes at concern/irritation>=40 or guardedness>=50.
Model2 adds lower exit thresholds and a recovering repertoire; the exact
[coherence contract](CHARACTER-COHERENCE.md) records those bounds.
Identity/factual/fixed-verse replies remain protected.

`How do you feel?` explains the fictional response mode without claiming subjective
feelings. Copied settings/last-transition APIs expose prior levels,return step,
accepted cue,wording reason/contribution,new levels and source turn. Queries do
not advance state. Explicit reset clears drift; image restoration preserves the
versioned state,not live devices.

## Evidence and remaining limits

`integrations/emotion.lisp` now owns model2. BASELINE/6 stores it in personality3;
PARRY/3 stores the same model alongside its selector. Old incompatible character
states require a fresh session,not silent migration. Core bypasses append the
validated original text for memory/fallback; existing selectors keep their
original leading arguments. The staged update latch prevents repeated delegation
visits from updating twice,and `accepted` clears it for the next turn.

Pure-library controls:

```lisp
(eliza-emotion-settings session)
(eliza-emotion-decision session)
(eliza-emotion-context! session '(quotation))
(eliza-emotion-context! session '())
(eliza-emotion-reset! session)
(eliza-dialogue-settings session)
```

These inspect/control data without submitting a turn or changing stable traits.
BASELINE's existing `/wording` limitations also gate drift. `How do you feel?`
is a real conversational turn and therefore includes the ordinary return step.
`/emotion status/why/reset` and `/emotion context LIMIT/reviewed` use the existing
command hooks,not a new reader or slider. The Bot emotion display is separate
from cumulative VADER wording statistics and never advances state.

`tests/emotion.lisp` passed101 checks per actual evaluator,including negative/
neutral/positive/challenge/repair/reassurance trajectories,bounds,independent
profiles,multiple selection visits,early and late refusals,protected replies,
topic recall and missing/limited evidence. The focused runner also passed the
existing BASELINE61/personality65/PARRY16/response136/strategy118/topics131/
profiles85/core138 checks,fresh compiled images and the exact application
allowlist's BASELINE/PARRY CLI startup.

The compiled-console fixture passed actual both-profile emotion replies,
BASELINE→PARRY→BASELINE independent reset,and PARRY-startup→BASELINE trait/state
attachment alongside existing topics,Ctrl+E/D,recovery,Continue/Abort and image
checks. These are synthetic host observations,not physical certification.

Model2 adds141 both-evaluator coherence checks,fresh repair/mode images,and
compiled Chat/CLI command/display evidence in [CHARACTER-COHERENCE.md](CHARACTER-COHERENCE.md).

Human usefulness,
psychological validity,universal quotation/subject detection and historical
fidelity are not implied by automated tests. Calibration remains an authored
design choice; do not describe coefficients as learned or scientifically measured.
