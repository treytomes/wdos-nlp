# BASELINE/PARRY coherence tasks

Authorized work extends both characters without a new interpreter,input reader
or inferred user psychology. ORIGINAL/DOCTOR and the exact verse stay protected.

- [x] Add bounded shared goal,pending-action,repair,outcome and topic-context state.
  Worked closes a pending proposal; failed help changes approach; correction
  remains unresolved until explicit clarification/new goal. Track actual answered
  versus declined questions.
- [x] Expand authored calm,concerned,direct,guarded and recovering replies.
  Preserve explicit preferences and factual/identity precedence.
- [x] Add `/emotion status`, `/emotion why`, `/emotion reset` and bounded context
  declarations in existing Chat/stream command scopes. Inspection never drifts.
  Natural tone questions explain retained evidence without invented feelings.
- [x] Add entry/exit hysteresis and test neutral/reassurance/accusation trajectories.
- [x] Use bounded current/reported-topic context to distinguish quotation,third
  person,personal disclosure,object criticism and continued disagreement. Keep
  syntactic limits visible; VADER remains weak wording evidence.
- [x] Show a clearly labeled Bot emotion mode/levels immediately below cumulative
  VADER statistics,using copied queries only. Preserve geometry,input,resize,
  partial-repaint and tiny-window behavior for both profiles.
- [x] Test both VMs,normal/failed/quoted workflows,exactly-once staging,reset,
  independent sessions,Chat/CLI commands,display and fresh images.

## Implemented contract

BASELINE/5 and PARRY/3 use shared emotion model2. Old model1 states require a
fresh session; there is no silent image migration. `integrations/dialogue.lisp`
owns ten bounded data slots: reported goal (256 scalars),pending action,repair,
approach,failed approaches (0..3),reported subject context (128 scalars),outcome,
explicit preferences,last rule and latest question (256 scalars). Each session
owns its data; staging and failure atomicity remain core-owned.

`next` proposes a small reversible part of an explicit goal,unless suggestions
are off,a repair is unresolved or the mode calls for low-pressure clarification.
`that worked` closes an actual pending suggestion and its goal; it does not
pretend a question was a successful suggestion. `that did not help` moves through
example → clarify → exhausted,with an explicit stop/topic-change option. A repair
persists through unrelated replies and repetition of the same goal; `I mean ...`,
a genuinely new goal,`cancel` or `new topic` resolves/closes it. These are authored
dialogue choices,not instructions executed on the user's behalf.

Factual answers stay protected. An explicit personal-address question is declined
instead of invented. Declined,answered,question and suggestion are distinct pending
states; `eliza-dialogue-settings` returns copied workflow data.

Modes enter at the original emotion thresholds. Guarded exits at<=32 BASELINE/
<=42 PARRY; direct exits at<=32 irritation; concerned exits at<=27 BASELINE/<=32
PARRY. `recovering` keeps a distinct repertoire until near rest (BASELINE15/10/15,
PARRY20/15/40). Higher-priority guarded/direct modes can still enter during
recovery. This is original hysteresis,not a historical or measured emotional model.

Context uses the same staged normalized clause as the existing selector. `my
computer`, `the computer`, `your code` and `this program` are object contexts;
first-person wording is a reported personal context. A following `it`/`that`
uses only that bounded explicit context; an unrelated subject,quotation or third
person clears it. `I read ...`/`I heard ...`/`I said ...`/`I was quoting ...`,double quotes,
multiple clauses and declared limitations suppress contributions. PARRY does not
treat such reported criticism as a direct accusation. This does **not** resolve
general pronouns,sarcasm,indirect speech or establish facts about the user.

No new Expert engine or database is installed. Existing structured-topic
ownership/recall is unchanged; the shared workflow keeps only the context it
actually saw in staged text.

## Controls and display

Both Chat and the ordinary stdin/stream loop accept:

```text
/emotion status
/emotion why
/emotion reset
/emotion context quotation
/emotion context reviewed
```

The context command also accepts third-person,sarcasm,unsupported/unknown language
and domain. Commands never become messages or score/drift; reset clears levels,
mode and transition evidence,not traits/preferences/workflow or cumulative VADER.
Chat Clear removes workflow/drift while preserving explicit preferences; profile
switch/session reset attaches independent fresh character state.

`why are you being cautious?` is a conversational turn. Both profiles answer in
natural language using the retained accepted cue,not state fields or VADER labels.
Challenge,trust,repair,reassurance and fear-wording have separate explanations;
wording-only or absent evidence gets a context-seeking reply without inventing a
disagreement or inferring the user's feelings. `/emotion why` retains the technical
latest-return/contributing-input/source-turn explanation; Ctrl+E retains trace data.

Full Chat statistics place three 28-cell rows immediately below VADER's cumulative
mean/count: **Bot emotion**,latched mode,and C/I/G with `/100`. The header
grows to nine rows; history/composer/mouse layout all use that same geometry.
At compact sizes the full panel stays hidden. The standalone panel uses an owned
eight-row header and requires at least30×9 cells; release restores the original
covered cells. Queries/painting never score,match or advance character state.

## Evidence

`tests/coherence.lisp` passes **141 checks in each actual evaluator** alongside
the previous101 emotion and all focused BASELINE/PARRY/response/topic/core suites.
Fresh compiled images preserve unresolved repair and latched mode. Exact70-file
application allowlist CLI tests exercise both profiles and multiple commands
followed by ordinary conversation (not premature loop exit).

The compiled-console fixture passes both-profile panel row ordering,read-only
commands,reset independently of VADER,resize/compact hiding,actual workflow
replies,profile switching and standalone reserved-header cleanup. Existing
Ctrl+E/D,recovery,Continue/Abort and image checks remain included. The broader
unified regression completed with exit0,including the final both-evaluator
coherence suites,fresh images and exact application allowlist.

Try the same transcript in each profile:

```text
I want to sort books
next
that did not help
next
I mean to sort novels
next
that worked
/emotion status
you are lying
why are you being cautious?
no pressure
/emotion why
```

Completed evidence is also recorded in [STATUS.md](STATUS.md).
Human coherence/usefulness and physical input/display acceptance remain separate.

## BASELINE/6: observed fallback-cycle correction

The user reported the concrete `no pressure` → `Let's talk about burgers` →
`The bread. I love bread` failure. BASELINE was misclassifying reassurance through
its broad `no` rule and rotating generic fallback questions despite the user's
answer. This is conversational-usefulness evidence,not a reason to change the
emotion coefficients or rewrite ORIGINAL.

The authorized correction adds BASELINE-only `baseline-conversation.lisp` with
topic/part (128 scalars each),pending topic-part/topic-reason/example question,
generic clarification budget0..2 and actual latest decision. It lives in the
existing staged personality3 state; the shared emotion model and PARRY/3 are
unchanged. Exact reassurance rules precede `no`. Explicit topic directives and
literal part/preference answers use authored templates; short unquoted answers
can answer a pending question without another generic topic-selection prompt.

Generic fallback asks for one concrete example,then acknowledges its limitation
and stops questioning. Supported rules/explicit new context can reset the budget.
The core accepts an optional string from the existing fallback bypass and sends
it through ordinary inert reply rendering; other selectors retain their default
fallback rotation. Selected rules,Expert recall and FIFO still have precedence.
No catch-all rule steals structured-topic ownership.

52 new checks pass per actual evaluator,including the exact transcript,plain
answers,quotation/preferences,independent state,failed publication,reset,actual
trace and scoring,protected verse and retained Expert records. Compiled Chat and
exact71-file allowlist CLI reproduce the corrected transcript. Fresh compiled
images preserve the pending topic question and continue with the bread answer.
The full unified regression completed with exit0,including both-evaluator
conversation checks,fresh images and the exact71-file application allowlist.
### Scoped user re-review — 2026-12-21

The user ran the four-message reassurance/burgers/bread/crunch walkthrough in
their console and reported “That certainly feels better.” The supplied screenshot
shows BASELINE v6,burgers → bread → crunch follow-through,the final acknowledgment
without another topic-selection question,and cumulative Turns4. This establishes
practical improvement for that transcript,not general conversational usefulness.
The reassurance reply is outside the visible screenshot; the user's overall
walkthrough feedback is recorded without claiming independent visual verification
of it.

The user then ran `cancel`/`florb`/`glim`/`snarp` and reported “I think that worked
well enough.” The second screenshot shows the `glim` limitation/closure and the
`snarp` refusal to keep asking for clarification,with cumulative Turns8. This
records scoped acceptance of generic fallback stopping; the first clarification
is outside that screenshot.

The user next ran the six-message books/next/failed-help/next/novels-correction/
next repair walkthrough and reported “The conversation felt right.” The screenshot
shows the original reversible step,the acknowledgment that it will not repeat
that approach,withholding another proposal until clarification,the accepted novels
correction,and a different concrete-example approach. Cumulative Turns14 matches
the six additional messages. This records scoped practical acceptance of that
repair sequence,not general task-solving ability. PARRY re-review remains open.

### Character voice and UI wording — 2026-12-21

During PARRY review,the user reported that “That helps the fictional conversation
settle” broke the character voice. Ordinary reassurance now says “Thanks. We can
take this one question at a time.” Ordinary BASELINE/PARRY fallback,preference,
context and farewell wording also avoids exposing authored templates or fictional
machinery. Identity,personal-history refusals and explicit emotion/mechanism
questions retain transparent disclosures. The protected verse is unchanged.

At the user's request,the panel and `/emotion status` label is **Bot emotion**,
and Chat no longer shows the “Rule-based - not a therapist” header tagline or
repeats it in the idle composer notice. These are wording changes only: the
emotion model remains fictional,bounded and separate from VADER evidence;
scoring,state transitions,input ownership and layout geometry are unchanged.

Focused validation passes in both evaluators,including natural PARRY reassurance/
preference/farewell and BASELINE limitation wording. Fresh compiled images,
exact71-file allowlist CLI and synthetic compiled Chat pass; Chat checks the
unqualified label,absent tagline and compact/standalone panel behavior. This is
automated evidence,not a human re-review of the revised PARRY wording.

### Natural caution explanations — 2026-12-21

The subsequent user screenshot showed that ordinary “why are you being cautious?”
still received the technical `Fictional mode`/transition/scope/threshold dump. The
user requested replacing it. A shared conversation-only explanation now handles
that rule in both BASELINE and PARRY; the technical inspector remains unchanged.
For the retained challenge,the reply is “You challenged me,so I would rather clear
up the disagreement before moving on. Which statement did you mean?” This does not
claim the exact insult was “lying”: the accepted challenge cue also covers other
explicit challenges. No source-message storage or state/score coefficient changes
are needed. Reset discards the retained cause; quoted accusations do not establish
one. Human re-review of this replacement remains open.

Validation passes229 coherence checks per actual evaluator,including all retained
cue paths,wording-only/quoted/fresh/reset cases,one scoring pass and unchanged
technical inspection. The compiled Chat fixture checks the natural challenge
explanation before explicitly opening `/emotion why`; fresh images and exact
application packaging also pass. No publication is included in this change.

The user then ran the four-turn PARRY challenge/why/reassurance/why walkthrough
and reported “That feels a lot better.” The screenshot shows the natural
disagreement explanation,conversational reassurance,and the second explanation
using reassurance rather than repeating the accusation; Turns4 matches the four
scored inputs. This closes the selected practical voice/recovery check,not broader
PARRY usefulness or historical fidelity. Rule-specific repetition,preferences and
independent directness review remain open.

The user accepted the five-turn BASELINE cannot-organize-books/shelves/repeated-
cannot/failed-help/shelves walkthrough: “That works,” noting one misspelling of
books. The screenshot shows the initial obstacle question repeated for `boks`,
an acknowledgment of failed help,and bounded limitations for the shelves input;
Turns5 matches the five inputs. This is scoped acceptance despite the repeated
question,not evidence of spelling correction or general rule-specific follow-through.
Preferences and independent directness review remain open.

The user next reported that the preferences walkthrough otherwise worked well,
but “personality-selected replies brief” broke the natural voice. The concise
acknowledgment now reads “Understood. I will keep my replies brief.” Both-evaluator
focused suites,images and packaging pass,including an exact acknowledgment check.
The screenshot shows six inputs:concise,books goal,next,no suggestions,no humor,
joke request. It supports brief replies and humor refusal,but does not show the
picnic/new-goal/next portion of the proposed card; cross-topic suggestion suppression
is not visually qualified by this screenshot. Independent directness review remains
open; the revised acknowledgment still needs user observation.

### Selected personality review complete — 2026-12-21

The user supplied the final three controlled replies for the books obstacle:

- A,directness0/verbosity50: “For organize your books,it may help to distinguish a
  missing resource from an unclear step. Which fits your description?”
- B,directness100/verbosity50: “You say you cannot organize your books. What is the
  main obstacle?”
- C,directness100/verbosity100: the same reply as A.

Curiosity and initiative were held at0. The user accepted them: “The replies are
good enough.” This supports retaining the present selection policy without
reweighting: directness selected the shorter obstacle question,and higher verbosity
restored the explanatory alternative. These are competing authored-template
preferences,not independent continuous prose controls; A=C is recorded,not hidden.

All four selected practical checks are now complete:PARRY voice/recovery,
rule-specific repetition,preferences with the requested concise-wording correction,
and controlled directness/verbosity. The earlier reassurance/topic/fallback/repair
acceptances remain valid. No further mandatory walkthrough is required for this
selected phase. Broader humor/recognizability,unseen cross-topic suppression,the
revised concise acknowledgment's physical observation,coefficient calibration and
Phase26 qualification remain separate scopes,not reasons to reopen accepted cards.
The review-completion release includes the tested natural-why and concise-wording
changes together with these acceptance records.

### Expanded BASELINE voice/humor review — 2026-12-21

The user ran hello/joke/books/endings/surprises/joke and reported “I like it. And
the humor style was fun without being too much.” The screenshot shows two different
gentle jokes,books→endings→surprises follow-through,and Turns6. This closes the
selected expanded BASELINE character/gentle-humor review,not every topic or joke.
The remaining selected review is both-profile emotion development/recovery.

The user then accepted the BASELINE three-challenge/three-reassurance/greeting
trajectory: “That all worked as it should.” The screenshot shows the seven normal
inputs/replies,calm final mode,C/I/G3/3/3 and Turns7. The final greeting resumes
ordinary conversation. Intermediate `/emotion status` results are not visible;
the user's overall walkthrough acceptance is retained without claiming independent
visual verification of every intermediate level. PARRY trajectory review remains.

The user then completed the PARRY three-challenge/five-reassurance/greeting
comparison and reported “Yes. That all worked as expected.” This is user-reported
acceptance of the selected buildup/recovery and conversational restart; no PARRY
status screenshot or independently measured intermediate levels were supplied.
Both remaining selected reviews—expanded BASELINE voice/humor and both-profile
emotion trajectories—are complete. Retain current emotion coefficients/thresholds;
no adjustment was requested. Optional broader studies/presets and Phase26 recovery/
rendering qualification remain separate decisions,not additional personality cards.
