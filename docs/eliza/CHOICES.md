# Profile-emitted radio choices

Any profile can offer a bounded radio selection **as a reply alternative**:

```lisp
#(lesson-menu 900 ("topics") ()
  ((choice
     "Choose an activity"
     (("Expressions" "activity expressions")
      ("Lists"       "activity lists")
      ("Quoting"     "activity quote"))
     "Choose one, or Cancel to keep talking."))
  #f)
```

This is **declarative data**, not an evaluated Lisp call. The optional final
string is accompanying text, which chat renders as ordinary Markdown history.
A `choice` alternative can rotate with ordinary templates, occur as a fallback
or be selected through delegation. It cannot collect topic memory.
Declare `choice` in the profile's `requires` list for explicit compatibility.
It introduces no new keyword/decomposition algorithm or callback capability.

### Open a menu when the profile starts or is selected

An optional profile field names a rule whose **first reply is a choice**:

```lisp
(initial-choice . lesson-menu)
```

Starting/resetting/selecting that profile copies the validated choice as initial
metadata. It does not submit `topics`, call the matcher/scorer, advance rotation/
recall or add a fake history message. Both teachers use `(initial-choice . topics)`.
Workshop/ORIGINAL/DOCTOR remain opt-in/open-ended.

Cancel remains cancelled on redraw/reopening, even with an empty history.
`/new` or an explicit profile switch creates a fresh initial offer; `/clear`
dismisses it without reseeding. An invalid rule id or plain first reply refuses
before installation. The CLI prints the same initial offer as numbered text.

## Data validation

- `(choice title options [text])`, with1..32 `(label input)` options.
- Title and labels:1..64 printable scalars; blank/control labels refuse.
- Canonical input:1..512 printable scalars, nonblank.
- Duplicate labels or exact duplicate inputs refuse.
- Inputs beginning with `/` refuse: profiles cannot invoke chat's management
  commands. An ordinary profile quit word may end the conversation, not the VM.
- Optional accompanying text follows the existing4096-scalar string limit;
  the whole script still has64 rules/groups and65536 string scalars.
- Options are static strings, not capture references, procedures, reader
  expressions or executable callbacks. All copying/validation precedes install.

The renderer never guesses choices from a Markdown list. User Markdown, an
assistant's ordinary numbered list or a literal string containing `(choice ...)`
cannot create an interactive offer.

## Console interaction

The existing chat view shows a transient radio overlay:

1. Arrows/Home/End move focus. Nothing is selected by default.
2. Space or Enter selects the focused option **on release**.
3. Tab moves between the group, **Choose** and **Cancel** (Shift+Tab reverses).
4. Choose submits the selected option; without selection it is disabled.
5. Escape cancels the offer, retaining the composer. Another Escape then exits
   ordinary chat. Cancel does not send a response or change scoring/rotation.

Primary pointer release selects/activates only after a matching press.
Drag-out, repeat, recovery/resize and stale releases cannot activate a choice.
Focus recovery preserves the selection but drops armed gestures. After debugger
abort/close and reopening, the view creates fresh focus/selection/press state.
On surfaces below24×12, selection is refused visibly until enlarged; Escape
still cancels. Long lists use a focus-following viewport.

This is **one screen and one general input owner**, not a nested modal reader or
JavaScript popup. The overlay is local to `eliza-chat-resume!`; no UI object,
pointer capture, live screen receipt or held key becomes image state.
It uses the existing **compiled** interactive chat; the reference evaluator has
pure/model and text-adapter coverage, not a new continuous graphical-loop promise.
Long labels can clip on narrow panels; Cancel to inspect the wrapped text list
or enlarge the window. Control hit regions remain bounded to visible rows/buttons.

Choose submits the option's canonical input through the **same response/trace/
VADER pipeline as typing it**, exactly once. The existing draft/caret is retained;
history records the canonical input, not a guessed natural-language answer.
Sentiment measures that submitted wording, not the act of choosing or mastery.
On a scoring refusal the offer remains for explicit retry/Cancel, with a visible
notice. There is no automatic retry.

## Numbered text fallback

`eliza-reply` still returns a string containing accompanying text, title and
numbered labels. `eliza-run` interprets a1..32 number only while an offer is
current, maps it to canonical input, and calls the ordinary engine. Invalid
numbers show a refusal without sending/scoring; `cancel` dismisses without a
conversation turn. Other text remains free-form and replaces the current offer.

The chat model also supports this numbered path for non-graphical callers.
The graphical overlay uses its buttons, not simulated typing of these numbers.

## Reusable API

```lisp
(eliza-choice-offer session)
; copied (receipt title options text), or #f

(eliza-choice-input session receipt 0)
; copied first option input; no dispatch or other effect

(eliza-dismiss-choice! session receipt)
; Cancel the current offer only

(eliza-chat-choose! chat receipt 0)
; one ordinary submission, preserving the composer draft/caret

(eliza-chat-cancel-choice! chat receipt)
; no submission; preserve history/draft/counters
```

Receipts are **session-local**, not transferable authority or global IDs.
The next accepted turn, cancellation, reset, profile switch/replacement and
history clearing invalidate the old offer. Failed input/scoring does not.
Copied offers can be inspected/mutated by callers without changing installed
policy or the session's canonical options.

There is at most one current offer per session. Offers are ordinary bounded
data. A closed-model image can preserve an offer and its receipt, but restoring/
reattaching never auto-selects/submits; it creates a new UI gesture state.
An old image may restore old definitions. Start with fresh compatible source
when verifying this extension; preserve unsaved work before reboot/restore.

## Review of all supplied profiles

| Profile | Decision | Reason |
| --- | --- | --- |
| `wdos-lisp` | Topic/help menu offers9 activities/topics | Reduces exact-command friction for a clearly bounded educational choice |
| `patterns` | Topic/help menu offers4 activities | Makes the initial lesson selection discoverable; echo/mirror remain free text |
| `workshop` | New **opt-in `options`** menu offers3 tools | A bounded prompt selector helps, but enumerating a person's goals would be misleading |
| `original` | Unchanged | Open conversation has no genuine prescribed option list |
| `doctor` | Unchanged | Historical-adaptation behavior should not acquire invented forced choices |

Workshop's existing greetings/goal rules are unchanged; `goal`, `experiment` and
`smaller` supply its selected prompts. Its version is now2. The teacher menus do
not create lesson progress/mastery or automatically advance routes. Other
teacher lists remain Markdown unless deliberately emitted as choice data.

## Source and evidence

- [Choice data](../../nlp/eliza/core/choice.lisp), [validation](../../nlp/eliza/core/validation.lisp),
  [shared decision pass](../../nlp/eliza/core/eliza.lisp).
- [Chat model](../../nlp/eliza/app/chat-model.lisp), [transient overlay](../../nlp/eliza/app/choice-view.lisp),
  [stream fallback](../../nlp/eliza/app/stream.lisp).
- [Independent choice tests](../../tests/eliza/choices.lisp), existing actual-console and
  closed-model image fixtures. See [STATUS.md](STATUS.md) for executed results.

No new wdos syscall/ABI/compiler device or shared console-ui dependency is added.
Human/native OS pointer/chord acceptance remains distinct from synthetic host
and browser fixture evidence. No publishing, automatic saves or transcripts.
