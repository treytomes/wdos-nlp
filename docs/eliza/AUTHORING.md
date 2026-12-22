# Human profile authoring

Phase11 makes ELIZA's policy explicitly teachable by a **human author**.
It is not autonomous learning, natural-language knowledge acquisition, factual
understanding or therapeutic adaptation. ORIGINAL and existing chat/VADER
behavior stay unchanged until someone explicitly installs a named profile and
separately selects/resets a session.

## Pure staging

For the BASELINE/Workshop structural rewrite,see
[Inline categories](PROFILE-CATEGORIES.md): all rules are now authored directly
in the profile files and lowered once to unchanged native data. Choice/delegation
templates retain existing validation; no generated-block editing is needed.

Optional [Phase31 categories](PHASE31.md) add labeled quoted
`category`/`pattern`/`templates` declarations,word alternatives and named raw/
reflected captures over this same author model. Require `authoring/categories.lisp`
explicitly; no default profile or author workbench syntax is changed.
`eliza-categories->profile` returns validated profile data for `make-eliza-author`;
`eliza-author-set-categories!` atomically replaces staged rules/groups.
Source categories are retained by the caller,not round-tripped by the stage.
See [the finite word example](../../nlp/eliza/examples/categories.lisp).

Optional [regex categories](REGEX-CATEGORIES.md) use `authoring/regex.lisp` and
`make-eliza-regex-author` for an independent teaching profile. That stage retains
original source and wraps the native model for metadata edits,with separate
validate/preview/Cancel/install APIs. Installation returns a compile-once context;
ordinary native preview/reply refuses its scaffolding. No workbench syntax,
Chat picker,input loop,default personality or automatic learning changes.

```lisp
(require "nlp/eliza/authoring/model.lisp")
(define stage (make-eliza-author (eliza-profile 'original)))
(eliza-author-set! stage 'id 'lesson)
(eliza-author-set! stage 'version 1)
(eliza-author-data stage)             ; complete deep-copied declaration
(eliza-author-field stage 'groups)    ; copied field
```

A stage owns **two separate copies**: its starting baseline and editable data.
It contains no registry/session reference, callback, input/screen receipt or UI.
It may be made from an installed/old profile descriptor or plain declaration.
ORIGINAL's reserved id must be changed explicitly before validation/install.
There is no implicit inheritance: copying ORIGINAL starts with its current
installed tables, not later edits to `profiles/original.lisp`.

| API | Contract |
| --- | --- |
| `make-eliza-author profile-or-data` | Create independent baseline/current copies; no install |
| `eliza-author-data stage` | Complete copied declaration |
| `eliza-author-field stage key` | Copied field, or `#f` if absent |
| `eliza-author-set! stage key value` | Atomically replace owned field data |
| `eliza-author-rule stage index` | Copied zero-based rule/decomposition |
| `eliza-author-set-rule! stage index field value` | Edit id/priority/pattern/required/replies/memory/topic; topic adds the seventh field |
| `eliza-author-cancel! stage` | Restore starting copied baseline, not registry/session state |
| `eliza-author-validate stage` | Whole declaration/script validation; `#t` or location-bearing error |
| `eliza-author-diagnostics stage` | Copied `valid?`/`message` report of the first diagnostic |
| `eliza-author-preview stage text-or-list` | Real traces from one isolated fresh unscored session |
| `eliza-author-install! stage` | Explicit whole-profile validation/copy/registration |

All declaration fields are editable: identity/version, description/provenance,
rules, groups, fallbacks, contractions, reflections, memory/recall policies,
greeting, farewell, blank response, quit commands and supported requirements.
Replace the complete `rules` vector to add/remove/reorder decompositions. No
hidden merge or installation accompanies an edit.

Edits may be semantically invalid while authoring. Type/copy/bound failures
preserve the preceding draft; validation preserves an invalid draft for repair.
Diagnostics name fields or rule/template/part locations, not a fabricated
conversational fallback. Existing script validation and delegation limits apply.

## Worked edit, preview, failure and installation

Find a rule by its trusted id rather than assuming an index:

```lisp
(define rules (eliza-author-field stage 'rules))
(define feel-index
  (find (lambda (i) (eq? (vector-ref (vector-ref rules i) 0) 'feel))
        (iota (vector-length rules))))
(eliza-author-set-rule! stage feel-index 'replies
  '(("Authored: " 2 ".") ("Practice: " 2 ".")))
(eliza-author-validate stage)
(define preview (eliza-author-preview stage '("I feel my worry" "I feel my worry")))
(map (lambda (result) (cdr (assq 'reply result))) preview)
; => ("Authored: your worry." "Practice: your worry.")
(eliza-trace-lines (cdr (assq 'trace (car preview))))
```

The actual matcher supplies captures `(() ("my" "worry"))`; the existing
reflection kernel renders `your worry`. The same private fresh session handles
both preview turns, so its real rotation advances from template0 to template1.
Each new preview starts over. No live session or VADER scorer is called.

```lisp
(eliza-author-set-rule! stage feel-index 'replies '(("Broken: " 999)))
(eliza-author-diagnostics stage)
; valid? = #f; message names rule feel, replies template1, part2/capture reference.
```

The installed registry is still unchanged. Repair the edit, or use
`eliza-author-cancel!` to restore the starting baseline. Cancelling also restores
its original id/version; it never uninstalls something previously installed.

Installation and reset are **different actions**:

```lisp
(eliza-author-set-rule! stage feel-index 'replies '(("Version one: " 2 ".")))
(define installed (eliza-author-install! stage))
(define live (make-eliza installed))
(eliza-reply live "I feel sad") ; "Version one: sad."

(eliza-author-set! stage 'version 2)
(eliza-author-set-rule! stage feel-index 'replies '(("Version two: " 2 ".")))
(eliza-author-preview stage "I feel sad") ; preview does not replace live policy
(eliza-author-install! stage)           ; replaces lesson only
(eliza-reply live "I feel sad")          ; refuses: script changed
(eliza-reset! live)                     ; explicit adoption/reset
(eliza-reply live "I feel sad")          ; "Version two: sad."
```

Replacement requires a strictly increasing positive32-bit exact version.
The existing16-id registry cap and reserved ORIGINAL id are unchanged.
Other profiles/sessions remain current. Successful installation does not clear
live counters/topics/history/VADER or migrate a session. Public
`eliza-reply`/`eliza-reply/trace` still reject stale sessions before effects.
Preview deliberately permits an edited declaration at the current version;
that does not mean the same version may be installed.

`eliza-validate-profile data` is a new pure core entry returning a validated,
copied **detached** descriptor. It does not consult/change the registry.
Such a descriptor cannot be passed to public `make-eliza`. Authoring's trusted
private seam runs the existing decision pass/trace collector on a fresh session
made from this snapshot. No global table swapping or duplicate responder exists.

The guarded [finite example](../../nlp/eliza/examples/author.lisp) performs edit/validate/
two-turn preview without installing or writing anything:

```lisp
(run-file "nlp/eliza/examples/author.lisp")
```

For CLI, place that form in an explicit project-root wrapper and run
`node ../wdos/bin/wdos.mjs WRAPPER.lisp`. The wrapper keeps both optional sibling
packages in scope when running suites; the finite author example needs no VADER.

## Optional new workbench

```lisp
(require "nlp/eliza/app/author.lisp")
(eliza-author-run stage)
```

Or `(run-file "nlp/eliza/authoring")` opens a new ORIGINAL-derived `study` draft.
Nothing in the existing chatbot auto-loads or launches the workbench.

| Control | Action |
| --- | --- |
| F2 / Field button | Select a profile field, then edit copied data |
| F3 / Rule button | Select declaration and rule field;64 rules use two32-item pages |
| F4 / Preview button | Literal input, two real turns in one new unscored session |
| F5 / Validate button | Whole-profile diagnostic without installation |
| F6 / Install button | Explicit OK/Cancel confirmation, then existing registration checks |
| F7 / Revert button | Confirm restoring the starting baseline; never uninstall/reset |
| PgUp/PgDn | Review the stored preview trace; never rerun preview |
| Tab/Shift+Tab, Enter/Space release, primary release | Current toolkit focus/button controls |
| Escape / Exit button | Close a pending dialog, or exit the workbench |

At least24×12 cells are needed to open authoring actions. Small surfaces preserve
the stage and hide actions; resize preserves a pending prompt, recovery cancels
it without committing. Cancel/invalid edits keep existing data. The standard
choice/prompt/confirm dialogs run in the **same** current `console-ui` application
loop, with one restoring screen/input owner. There is no nested `ui-run!` or
`read-line`, and no migration of chat's appearance or shortcuts.

Text fields use literal single-line input. Metadata/table fields and rule values
use a small explicit data grammar; large/multiline fields remain fully editable
through the pure API, while the512-scalar prompt starts blank for unsupported
long/multiline initial text. Inspection is clipped and complete data is available
through copied queries. The CP437 toolkit may display unsupported scalars as `?`
without changing model text. No native clipboard/IME promise is added.

### Bounded data grammar, not Lisp evaluation

`(require "nlp/eliza/authoring/data.lisp")` supplies:

- `eliza-author-parse stage text`: strings with `\"`, `\\`, `\n`, `\t` escapes,
  signed32-bit integers, `#t`/`#f`, lists, dotted pairs and `#(...)` vectors.
- Symbols resolve only existing profile/rule/group ids and documented
  field/engine atoms; arbitrary unknown atoms are never interned/evaluated.
- `eliza-author-id text` explicitly creates a1..128-scalar lowercase ASCII id
  (letters/digits/hyphen/underscore, starting with a letter). New rule/group ids
  can be supplied as bounded symbols through the pure authoring API.
- Source is limited to4096 scalars,512 nodes, depth8, list129/vector64 entries.
  Errors identify scalar offsets. Quote/backquote/comma, reader dispatch,
  arbitrary numbers/forms, trailing data and unrecognized atoms refuse.

For example, `(* "i" (@ emotion) *)` is a pattern value and
`(("my" . "your"))` is reflection data. `'(feel)`, `#.(exit)` and
`(set! *env* #f)` are rejected, never executed. Preview input is never passed to
this parser at all: it goes only to the existing text normalizer/matcher.

## Bounds, lifecycle and scope

Each baseline/current copy permits98304 string scalars,32768 nodes, depth12,
lists/vectors256, strings4096 and symbols128. Numeric magnitudes and exact
numerator/denominator components are limited to2147483647. These are explicit
authoring storage bounds, not changes to the public engine's validators/VM.
Copies refuse whole values rather than retaining malformed truncated data.

Preview permits1..4 inputs,4096 scalars each/8192 total, retaining the engine's
128 expanded words/32 clauses. Additional preflight caps normalized word scalars
at8192 and conservative reflected work at16384 (possible map/heuristic widths
plus spaces). This prevents authored maps from producing excessive preview
work; a valid installable profile can still exceed the narrower preview budget.
All inputs and policy are preflighted before a decision pass.

Each returned reply is capped at8192 retained scalars with actual `reply-length`
and `reply-truncated?`. Its real trace retains the existing128-event/
16384-string-scalar/4096-node bounds and final decision. Preview retains at most
four such results; the workbench keeps only its latest two-turn preview locally.
Model getters are copied. Review/render/frame ticks do not preview, install,
score or advance response rotation.

The stage is ordinary private authoring data suitable for an **explicit**
compatible compiled image after scopes close. Reopen it with a fresh
`eliza-author-run`; no UI application/callback/focus/capture/receipt is stored
in the stage. Restore does not install drafts. Debugger continue keeps the
current application, while abort/ordinary exit clean up screen/input ownership.
No indefinite reference graphical-loop or broader native certification is claimed.

The original compiled-console fixture verified continue/abort at a **flushed
frame boundary**. The agent then reproduced a `/dev/console` refusal on continue
during partial modal-uncover repair. Its cause was a shared linear-memory control
scratch window being overwritten by debugger presentation/input-mode controls.
wdos now preserves that3072-byte window around the break loop, with interrupt
style recovery inside the protection. No fd reset, replay, swallowed refusal,
new ABI or enlarged VM budget is involved.

A deterministic scratch regression failed before the correction and passes
after it. Four targeted actual-browser retests hit the old partial-repair window
and resumed/exited normally, preserving stage/registry/VADER and caller backing.
[Browser evidence](AUTHORING-BROWSER.md) records both the initial failure and
fixed-build results. The fix requires the rebuilt/current runtime; old cached
code or restored old definitions are not evidence of the updated behavior.

**Export is deliberately not implemented.** Preview/install imply no filesystem
permission. There are no autosaves, logs, transcript exports, downloads or
implicit persistence. A future export would need a separately explicit new
confined user-selected path and its own no-overwrite/failure review.

The recursive developer source inventory includes the new files automatically.
The existing standalone chat allowlist is untouched and still supports chat.
An optional standalone authoring bundle would need explicit inclusion of
`authoring/model.lisp`, `authoring/data.lisp`, `authoring/init.lisp` and
`app/author.lisp`, plus the current standard `console-ui` dependency. That is
separate packaging work, not silently added by this phase.

## Validation and new physical gate

The focused runner is `node tests/eliza/host/author-checks.mjs`; the full ELIZA runner
also includes these suites. Checks cover both actual evaluators, independent
arithmetic/trace expectations, copies/exact bounds, failure/cancel preservation,
preview/registry/live VADER isolation, explicit replacement/stale/reset, bounded
data parsing, finite injected toolkit routing, actual compiled CLI, stage-only
fresh-VM images and actual-console painting/controls/cleanup.

**Scoped practical acceptance is complete:**

- [x] Record browser engine, served runtime/source hashes and cell/CSS scale.
  Exact Tauri/OS build metadata was not reported and is not invented.
- [x] User Tauri checks: edit metadata and a rule; cancel and fail validation
  without installing the draft or changing the original response. Browser
  assertions separately preserved the independent live VADER/session state.
- [x] User Tauri checks: preview repeated wording and inspect captures/reflection/rotation.
- [x] User Tauri border resize triggered recovery/cancellation without commit;
  browser CSS-only resize retained the prompt, and DOM focus loss cancelled it.
- [x] Browser checks: confirm/cancel installation and explicit version replacement; separately
  reset the selected session and check unrelated sessions remain current.
- [x] Browser checks: continue/abort/exit, including the corrected partial-repair
  case, preserve one owner and restore the caller's screen.
- [x] Browser checks: save a closed stage, restore compatibly and reattach with no
  automatic installation, UI authority or files written by authoring actions.

The browser used semantic VM interruption, not an OS Ctrl+C chord. Other native
engines/platforms, physical window-manager behavior and unobserved hardware
variants remain deferred. These scoped results do not claim universal native
certification. No Tauri launch or personal-image restore was performed by tooling.
