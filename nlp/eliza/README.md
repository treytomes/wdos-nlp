# ELIZA-inspired chatbot

The [documentation index](../../docs/eliza/README.md) now lives at repository-root
`docs/eliza/`. Runtime code remains here; [remaining work](TODO.md) stays local.

An inspectable, offline, rule-based learning project in wdos Lisp—not an LLM,
therapist, historical DOCTOR reconstruction or source of medical advice.

## Start

With this project mounted at `/home`:

```lisp
(run-file "nlp/eliza")
```

Edit the settings in `init.lisp` to select `original`, `baseline`, `workshop`, `doctor`,
`patterns` or `wdos-lisp` and
toggle VADER, the panel, tracing, chat presentation and final summary. Libraries
load quietly; only explicit execution starts interaction.

[`baseline`](../../docs/eliza/BASELINE-PROFILE.md) is now the application default: curious,
candid,gently proactive and a little playful. Version6 extends [fictional emotion
drift](../../docs/eliza/EMOTION.md) to its expanded rules and verse-choice introspection,
and enables compatible VADER,reply selection,personality,topic
recall and inspection features. `original` preserves the shipped source; the
labeled DOCTOR adaptation and pure core's compatibility default remain unchanged.
Try `who are you?`, `I want to organize notes`, `tell me a joke`, `no suggestions`
or `no humor`. Detached `/traits` controls never score a turn.

[`parry`](../../docs/eliza/PARRY.md) is a separately selected,independently authored cautious
character inspired by source-backed architectural study—not a historical port.
The preserved source was reviewed,but its incomplete environment and unverified
reuse rights prevent importing it. Select `/profile parry` explicitly.
Both characters now retain drifting concern/irritation/guardedness with distinct
resting states and sensitivities. Ask `how do you feel?` to inspect their fictional
response mode; this is not a claim of subjective feelings or user-emotion inference.
Both now share [bounded follow-through,repair,context and mode hysteresis](../../docs/eliza/CHARACTER-COHERENCE.md).
Use `next`,`that worked`,`that did not help`,`I mean ...`,or `new topic`.
`/emotion status/why/reset` does not submit or score a turn. The clearly labeled
Bot emotion display sits immediately below cumulative VADER statistics.
BASELINE now recognizes `no pressure` as reassurance and `Let's talk about ...`
as an explicit topic. It retains the answer to its own follow-up and limits
generic fallback clarification to one attempt instead of cycling questions.

ORIGINAL retains [VADER-aware reply selection](../../docs/eliza/RESPONSE-POLICY.md)
when VADER is enabled: approved rule shapes choose finite drafted alternatives
without changing matching, reflective style or FIFO memory. `/response off`
restores legacy rotation; Ctrl+E explains the actual template choice and Ctrl+D
still explains score arithmetic. No new profile is required. The draft wording
has automated evidence and scoped user walkthrough/style acceptance; broader
qualification and individual review of every template are not claimed.

[Phase23's explicit Expert adapter](../../docs/eliza/EXPERT.md) provides independent
typed fact/query/evidence contexts in the same VM. It is not loaded by Chat or
startup and does not extract conversational facts; Phase27 remains separate.

[Phase27 structured topics](../../docs/eliza/TOPICS.md) supports ORIGINAL and BASELINE:
finite reported-topic extraction, Expert-supported eligibility and separate
relevance/cooldown policy. Standard BASELINE startup enables it. Run the explicit
`examples/topics-chat.lisp` workbench. Automated regression and the scoped human
usefulness walkthrough are accepted; broader conversational/native qualification
is not claimed.

VADER-enabled chat stores each analyzed user's **single-pass wording evidence**.
Ctrl+D expands/collapses, Ctrl+Shift+D selects older messages and Ctrl+Alt+D newer;
`/vader ID` selects explicitly. Ctrl+E remains ELIZA's separate reply explanation.
See [per-message analysis](../../docs/eliza/VADER-ANALYSIS.md) for copied queries, worked
arithmetic, bounds and the open physical acceptance card.

Optional [wording context](../../docs/eliza/CONTEXT.md) uses the ordinary Chat path for
Workshop/`wdos-lisp`. Standard startup enables it on applicable Chat hosts,or retain a
`context-chat.lisp` adapter and call `eliza-context-resume!`. `/context`,
`/intent`, `/preference` and `/wording` provide explicit controls; Tools offers
enable/decision items. Defaults stay observational. Context reuses the same
accepted-message evidence and can change only a brief notice, never the answer,
topic memory, rotation, psychological claims or logical facts.

Optional [human profile authoring](../../docs/eliza/AUTHORING.md) provides copied staging,
isolated real previews and explicit install/reset. Run
`(run-file "nlp/eliza/authoring")` for its separate `console-ui` workbench;
it never auto-loads into chat or changes Ctrl+E/Ctrl+D. No export/autosave is added.

The named [Pattern Lab lesson](../../docs/eliza/LESSONS.md) is the data-only `patterns`
profile: captures, selection, reflection and rotation in learner-chosen order,
with explicit practice/hints/keys and real `echo`/`mirror` demonstrations.
Use `/profile patterns` in the standard chat. It does not grade answers, infer
lesson position or change observational VADER/default ORIGINAL behavior.

The [wdos Lisp Teacher](../../docs/eliza/WDOS-LISP.md) adds beginner forms and a real
REPL/debugger round trip. Select `/profile wdos-lisp` for lessons; retain an
explicit model through `app/teacher.lisp` to Escape to the REPL and reopen the
same conversation. Code sent to chat is text, not evaluated or graded.

Both teacher profiles now offer [short activities and finite route plans](../../docs/eliza/TEACHER-ACTIVITIES.md):
try `route guided`, `activity quote` in `wdos-lisp`, or `activity captures`
in `patterns`. Version2 improves contrasts/hints without hidden lesson state.

The chat view supports [basic Markdown and wdos Lisp syntax-colored fences](../../docs/eliza/MARKDOWN.md)
for both conversation roles. Source history and responder/VADER input remain
unchanged; no code, HTML or links are executed.

Profiles can emit [radio choices on-demand](../../docs/eliza/CHOICES.md). Send `topics` in
either teacher for a selection menu, or `options` in Workshop for optional tools.
Select a radio, Tab to Choose, then Enter; Escape cancels without losing the draft.
CLI offers a numbered fallback. ORIGINAL/DOCTOR remain open-ended.
The user-approved toolkit radio is now default: arrows select without sending;
Choose remains separate. `(set! eliza-chat-standard-radio? #f)` before attachment
explicitly selects the retained legacy focus-only-arrow adapter.

The console now has EDIT-style **File / View / Tools / Help** menus on row0
and a bottom status bar. F10 or Alt+F/V/T/H opens menus. Tools → Profile Author
closes chat's scopes before opening copied authoring; Return to Chat closes
authoring before reattaching the same model. Editing never installs; confirmed
installation remains separate. A replaced live profile is visibly gated until
an explicit reset, preserving the draft/caret while clearing history/counters.
See [Phase26 chrome, data and acceptance boundaries](../../docs/eliza/PHASE26.md).

At the prompt, [leading `=` explicitly evaluates real Lisp](../../docs/eliza/EVALUATION.md):
`=(+ 2 3)` produces a pretty, syntax-colored result. This is full-power VM code,
not a sandbox; effects are user-owned. Ordinary messages/choices stay inert.
Reusable Markdown now lives in the standard `console-ui/markdown` module.

Import the implementation directly:

```lisp
(require "nlp/eliza/core/eliza.lisp")
(define session (make-eliza))
(eliza-reply session "I feel sad")
; => "Why do you feel sad?"
```

`eliza-run` is in `app/stream.lisp`; the console chat and panel are in
`app/chat.lisp` and `app/panel.lisp`. Optional VADER is in
`integrations/sentiment.lisp`, tracing in `diagnostics/trace.lisp`, and profile
declarations in `profiles/`. `app/chat-state.lisp` is the evaluator/dispatcher-free
state entry; `app/chat-actions.lisp` owns explicit commands/evaluation.
`app/chat-model.lisp` quietly composes both for existing import compatibility.

Optional [DOCTOR](../../docs/eliza/DOCTOR.md) is a documented adaptation of the recovered
1965 CC0 script, not an exact reconstruction or therapist. ORIGINAL stays the
default. [Policy experiments](../../docs/eliza/POLICY.md) explain ordered decompositions,
bounded delegation and immediate versus periodic recall.

`eliza-chat-resume!` explicitly reopens a retained chat model without resetting
or rescoring it. Compiled images preserve its data, not a live screen/input scope.
See [acceptance and image reattachment](../../docs/eliza/ACCEPTANCE.md) for the workflow and
the recorded Tauri walkthrough and limits on broader acceptance.
To retain copied authoring stages across calls/closed images, use
`make-eliza-workbench` / `eliza-workbench-run!` from `app/workbench.lisp`.
The explicit record owns the supplied chat and up to8 stages by selected
profile ID, never UI callbacks/menus/pressed state. Ordinary chat/teacher
facades still return unspecified; their stages last only that invocation.

## Where things live

| Location | Responsibility |
| --- | --- |
| `core/` | Session/reply engine, matching, default rule data, validation and profiles; no physical input/output |
| `app/` | Stream and console adapters, chat state/view-model, panel layout and input ownership |
| `integrations/` | Explicit VADER integration; the core never loads it |
| `diagnostics/` | Single-pass trace collection and pure trace formatting/highlighting |
| [`profiles/`](profiles/README.md) | Optional declarative scripts; profile format, ORIGINAL rules and extension/replacement explained |
| `examples/` | Finite guarded demonstrations |
| [`../../tests/eliza/`](../../tests/eliza/README.md) | Hand-authored Lisp suites,host runners and isolated browser fixtures |
| [`../../docs/eliza/`](../../docs/eliza/README.md) | API/reference, learning guide, provenance, baseline and acceptance cards |
| `init.lisp` | Application composition/configuration |

This is pragmatic separation, not a framework. Core policy stays together;
pure chat formatting stays with its view-model; pure diagnostic formatting stays
with trace data. See [architecture](../../docs/eliza/ARCHITECTURE.md) for dependency rules.

## Check

From the repository root:

```sh
node tests/eliza/run-eliza-tests.mjs
node tests/eliza/run-eliza-comparison.mjs
node tests/eliza/run-eliza-memory-tests.mjs
node tests/eliza/run-eliza-context-tests.mjs
node tests/eliza/run-eliza-response-tests.mjs
node tests/eliza/run-eliza-expert-tests.mjs
node tests/eliza/run-eliza-topics-tests.mjs
node dev/nlp/run-vader-tests.mjs
node tests/eliza/host/author-checks.mjs
node tests/eliza/host/category-checks.mjs
node tests/eliza/host/regex-preflight-checks.mjs
node tests/eliza/host/regex-adapter-checks.mjs
node tests/eliza/host/profile-category-checks.mjs
node tests/eliza/host/learning-checks.mjs
node ../wdos/bin/wdos.mjs nlp/eliza/example.lisp learning
node ../wdos/bin/wdos.mjs nlp/eliza/example.lisp historical-memory
node tests/eliza/run-eliza-baseline-tests.mjs
node tests/eliza/host/category-checks.mjs
node ../wdos/bin/wdos.mjs nlp/eliza/example.lisp
node ../wdos/bin/wdos.mjs nlp/eliza/example.lisp trace
```

The root test/example entries keep the CLI mount at the package root, so their
subdirectories can access runtime siblings. Direct CLI execution of a file in
`tests/` or `examples/` mounts only that subdirectory and cannot access its parent.
Optional VADER still needs a project-root wrapper or the host harness to keep
`nlp/vader/` inside the CLI home. Graphical demos need the compiled console.

Inside a VM with the whole project mounted, suites/demos can be run directly:

```lisp
(run-file "tests/eliza/profiles.lisp")
(run-file "nlp/eliza/examples/chat.lisp")
```

## More

- [Full API and application reference](../../docs/eliza/REFERENCE.md)
- [Learning guide](../../docs/eliza/GUIDE.md)
- [Architecture and dependency boundaries](../../docs/eliza/ARCHITECTURE.md)
- [Completed milestones, scoped acceptance and validation](../../docs/eliza/STATUS.md)
- [Unfinished work and optional decision gates](TODO.md)
- [Roadmap research sources and provenance](../../docs/eliza/ROADMAP-SOURCES.md)
- [Historical sources and licensing evidence](../../docs/eliza/HISTORY.md)
- [Phase13 artifact-specific comparison and manual reference protocol](../../docs/eliza/COMPARISON.md)
- [Phase13 source review, capture mapping and scoped completion](../../docs/eliza/COMPARISON-REVIEW.md)
- [Phase14 historical memory: explicit study, LIMIT, HASH and validation gate](../../docs/eliza/HISTORICAL-MEMORY.md)
- [Phase16 failure diagnostics, fixture coverage and bounded repetition studies](../../docs/eliza/FAILURES.md)
- [Phase19 comparative traditions: source ledger and shared local corpus](../../docs/eliza/TRADITIONS.md)
- [Phase19 native feature decisions and finite sibling plans—no AIML interpreter](../../docs/eliza/TRADITION-FEATURES.md)
- [Phases20/29 original task-state experiment and numeric trait controls](../../docs/eliza/PERSONALITY.md)
- [Regroup: what phases19,20 and29 add—and do not add](../../docs/eliza/REGROUP-19-20-29.md)
- [Next-round personality tests, observed limits and remaining joint review](../../docs/eliza/PERSONALITY-NEXT-ROUND.md)
- [Hayward's 1967 thesis: source and local study copy](../../docs/eliza/HAYWARD-1967.md)
- [Original-script baseline](../../docs/eliza/BASELINE.md)
- [Native trace acceptance](../../docs/eliza/TRACE-ACCEPTANCE.md)
- [VADER wording analysis and remaining physical gate](../../docs/eliza/VADER-ANALYSIS.md)
- [Optional wording context, explicit metadata and integration evidence](../../docs/eliza/CONTEXT.md)
- [ORIGINAL reply-selection policy, defaults, limits and review walkthrough](../../docs/eliza/RESPONSE-POLICY.md)
- [Human authoring API, optional workbench and acceptance scope](../../docs/eliza/AUTHORING.md)
- [Phase31 readable categories,word alternatives and explicit capture reflection](../../docs/eliza/PHASE31.md)
- [Pattern Lab lesson plan, answer keys and historical study boundary](../../docs/eliza/LESSONS.md)

Delivered phases and exact validation/acceptance scope are recorded in
[STATUS.md](../../docs/eliza/STATUS.md) and the focused guides,not as completed tasks in
the roadmap. The [remaining work](TODO.md) covers Phase31 regex integration,
historical recovery diagnosis,optional personality-policy decisions and
Jabberwacky,A.L.I.C.E.,SmarterChild,
rewrite and language studies. SmarterChild's new Phase30 investigates conversation,
intent/context routing,personality and information-service principles; it does
not authorize live services or historical reconstruction.
Historical and new physical/learner claims remain separately scoped in
[the acceptance card](../../docs/eliza/ACCEPTANCE.md) and feature-specific evidence.

After editing implementations, reload their paths or start fresh
library/VM definitions; `require` is cached. Reloading record
definitions creates new types—finish the current chat and do not reuse old
instances. Load `profiles/original.lisp` directly to refresh staging data
(`core/rules.lisp` remains a compatibility loader);
installation/reset remain explicit.

Physical/native and image/UI acceptance remain separate from automated checks.
- [wdos Lisp Teacher and retained REPL round trips](../../docs/eliza/WDOS-LISP.md)
