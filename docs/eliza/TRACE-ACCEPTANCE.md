# Native trace-view acceptance

This detailed card is part of [ACCEPTANCE.md](ACCEPTANCE.md), which also covers
the panel, chat and explicit image reattachment. Record human evidence there.
The user reported the checks below passing in Tauri on 2026-12-16 using explicit
retained-model startup; exact OS/engine/build versions were not reported.

Use the **compiled** console with this project mounted at `/home`. These are
human checks, not automatically completed by the headless fixtures. No agent
launches or resets the personal app for this card.

Finish the current chat first. Because tracing changes the core responder,
use fresh library/VM definitions rather than cached `require` calls. Preserve
work you need before restarting a VM; do not restore an old image for this test.
In `init.lisp`, enable `eliza-app-chat?` and `eliza-app-trace?`. For the count
checks also enable `eliza-app-vader?` and `eliza-app-panel?`.

Start with `(run-file "nlp/eliza")`.

## Visibility and single-pass behavior

- [x] Before sending anything, Ctrl+E reports no current trace rather than
  inventing an explanation.
- [x] Send `I feel sad`: reply is `Why do you feel sad?`; VADER turn count is 1.
- [x] Ctrl+E shows an actual ELIZA trace, identifying FEEL, priority 55, clause 1,
  captures and response index 0 advancing to 1. PageDown may be needed for details.
- [x] Opening, reviewing and closing the why view leaves the count at 1.
- [x] Type `unsent` without submitting, toggle Ctrl+E and review. The draft remains.
- [x] Clear that draft with Ctrl+U, return to the conversation with Ctrl+E if
  needed, then send `I feel sad` again. Reply is `When do you feel sad?`, count 2;
  its trace records index 1 advancing to 0, not a second response execution.

## Topics and rejected decompositions

- [x] `/new` resets the conversation/count. Send `My mother worries me`.
  FAMILY wins, while the trace separately records MY collecting a topic.
- [x] Send `unrelated`: the reply recalls the topic. The latest trace identifies
  memory recall and no fallback rotation.
- [x] Send `unrelated` again: the trace identifies fallback and its response index.
- [x] `/new`, then `I feel`: the trace shows required capture 2 rejected as empty
  and fallback selected. This is a valid input with no acceptable FEEL match,
  not an input-validation error.

## Ownership and cleanup

- [x] Resize while reviewing and while editing an unsent draft. The view reflows,
  the draft remains, and no second input owner or spurious submission appears.
- [x] Interrupt enters the normal debugger; `continue` resumes the same draft/view.
- [x] Interrupt then `abort`, or ordinary Escape, returns to the prior REPL display.
- [x] Ctrl+L (clear action) removes history/latest trace but preserves draft and
  session state; Ctrl+N (new action) resets them and retains the selected profile.
  Ctrl+E never displays stale data after either action. The slash-command paths
  are separately covered by headless tests.

Tracing stores only the latest reply, not selectable traces for older bubbles.
Native paste/IME and image/UI reattachment are not certified by this card.
Record the tested platform/build and failed steps before marking acceptance.
