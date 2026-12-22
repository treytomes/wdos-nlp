# Phase12: short activities and learner-chosen routes

The **version2** `wdos-lisp` and `patterns` profiles add small contrastive
activities and three finite learning plans. These are independently authored
content improvements informed by the [Hayward review](HAYWARD-READING.md), not
ports of his scripts or a new supervisor.

Their route/card replies now use [console Markdown](MARKDOWN.md): paragraph
breaks, lists, emphasized labels and syntax-colored Lisp code blocks. Both
conversation roles use the renderer; original message text remains unchanged.

The initial `topics`/help menu now emits [radio choices](CHOICES.md). Its control
data is explicit, not inferred from Markdown. Cancel restores free typing;
route plans and other numbered lists remain ordinary text.

The teacher menu also opens automatically on startup, `/new` and profile
selection, with **zero messages/zero sentiment turns**. This uses declarative
`initial-choice` metadata—not a simulated `topics` message. Cancel does not
immediately reopen it; type `topics` when you want another offer.

Select `/profile wdos-lisp` or `/profile patterns` in a fresh current app.
BASELINE is now the application default; neither teacher evaluates or grades chat input.
The existing composer, colors, Ctrl+E/Ctrl+D, session isolation and wdos
interrupt/continue behavior are unchanged.

## Exact requests

```text
route free
route guided
route hints
activity quote
hint quote
answer quote
```

The last three are `wdos-lisp` examples; Pattern Lab offers `activity captures`,
`hint captures`, `answer captures` instead. Commands are ordinary sent chat
messages, **not slash commands**. They use the same bounded matching/scoring
path as other replies; Ctrl+E shows the actual selected rule.

`route MODE` shows a plan. It does not store a current route, mark visits,
advance on “next,” infer mastery or prevent choosing another activity.
`activity UNIT` is an exact request (without extra words) and returns a short
card: **FACT → DEMO → PREDICT → help/key → repeat/switch/stop**.
Existing topic/demo/practice/hint/key requests and named `return UNIT` remain.
Repeated activity cards do not rotate into new lesson steps.

## Three routes, shared content

| Profile | Guided order | Hint-led choices |
| --- | --- | --- |
| `wdos-lisp` | expressions → values → quote → lists → names → functions | Data/calls, false/empty-list, tail/element, local/outer, argument values |
| `patterns` | captures → selection → reflection → rotation | Literal/capture, keyword/accepted pattern, substitution/understanding, repetition/learning |

**Free:** choose any activity, compare its prediction and key, then repeat,
switch or stop. **Guided:** choose each listed activity explicitly. **Hints:**
choose a specific confusion yourself, consult its hint and attempt the card.
All routes end with a choice to revisit, change route or `done`; none announce
mastery. Files, REPL and debugger lessons remain optional wdos follow-ups.

No new route/visit/image state was needed. A tutorial bookmark is **deferred**:
we have no automatic activity position to save. The named teacher model already
preserves history/draft; the working VM debugger preserves paused computation.
We should only add a separate visible lesson bookmark if actual learner use
demonstrates a need, after specifying reset/version/image/isolation behavior.

## wdos Lisp activities and independent keys

Try the predictions at the **real REPL**, not in chat. Use the retained-model
round trip in [WDOS-LISP.md](WDOS-LISP.md); standalone packaged chat has no REPL.

| Request | Prediction | Fixed key |
| --- | --- | --- |
| `activity expressions` | `(+ 2 (* 3 4))` | `14`; inner multiplication supplies `12` to addition |
| `activity values` | `(if #f 'yes 'no)` versus `(if '() 'yes 'no)` | `no` versus `yes`; only `#f` is false |
| `activity quote` | `'(+ 2 3)` versus `(+ 2 3)` | List `(+ 2 3)` versus number `5` |
| `activity lists` | `(cdr '(1 2 3))` versus `(car (cdr '(1 2 3)))` | Tail `(2 3)` versus element `2` |
| `activity names` | `(let ((x 7)) (list (let ((x 3)) (+ x 2)) x))` | `(5 7)`; local shadowing does not assign the outer variable |
| `activity functions` | `((lambda (x) (list x (* 2 x))) (+ 2 3))` | `(5 10)`; parameter `x` receives an evaluated number |

The existing `hint UNIT` / `answer UNIT` include these distinctions and keys
without removing the older examples. Predict both value and type; explain why
they differ, then compare manually. A correct output is not itself evidence
of understanding; this teacher does not recognize an arbitrary explanation.

## Pattern Lab activities

| Request | Prediction | Independent key |
| --- | --- | --- |
| `activity captures` | Captures of `(* "i" "want" *)` on `today i want my book` | `("today")`, `("my" "book")`; literals have no capture number |
| `activity selection` | Compare `echo selection` and `captures reflection` | `echo-full` wins by successful priority; `unit-captures` wins a declaration-order tie |
| `activity reflection` | `mirror my book`, `mirror you` | `your book`, `me`; substitution is not person/intent inference |
| `activity rotation` | Three `echo my book` replies in a fresh session | Used indices `0,1,0`; reset starts at `0`, not at an inferred skill level |

Actual `echo`/`mirror` demonstrations and trace machinery are unchanged.

## Worked paths and refusal

```text
YOU> route hints
TEACHER> ROUTE (hints): choose your confusion: quote = data versus calls; ...
YOU> activity lists
TEACHER> ACTIVITY (lists): FACT: a tail is not its first element. ...
YOU> hint lists
TEACHER> HINT (lists): cdr returns the whole tail, not just the second element. ...
YOU> answer lists
TEACHER> ANSWER KEY (lists): ... cdr gives (2 3), while car of that tail gives 2 ...
YOU> next
TEACHER> LIMIT: ... no hidden lesson position ...
```

These abbreviated replies illustrate fixed content, not arbitrary code
evaluation. Unknown/malformed route requests fall back. General topic matching
still has disclosed limitations: a negated keyword can select a topic; multiple
topics follow priority/declaration order rather than comprehended intent.

## Small formative review — human and explicit

Use a willing learner and agree on what will be recorded **before** the session.
No automatic transcript capture, personal information, background learning,
VADER-based skill classification or autosave. A small author-held review sheet:

```text
Profile/version:
Activity and route:
Learner agreed to this record: yes/no
Issue: navigation / explanation / misleading key / none
Minimal wording or description learner agreed to share:
Was the hint useful? learner's own report / not reported
Proposed human-authored change:
Independent regression witness:
Preview/validation performed:
Installation explicitly approved:
```

Try an alternate order, a confusing contrast, repeated practice, an unknown
request and a route change. Ask what was confusing; do not grade the learner.
Record navigation misses separately from explanation problems. Delete/refuse
unapproved personal wording and let the learner decline any exercise.

Use existing copied authoring/preview/validation before any installation. Do
not widen quotas or invent a guessed answer oracle. A coverage update requires
an independently specified witness, explicit install and separate session reset.

The `wdos-lisp` v2 corpus uses **all64 permitted rules** (55 existing rules,
six cards and three routes); adding another rule refuses under the unchanged validator. Further
coverage needs consolidation/replacement within that bound, not raised limits.
Pattern Lab has32 rules. Content edits use version replacement semantics:
old live sessions must explicitly reset after installation; saved old images
can carry old code and do not certify the new profile.

## Validation

[tests/followups.lisp](../../tests/eliza/followups.lisp) independently tests both profiles'
route/activity selection, labels, finite endpoints, repeat/reverse order,
malformed requests, reset/switch/isolation, shared authoring preview and unchanged
observational VADER. Actual VM arithmetic/quote/scope checks establish fixed keys,
not learner correctness. Existing CLI/compiled-console/closed-image fixtures
exercise the current profiles and retained-model debugger/REPL round trips.

See [STATUS.md](STATUS.md) for executed counts and remaining scope.
The small consented content review below completes the Phase12 review task.
Headless host input is not new physical OS/hardware certification.

### Recorded content review — 2026-12-18

- **Consent/scope:** the user explicitly chose to review here and agreed to
  minimal content feedback recording, without personal information or automatic
  transcript capture.
- **Content:** `wdos-lisp` v2 guided navigation (explicit selection,
  repeat/switch/stop and no automatic `next`), Quote and Lists activity excerpts,
  their hints and fixed keys.
- **Approved feedback:** “The content is fine for the time being.”
- **Navigation issues:** none reported. **Explanation/key issues:** none reported.
  Hint usefulness was not separately reported; no understanding was assessed.
- **Human-authored changes:** none requested, so no content replacement,
  installation or session reset was performed. No new regression witness needed.
- **Limits:** a small in-chat content review, not an in-app route exercise,
  Pattern Lab walkthrough, novice learner trial, mastery claim or physical
  browser/Tauri acceptance. Future feedback may justify further revisions.
