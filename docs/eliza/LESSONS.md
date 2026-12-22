# Pattern Lab: a small student-chosen lesson

Phase31 adds a separate [finite regex exercise](PROFILE-CATEGORIES.md#a-separate-pattern-lab-regex-exercise)
for character classes,absent optional captures and greedy/lazy repetition.
Run it explicitly; the registered four-unit profile and input loop stay unchanged.

`patterns` is an **independently authored educational profile** for the existing
ELIZA engine. Its four units explain this project's pattern matching, not
historical MAD-SLIP, general Lisp evaluation or therapeutic conversation.
BASELINE is now the application default; ORIGINAL,Workshop and DOCTOR remain preserved.

## Learning goals and finite plan

Version2 adds `activity captures/selection/reflection/rotation` and
`route free/guided/hints`, while retaining the original practice/hint/key and
echo/mirror requests. See [short activities](TEACHER-ACTIVITIES.md) for exact
requests, finite plans and a consented human coverage-review card.
Route requests show choices; they do not record progress or auto-advance.

After working through the fixed examples, a learner should be able to:

1. Distinguish literal words from wildcard/group captures and number captures.
2. Predict required-empty rejection, ordered decompositions, priority and ties.
3. Predict the small reflection examples without treating them as understanding.
4. Predict reply indices0,1,0 and distinguish rotation from learning or mastery.

Choose any unit first: **captures, selection, reflection, rotation**. There are
no prerequisite checks or hidden grades. A finite suggested plan is:

| Unit | Suggested steps | Independent worked result |
| --- | --- | --- |
| Captures | `captures`, `practice captures`, `echo my book`, `answer captures` | Leading/trailing captures for the fixed `i want` example |
| Selection | `selection`, `echo`, `echo selection`, `answer selection` | Empty-capture hint versus the successful higher-priority echo |
| Reflection | `reflection`, `mirror my book`, `mirror you`, `answer reflection` | `your book` and final-object `me` |
| Rotation | `rotation`, three `echo my book` requests, `answer rotation` | Two templates cycle0,1,0 in that session |

Use `hint UNIT` whenever needed, then `done` to finish. This plan has about20
requests, plus optional hints; it is a finite teaching activity, not an enforced
turn counter. The ordinary bounded chat may continue until explicit quit.
There is no automatic completion, assessment or curriculum advancement.

Alternative approaches reuse the same units: one learner can start with the
actual `mirror` demonstration and then ask about reflection; another can first
read the fact/practice/key. The learner chooses the next named unit.

## Mechanism inventory and decisions

The required mechanisms were reviewed **before adding profile data**:

| Teaching need | Existing supported mechanism / deliberate limit |
| --- | --- |
| Independent named units | Literal/group/wildcard rules; no new lesson engine |
| Facts, demonstrations, practice, hints and keys | Explicit `FACT`, `DEMO`, `PRACTICE`, `HINT`, `ANSWER KEY`, `LIMIT` text labels |
| Missing practice text | Required capture1 rejects `echo-full`/`mirror-full`; later decomposition supplies a hint |
| Selection example | Successful topic priority; declaration order breaks ties |
| Repeated demonstrations | Ordinary per-rule/session deterministic rotation |
| Reflection | Existing simultaneous maps and limited neighbor heuristics |
| Help or interruption | `topics`, `help`, `pause`, `menu` show explicit choices |
| Return to a named unit | Acyclic one-hop delegation, rematching original clauses |
| Retention and reset | Ordinary copied profile/session/chat state; explicit `/new` or profile switch |
| Saved lesson position, skill assessment or fact acquisition | **Not implemented or inferred** |

No adapter/context model is needed: the learner names the destination every
time. `pause` is a choices request, **not** a paused-state flag. `return captures`
opens that unit's next rotated response; it does not restore an interrupted
lesson step. Bare `return` or `next` asks for explicit choices through a limitation
fallback. Only ordinary session/chat state persists, including reply counters;
there is no curriculum state. This profile uses `none` memory
policy, so off-topic text cannot silently consume a saved lesson/topic.

The core, renderer, input loop, public stale-session checks and VADER policy have
not been changed. The standard chat's Ctrl+E and Ctrl+D remain separate ELIZA/
VADER explanations. VADER can observe original accepted input, but cannot grade
an exercise, choose a lesson, infer confidence or diagnose the learner.

## Start and inspect

With the consumer folder mounted:

```lisp
(run-file "nlp/eliza")
```

In the existing chat, type `/profile patterns`. The standard initializer quietly
registers the profile only on explicit app startup; `load`/`require` of the
initializer still does not run a lesson. `/profile patterns` explicitly resets
the session/history/statistics, never migrates old counters.

For a pure session:

```lisp
(require "nlp/eliza/core/eliza.lisp")
(require "nlp/eliza/profiles/patterns.lisp")
(require "nlp/eliza/diagnostics/trace.lisp")
(define lesson (make-eliza 'patterns))
(eliza-reply lesson "captures")
(eliza-reply/trace lesson "echo my book")
(eliza-profile-settings (eliza-profile 'patterns))
```

Requiring the profile registers validated/versioned data quietly: no input,
evaluation, network, file writes, PDF loading, VADER or UI import. The runtime
content is separately inspectable in [the profile](../../nlp/eliza/profiles/patterns.lisp).
The independent witness corpus is [lesson-corpus.lisp](../../tests/eliza/lesson-corpus.lisp);
tests do not obtain expected answers from the responder.

The finite [example](../../nlp/eliza/examples/learning.lisp) shows both learner orders and real
empty/nonempty/repeated echo traces:

```lisp
(run-file "nlp/eliza/examples/learning.lisp")
```

The known CLI dispatcher keeps dependencies within its scoped package:

```sh
node ../wdos/bin/wdos.mjs nlp/eliza/example.lisp learning
```

Lesson tests also exercise optional VADER; use the full host runner or an explicit
project-root wrapper so the sibling `nlp/vader` folder remains inside CLI home.

## Commands and honest coverage

Unit words include captures/capture/wildcards/wildcard, selection/priority/
ordering, reflection/reflect/pronouns, and rotation/repeat/repetition.
Supported mild paraphrases include `please explain wildcards` and
`tell me about priority`; these are declared word matches, not general language
understanding.

`practice UNIT`, `hint UNIT` and `answer UNIT` request authored material.
`answer captures` does not submit or check a student's answer. Free-form
`today and my book` receives a `LIMIT` fallback, not a correctness judgment.
If answer text happens to contain a unit word, it may select that unit's fact;
that still does not grade it. `I do not want rotation` selects the rotation unit:
negation of intent is **not** understood by these keyword rules.

Priority/order is explicitly visible:

- Choices/help priority1000 supersedes other cues.
- Named return priority400 delegates to the requested unit.
- Practice/hint/key priority300 supersedes unit keywords.
- Echo/mirror demonstrations priority200 supersede unit keywords.
- Unit facts priority100 tie in order: captures, selection, reflection, rotation.

Thus `captures reflection` selects captures by declaration order, while
`rotation selection` selects selection. This is disclosed ambiguity, not a
claimed inference of intent. Ask for one unit to disambiguate.

`echo` and `mirror` have two ordered decompositions in one shared topic, at equal
priority. The first requires a nonempty capture; the second provides a hint.
No new pattern syntax or grading algorithm was added.

Unsupported questions, arithmetic, alternate exercises, sarcasm and nuanced
intent receive canned facts or `LIMIT` responses. Conversation text is never
read/evaluated as Lisp, asserted as a fact or used to acquire new knowledge.

## Independent answer keys and actual traces

### Captures

For pattern `(* "i" "want" *)` and words `today i want my book`:

```lisp
(("today") ("my" "book"))
```

The literal `i`/`want` words do not capture. Template `("Why " 2 "?")` uses
capture2 and reflects `my` to `your`, producing `Why your book?`.
This key is an independently written fixed exercise, not a runtime grade.

The actual `echo my book` demonstration uses pattern `("echo" *)`, so its single
capture is `("my" "book")`; it renders:

```text
DEMO (echo): reflected capture 1 = [your book]. This is substitution, not grading.
```

### Selection

For `echo`, the first decomposition matches syntactically with an empty capture
but fails required capture1. `echo-empty` then supplies a `HINT`. For
`echo selection`, `echo-full` succeeds at priority200 and beats
`unit-selection` at100. The trace shows real required-empty/selected/not-selected
events. `captures reflection` shows the equal-priority declaration-order tie.

### Reflection

`mirror my book` renders `your book`. `mirror you` renders `me` under the existing
final-object heuristic. Original neighbors guide replacements, and replacements
do not cascade. These limited rules are not general grammatical understanding or
claims about a person.

### Rotation and named return

Three identical successful `echo my book` requests use indices0,1,0; next indices
are1,0,1. The first/third use `DEMO (echo)`, the second `DEMO (echo again)`.
Other rule counters are independent; reset starts over.

After `captures`, `pause`, `return captures`, the same unit's second fact template
is used. The trace keeps selected rule `return-captures`, records delegation
`(return-captures unit-captures 1 matched)`, and shows the target's actual rotation.
The navigation rule and delegated target remain distinct in the explanation.
This is one-hop data delegation, not supervisory lesson context.

## Authoring, images and reset

The Phase11 API can copy and preview this profile without altering live lessons:

```lisp
(require "nlp/eliza/authoring/model.lisp")
(define stage (make-eliza-author (eliza-profile 'patterns)))
(define rules (eliza-author-field stage 'rules))
(define echo-index
  (find (lambda (i) (eq? (vector-ref (vector-ref rules i) 0) 'echo-full))
        (iota (vector-length rules))))
(eliza-author-set-rule! stage echo-index 'replies '(("My authored demo: " 1 ".")))
(eliza-author-preview stage "echo my book")
```

Installing a replacement requires an explicitly increased version and
`eliza-author-install!`. Only patterns sessions become stale; `eliza-reset!` or
`eliza-chat-new!` is a separate action. ORIGINAL/Workshop/DOCTOR remain current.

Compatible compiled images can carry an explicitly retained ordinary lesson
session/chat, its rotation, draft, traces and VADER data. There is no separate
lesson authority, live UI handle or automatic save. Close scopes before saving
and explicitly `eliza-chat-resume!` after restore. Earlier ownership/continuation
fixes remain in place; this data-only profile introduces no new UI machinery.

## Historical study and permissions

Paul Raymond Hayward, *Flexible discussion under student control in the ELIZA
computer program: Coordination of small discussion units illustrated in a
tutorial discussion of the train paradox of special relativity*, MIT Physics
B.S. thesis,1967, supervised by Edwin F. Taylor.

The abstract on printed pages5–6 was checked against the locally requested page
images, not OCR alone. Its structural themes include independent discussion
units, learner-selected approaches reusing units, and interruption/return.
Those ideas informed this plan; **its lesson content, scripts, transcripts and
supervisory MAD-SLIP machinery were not copied or implemented**.
The target subject here is independently written ELIZA pattern matching,
not the thesis's special-relativity tutorial.

[HAYWARD-1967.md](HAYWARD-1967.md) records source, hashes and permission boundaries.
The verified PDF remains a local git-ignored study copy, not a runtime dependency,
training asset, notice, bundle or redistribution. No redistribution license is
claimed. No scanned program or protected tutorial dialogue was imported.

## Evidence and acceptance scope

The focused runner is `node tests/eliza/host/learning-checks.mjs`; the full ELIZA
runner includes the same lesson suite. Tests cover independent expected
captures/selection/reflection/rotation, alternate unit orders, hints/keys,
ambiguity/off-topic/repetition, explicit reset/switch, real delegation,
authoring preview/install, unchanged default/VADER behavior, quiet import,
compiled CLI, fresh-VM images and the actual compiled existing chat adapter.

The standard standalone allowlist adds **only**
`nlp/eliza/profiles/patterns.lisp`. That includes the inline lesson data needed
for explicit selection; no PDF, docs, fixtures or training assets are bundled.
No new renderer, input/dialog loop, keys or session/context adapter was added.
Existing accepted chat ownership remains the baseline; new content is headless
evidence, not newly certified physical display behavior.

Optional content walkthrough remains unperformed:

- [ ] Select `/profile patterns`; choose units in a different order.
- [ ] Compare `echo`, repeated `echo my book`, `mirror you` and their Ctrl+E traces.
- [ ] Pause/help and explicitly return to a named unit; verify no mastery/position claim.
- [ ] Review unchanged Ctrl+D wording metadata, draft/resize and explicit `/new`/quit.

No native app launch, personal image restore, networking, publishing or autosave
was performed by the implementation tools.
