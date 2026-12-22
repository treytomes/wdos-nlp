# ELIZA acceptance: tested Tauri workflow

The implementation and automated gates pass. **The human checks below were
reported passing by the user in Tauri on 2026-12-16.** This evidence comes from
the guided physical-input walkthrough, not screenshots or recording contexts.
It applies to that tested local setup only; exact OS/engine/build versions were
not reported.
Use a fresh compatible **compiled** console with this project mounted at `/home`.
Do not launch/reset a personal app or restore over unsaved work just for this card.
Use a separate test session and an unused image filename.

## Evidence already available

| Gate | Evidence | Remaining distinction |
| --- | --- | --- |
| Core/profiles/traces/VADER | Both actual evaluators, compiled CLI | Not physical input or therapeutic/historical validity |
| Panel scrolling/input/resize/styles/cleanup | Headless fixtures plus user-reported Tauri finite demo/live typing/resize/scroll/cleanup pass | Other platforms/engines remain untested |
| Chat review/resize/recovery/debugger/cleanup | Headless fixture plus user-reported Tauri walkthrough pass | Other platforms/engines remain untested |
| Image session/profile identity and data | Compiled save → fresh VM restore; shared records, rotation, recall, VADER closure, draft/history/trace | No screen or active ownership is saved |
| Image UI reattachment | Headless checks plus user-reported Tauri save/restore, fresh/repeated chat attachment and new panel pass | Old screen/live ownership is not restored; other setups untested |
| Panel visibility screenshot | User previously confirmed visible statistics while typing | Does not certify resize, interruption or cleanup |

Automation: `node tests/eliza/run-eliza-tests.mjs`. Focused image data:
`node tests/eliza/host/image-checks.mjs`. All fixtures use fresh in-memory home;
none touches personal images or launches Tauri.

## Phase26: current approved UX, separate qualification

The user explicitly approved standard arrow/focus radio behavior and EDIT-style
row0 menu / bottom status chrome on2026-12-18. This approval does **not** turn
the older Tauri walkthrough below into physical certification of new controls.

Current headless evidence: both-VM cold state/action compatibility and CLI,
literal ordinary/compact/composer/strip/panel/explanation cells, drawing-batch/
projection counts, radio focus repair, stable-ID review through reflow/eviction,
and explicit legacy opt-out. The compiled workbench fixture covers repeated
Chat→Author→Chat across two invocations, nine non-overlapping scope acquisitions,
modal/menu precedence, cancelled edits/install, explicit isolated preview,
installed-profile stale refusal/explicit reset, retained live history/trace/
rotation/scorer/draft/caret/review, caller restoration and closed-state images.
See [Phase26](PHASE26.md) for current source captures and complete-run results.

On a separately authorized isolated native session, the remaining card is:

- [ ] F10/Alt headings, pointer menus and Escape coexist with composer and initial
  radio offers; ordinary letters/Space/Enter and established shortcuts remain.
- [ ] Tools/Profile Author opens only after chat closes; Return to Chat reattaches
  the same data. Pending edits/preview/confirmation behave visibly.
- [ ] Confirmed replacement does not silently reset/adopt: the stale gate offers
  explicit reset with draft/caret retained, Author or Exit.
- [ ] Resize/recovery/menu cancellation leave no stale cells or armed release;
  top-right mean/count and per-message evidence remain unchanged by navigation.
- [ ] Broader platform/physical input and numerical latency qualification.

No personal/native launch, real OS clipboard operation or publishing is part of
the automated fixtures. The earlier intermittent debugger `busy` cause remains
unexplained despite subsequent clean runs; no FD/runtime/scratch workaround was
made.

## 1. Panel and line input

Require the console adapter and execute the finite example by its absolute path.
Do not call the root example dispatcher directly from the REPL: its relative
imports need the dispatcher's active file context.

```lisp
(require "nlp/eliza/app/panel.lisp")
(run-file "/home/nlp/eliza/examples/panel.lisp")
(define acceptance-session (make-eliza))
(eliza-panel-run acceptance-session)
```

- [x] The brief finite panel demo returns cleanly with no lingering panel/header.
  Exact style/caret restoration is also covered by the headless fixture.
- [x] Type `The book was good.`. Mean is `+0.4404`, count is1; both stay visible
  while typing the next unsent line.
- [x] Resize while editing. The draft survives and panel stays protected;
  reanchoring occurs at a safe turn/read boundary, not continuous mid-read paint.
- [x] Submit enough finite lines to scroll the transcript. It stays below the
  panel and remains readable.
- [x] Interrupt → `continue` retains the conversation/draft/count. Interrupt →
  `abort` releases
  the header and returns to one normal REPL line owner.
- [x] Restart the dialogue and send `bye`: ordinary exit releases the header,
  retains the transcript and returns to normal REPL input.

## 2. Retained chat, review and trace

At the REPL, outside any previous screen/input/header scope:

```lisp
(require "nlp/eliza/app/chat.lisp")
(require "nlp/eliza/diagnostics/trace.lisp")
(require "nlp/eliza/profiles/workshop.lisp")
(require "nlp/eliza/profiles/doctor.lisp")
(define acceptance-chat (make-eliza-chat))
(eliza-enable-sentiment! (eliza-chat-session acceptance-chat))
(eliza-chat-set-tracing! acceptance-chat #t)
(eliza-chat-resume! acceptance-chat #t)
```

- [x] Send `I feel sad`; count1, original first FEEL reply. The sentiment strip
  follows the user message, not the assistant.
- [x] Complete [TRACE-ACCEPTANCE.md](TRACE-ACCEPTANCE.md), including repeat review
  without scoring/rotation changes and retaining an unsent draft.
- [x] Submit enough messages to scroll. PgUp review and Ctrl+End follow
  latest; editing stays in the composer and messages wrap readably.
- [x] Resize while reviewing and while typing; draft/count/history are preserved
  with no duplicate submission or stale colored regions.
- [x] Interrupt → `continue` resumes the same draft/view. Interrupt → `abort` and
  ordinary Escape restore the prior REPL screen and one line editor.
- [x] `(eliza-chat-resume! acceptance-chat #t)` reopens retained history/draft/
  trace without resetting the session or incrementing sentiment count.
- [x] `/profile doctor` explicitly resets/switches. The title identifies DOCTOR
  as an adaptation. `my cat`, `table`, `chair`, `lamp` give matched reply,
  first fallback, second fallback, then periodic memory recall.
- [x] Ctrl+L clears history/latest trace while retaining the unsent draft and
  count4. Ctrl+N clears draft/history, resets count to0 and retains DOCTOR.
  Ctrl+E shows no stale trace after either action; Escape returns cleanly.

## 3. Image and fresh reattachment

Exit the chat with Escape, preserving its model. Finish/close **all** presentation
and input scopes before save. Preserve other work and choose an unused filename.

```lisp
(save "/home/eliza-acceptance.wdimg")
```

- [x] Save succeeds at the idle REPL after exiting the chat.
- [x] Restore the compatible saved image, including after a reboot. The saved
  model is present; inspection returns `(#t 4 "image draft")`. Replacement rather
  than merging later definitions is separately verified by the fresh-VM fixture.
- [x] No chat, header reservation or raw input is active immediately on restore.
  The pre-save screen is **not** restored by the image.
- [x] `(eliza-chat-resume! acceptance-chat #t)` acquires fresh ownership and
  displays saved history/draft/trace at current geometry without rescoring.
- [x] Resize and review, then Escape: the **new caller's** screen is restored.
  Reattach again and verify no leaked owner or duplicate response.
- [x] Create a new panel with
  `(eliza-panel-run (eliza-chat-session acceptance-chat))`. Count stays4 during
  unsent typing; clearing the draft and sending `bye` releases the new panel
  and returns to normal REPL input without advancing the count.

There is no automatic persistence or live-computation continuation. An explicitly
saved image does contain the retained chat text/draft and trace: treat it as
private conversation data. Reference images are not supported.

## Separate limits, not acceptance claims

- The reference evaluator supports core/stream dialogue and finite individual
  console redraws. An indefinitely suspended graphical chat/panel or repeated
  frame loop is not supported by its bounded replay journal. Implementing
  resumable continuation support is a wdos runtime project, not an ELIZA
  acceptance checkbox. Use the compiled console for live graphics.
- Single-line CP437/raw-key chat does not promise native TEXT/IME/paste,
  selection, multiline editing or Unicode font rendering.
- Browser evidence is not Tauri/WebKit evidence. Record each engine/platform
  independently; no launch of Tauri without isolated identity/data ownership.
- The unrelated wdos full WebAssembly pacing setup timeout remains unresolved;
  ELIZA's successful compiled-worker tests do not claim that full suite passed.

## Record the result

Record date, OS, browser/engine or Tauri/WebKit version, wdos build and ELIZA
revision (include whether dirty), surface size/scale, card section and exact
failed steps. Screenshots help explain a failure but do not replace input/
cleanup observations. Mark only the platform and steps actually observed.

**Recorded result — 2026-12-16:** user reported all guided checks passing in
**Tauri**: panel visibility, resize/draft preservation, transcript scroll,
continue/abort/ordinary exit; chat/trace review, exact rotation/count, topic
recall/rejected captures, resize, debugger cleanup and retained-model reopen;
DOCTOR switch/periodic recall; image save/restore, fresh/repeated attachment,
finite panel and new panel attachment; clear-versus-reset/no stale trace.

Test image: `/home/eliza-acceptance.wdimg`. OS, Tauri/WebKit version, exact wdos
build, ELIZA revision and numeric surface/scale were not reported; local Lisp
changes were uncommitted. No broader native/platform certification follows.
The agent did not launch or operate the user's app.

Walkthrough corrections, resolved before the final pass:

- `eliza-chat-resume!` was initially unbound because the older chat adapter was
  cached. Explicitly loading **only** `app/chat.lisp` supplied the new procedure
  without replacing model record types.
- Calling the root example dispatcher from the REPL resolved its relative import
  against `/home`. The working finite-demo command is the absolute `run-file`
  shown above. A mistyped command was also corrected.
- The user rebooted while diagnosing the panel test, clearing live Lisp names.
  Restoring the saved image before running the finite demo/new panel resolved
  the missing `eliza-chat-session` binding. Reboot is not automatic image restore.
