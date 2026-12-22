# Phase26: short physical acceptance card

The user passed all three groups on Ubuntu Linux/Tauri on2026-12-21. The automated
qualification is recorded in [PHASE26-QUALIFICATION.md](PHASE26-QUALIFICATION.md).
No optional editor,settings dialog or owning-loop migration is selected.

## Reported acceptance — 2026-12-21

- Group1 passed by the user in Tauri on Ubuntu Linux: composer,draft/caret,
  separate Ctrl+E/D review,older-message evidence,unchanged turn count and menu
  responsiveness/legibility. Build identifier,zoom and window size were not
  reported; do not infer them or broader platform certification.
- Group2 passed by the user on the same Ubuntu/Tauri setup: resize/focus repair,
  initially unselected radio navigation,one-activity Choose,drag-out/held-focus
  cancellation and Escape/reopen behavior.
- Group3 passed by the user on the same setup: real Host+C,debugger arithmetic14,
  Continue preserving draft/view without another reply/score,Abort returning to
  the REPL and fresh Chat re-entry.

The selected physical card is complete for this reported setup. The historical
intermittent `busy` cause remains unresolved; this acceptance is not a root-cause
fix or universal certification. No additional mandatory physical card is required
for the selected scope.

Use a **fresh test conversation** in your usual Tauri or browser app. Record the
app/source build,platform,browser/Tauri,zoom and approximate window size. Do not
use an important active conversation: profile reset and debugger Abort below are
deliberate. No clipboard,filesystem,audio or session-image operations are needed.

## 1. Composer,review and practical responsiveness

1. Select `/profile baseline`. Send `The book was good.` then `Today SUX!`.
2. Type `unsent draft` without sending it. Toggle Ctrl+E twice,then Ctrl+D twice.
3. Click the older positive message to inspect its VADER data,then close with
   Ctrl+D. Scroll older/newer with the wheel or PgUp/PgDn; Ctrl+End follows latest.
4. Open F10,move between menus,and Escape to close the menu.

**Pass:** earlier analysis keeps the earlier wording/score,Turns stays2,review/menu
actions do not send text,and the draft/caret stay intact. Text/glyphs/colors are
legible; typing,review and menu transitions feel responsive without obvious
flashing. This is perceptual acceptance,not a numerical latency measurement.

## 2. Actual resize/focus and radio gestures

1. Resize between ordinary and compact widths,then shrink briefly below usable
   composer size and grow again. Change focus away and back.
2. Select `/profile wdos-lisp`. Initial choices have no selection. Arrows/Home/End
   select without submitting. Tab to Choose,press/release Enter once.
3. Reopen fresh with `/profile wdos-lisp`. Press a choice or Choose,drag outside
   before releasing; also try losing focus while held. Cancel/Escape closes the
   offer without exiting Chat. Reopen once and select normally.

**Pass:** no stale text/pressed controls survive grow/focus return; no accidental
Choose on drag-out/stale release; normal Choose submits exactly one activity.
The initial/profile controls and navigation are unscored. Cancel does not send.
Keyboard access remains usable without the mouse.

## 3. Real Host+C and debugger continuation

1. With Chat waiting for input,type a harmless unsent draft.
2. Press **Host+C** (default **Right Ctrl+C**,not ordinary Ctrl+C).
3. At the break prompt,evaluate `(+ 2 (* 3 4))` and verify14; type `continue`.
4. Verify the same draft/view returns. Interrupt again,and type `abort`.

**Pass:** one debugger input owner; Continue restores the view/draft without a
new reply or score; Abort closes application screen/input ownership and returns
to the ordinary REPL. Re-enter the app normally to confirm a fresh usable view.

If `input-read-event: busy: /dev/console` occurs,stop and report the exact steps,
screen/build and whether a key/button was held. **Do not suppress it,reset FDs or
treat reboot as a passing result.** Its historical intermittent cause remains
unresolved even when finite automated continuations pass.

One pass on a named setup qualifies that setup only. Other platforms/hardware,
IME/clipboard,measured latency and unrelated new UI features remain separate.
