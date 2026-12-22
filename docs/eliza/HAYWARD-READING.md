# Hayward 1967: full-thesis reading and Phase12 implications

Source: Paul Raymond Hayward, *Flexible discussion under student control in the
ELIZA computer program*, MIT B.S. thesis, 1967. The
[source/provenance note](HAYWARD-1967.md) identifies our verified local PDF.
Page numbers below are **printed thesis pages**, also the PDF page numbers.

## Reading scope

Read the extracted text throughout the 80-page thesis: main discussion,
programming explanations, conclusion/footnotes, both example conversations and
the complete appendix script listing. The listing was inspected as historical
design evidence, **not transcribed, executed or ported**. OCR is especially
unreliable for code labels, formulas and diagrams. Key claims were additionally
checked against scanned pages **19,29,32,61**. This is not a line-by-line verified
edition of the code or a verification of the physics.

The main text and appendix describe a more developed ELIZA system with context
tables and OPL programming (pp.7–8), not simply the recovered1965 DOCTOR script.
Those capabilities must not be assumed to exist in our data-only profile API.
No protected lesson, transcript or program text is reproduced here.

## What the thesis actually contributes

| Pages | Finding | Consequence for our Phase12 |
| --- | --- | --- |
| 9–12 | A unit is a small, self-contained discussion, typically three or four interchanges. Local structure can be constrained while the overall route remains flexible. | Shrink each broad teacher topic into a few focused, named activities. A topic menu alone is not the whole lesson. |
| 10–18 | Units can follow each other or serve as sub-units; a controller handles entering and returning while a separate director chooses the route. | Keep lesson content separate from optional navigation state. Do not turn reply rotation into a curriculum or add hidden globals. |
| 12,16–17 | Previously visited units trigger a choice about repeating them; returning from a sub-unit is a different operation. | If visit tracking is added, offer repeat/skip explicitly. “Visited” must never mean “understood.” Preserve today's unrestricted repeated practice. |
| 19–25 | Learner choice, guided order and misconception-oriented hints reuse discussion units. The guided and hint routes end and offer another approach. | Offer three finite ways through the same content, with a visible endpoint and the freedom to switch. No auto-selected remedial track. |
| 26–29 | A high-priority tutorial request diverts discussion to a centralized handler, which can return to a saved script/label. | If adding lesson detours, use explicit commands and visible, per-model bookmarks. This is distinct from wdos VM interruption. |
| 29 | The implemented explicit interruption mechanism stores only one point; recursion is proposed as an extension. The earlier sub-unit mechanism does use a stack. | Do not attribute unlimited nested tutorial interruption to the thesis. For us, one bounded bookmark is a reasonable first design, if needed at all. |
| 30–31,45 | Questions can distinguish explanations, not merely answers; the second example challenges an initially correct response with an alternative analysis. | Add contrastive predictions and “why?” exercises with independent keys. Correct output alone is not evidence of understanding. |
| 32 | Parts were tried with ten paid/volunteer students; difficulties informed revisions. The discussion units remained incompletely developed. | Use small formative walkthroughs and revise authored coverage. This is not proof of reliable assessment or general tutoring success. |
| 35–47 | Example dialogues expose actual unit transitions, returns and approach changes, alongside diagrams/derivations. | Give our worked conversations an explicit topic/activity route and distinguish lesson text from actual REPL output. |
| 60–61 | A unit offers alternative explanation forms; one advertised discussion branch is still unimplemented. | Publish an honest coverage inventory. Never advertise a diagram, explanation route or follow-up that our teacher cannot deliver. |
| 63–67 | One supervisory script concentrates route selection, activation, repeat checks, interruptions and repair responses. | If navigation is later implemented, centralize it in a small optional adapter rather than duplicating control in every unit or changing the default engine. |

Hayward uses flags described as indicating understanding (pp.22–23,30–31).
We should **not** adopt that interpretation: keyword matches, learner assent and
completion of a fixed exercise cannot certify mastery. Our flags, if any, should
record explicit choices and visits only. VADER must remain unrelated.

## Highest-value additions without a new controller

### 1. Break topics into short activities

Keep the nine `wdos-lisp` topics, but give their lesson plans smaller targets:

| Topic | First activity | Contrasting activity |
| --- | --- | --- |
| Expressions | Predict one prefix call | Trace inner versus outer calls |
| Values | Distinguish string/symbol/boolean | Compare `#f` with the empty list |
| Quote | Read a quoted name as data | Compare a quoted list and a call |
| Lists | Find the first element | Distinguish the tail from its first element |
| Names | Bind a value | Contrast local shadowing with outer state |
| Functions | Bind a parameter | Evaluate an argument before the call |
| Files | Choose cached import | Contrast rerun with explicit main entry |
| REPL | Leave and reopen a retained model | Distinguish new model from reopened model |
| Interrupts | Continue paused work | Abort/unwind before reattaching |

Suggested micro-unit format: one fact, one worked contrast, one prediction,
then an optional hint/key and explicit choice of next topic. It need not lock
out alternatives or infer a hidden activity position.

### 2. Offer routes as plans first

These are **proposed learning plans**, not new chat commands:

- **Choose freely:** the current topic menu and explicit `return UNIT`.
- **Walk me through basics:** expressions → values → quote → lists → names →
  functions; files and REPL/debugger practice are optional follow-ups.
- **Help with a specific confusion:** choose a contrast from the table below.

Each plan uses the same independently authored material. A route finishes with
choices to revisit, change approach or stop—not with a mastery announcement.
A documented route is useful before implementing automatic sequencing.

### 3. Make hints misconception-specific

These are original exercises/keys for a future content revision, not quotations:

| Learner-chosen confusion | Predict at the real REPL | Independent key and reason |
| --- | --- | --- |
| “Code-shaped lists always execute” | Compare `'(+ 2 3)` and `(+ 2 3)` | List data `(+ 2 3)` versus numeric value `5`; quote suppresses evaluation. |
| “The empty list is false” | Compare `(if #f 'yes 'no)` and `(if '() 'yes 'no)` | `no` versus `yes`; only `#f` is false in wdos. |
| “cdr returns the second element” | Compare `(cdr '(1 2 3))` and `(car (cdr '(1 2 3)))` | `(2 3)` versus `2`; tail and element are different values. |
| “A let binding replaces the outer value” | Within `(let ((x 7)) (list (let ((x 3)) (+ x 2)) x))` | `(5 7)`; the inner `x` is local. |
| “A procedure receives unevaluated arithmetic” | `((lambda (x) (list x (* 2 x))) (+ 2 3))` | `(5 10)`; the argument call supplies its value. |

Ask the learner to explain the difference, then compare with the key manually.
Do not classify arbitrary natural-language answers as correct/incorrect.
Use an explicit selected confusion to choose a hint, not sentiment, guessed
confidence or a vague keyword-based diagnosis.

The eight quoted/evaluated/truth/tail/element/scope/argument results above were
independently verified in a finite compiled wdos CLI script. This validates
these example keys, not a learner's understanding or the historical program.

### 4. Improve coverage through formative use

For a small volunteer walkthrough, record only user-approved, minimal evidence:
selected activity, wording that failed to find it, whether the hint was useful,
and the author's proposed revision. Distinguish navigation failures from lesson
content failures. No automatic transcript retention, background learning,
autosave or automatic installation of revised rules.

Review proposed changes through the existing authoring preview/validation flow.
Add independently specified regression witnesses for ambiguity, off-topic input,
repeat practice and reset/profile isolation. Do not make the old responder the
oracle or interpret a successful keyword selection as a learning outcome.

## Optional navigation: a design decision, not an implemented feature

Only consider this after the smaller activities and coverage review:

1. Keep a copied, explicit per-model route/visited/activity descriptor, separate
   from ELIZA response counters and sentiment. No shared default state.
2. Give the learner explicit commands for route selection, advancement, detour
   and return. Show what is being left and where return would go.
3. Start with at most one visible bookmark; refuse overwriting it silently.
   Specify repeat versus return and behavior at the route endpoint.
4. Define reset, profile/version replacement, save/restore and close/reopen
   behavior before implementation. No live input or VM continuation in the data.
5. Test detour → return at the same named activity, unknown input, exhausted
   route, repeat refusal, reset, session isolation and closed-model images.

Our existing `pause` response and `return UNIT` select authored wording. They
do **not** implement a saved tutorial activity or supervisory return stack.
The retained teacher model and wdos debugger already preserve their respective
state; no debugger rewrite is proposed or required.

## Recommended Phase12 order

**Implemented first tranche:** the [version2 teachers](TEACHER-ACTIVITIES.md)
now expose small cards, targeted contrasts/hints and finite route plans using
the existing bounded engine. Human formative review is prepared but unperformed;
explicit tutorial bookmarks remain deferred. No debugger changes were made.

**Next:** smaller activities → misconception-specific contrasts → free/guided/
hint route documentation → small formative review → revise coverage.

**Later, only if needed:** decide whether explicit tutorial bookmarks justify a
small optional adapter. Historical fidelity and generalized tutoring are not
prerequisites. Leave working wdos interrupt/continue alone.
