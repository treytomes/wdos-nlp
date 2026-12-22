# Phase26 review: use console-ui without redesigning chat

Review of the current toolkit and [Phase26 tasks](../../nlp/eliza/TODO.md#phase-26--console-ui-improvements-without-a-chat-redesign).
This is an adoption plan, not a claim that the remaining runtime changes are
implemented or that every new native interaction is certified.

**Current qualification:** the2026-12-21 eight-fixture automated run passed without
recovery exclusions. [PHASE26-QUALIFICATION.md](PHASE26-QUALIFICATION.md) records
current cell/color/transport/timing/continuation and isolated Chromium evidence.
[PHASE26-ACCEPTANCE.md](PHASE26-ACCEPTANCE.md) records all three physical groups
passed by the user on Ubuntu Linux/Tauri on2026-12-21. Selected qualification is
complete for that reported setup; no further mandatory walkthrough remains.
Historical captures below retain their original scope; the intermittent `busy`
cause remains unresolved despite current passes. Optional editor/dialog/loop work
is not part of this qualification.

## Already in place

- Phase11 authoring uses one `console-ui` application with shared dialogs,
  controls, clipping and explicit completion actions.
- Markdown parsing/painting has been extracted to `console-ui/markdown`.
  ELIZA keeps a role shim and shares `pretty`'s Lisp lexer.
- Messages have stable bounded IDs and retained per-message VADER evidence.
  Ctrl+E and Ctrl+D remain separate; rendering does not rescore/regenerate.
- Choices are validated profile data with stale-receipt checks and a numbered
  fallback. Initial teacher menus require no fake user/scoring turn.
- The current chat has one screen/input scope, composer-only edit repaint,
  explicit attach/exit and closed-model images. User-approved standard radio
  controls are now the default; the legacy adapter remains an explicit opt-out.

## Useful current APIs

| Infrastructure | Candidate use in ELIZA | Constraint |
| --- | --- | --- |
| `ui-rectangle`, `ui-intersection`, `ui-damage-add` | Bound composer, history, panel and overlay damage | Keep current positions/colors; do not wrap chat in stock windows |
| `ui-write!`, `ui-write-markdown-row!` | Shared clipping and styled text runs | Preserve input data and existing custom painters |
| `ui-radio-group`, `ui-radio-state`, `ui-radio-damage`, `ui-radio-dispatch!`, `ui-draw-radio-group!` | Replace duplicated selection/gesture/viewport machinery | Keep receipt validation, canonical submission, draft preservation and no default selection |
| `ui-native-event` | Normalize native key/pointer/wheel/resize/recovery events | Converts CSS positions through `input-position->console-cell`, never DPR guesses |
| `ui-choice-dialog`, `ui-alert-dialog`, `ui-confirm-dialog`, `ui-prompt-dialog`, `ui-set-dialog-help!` | Optional profile/settings/help and explicit confirmations | General dialogs now exist; no need to improvise with filename fields |
| `ui-text-editor`, `ui-text-editor-state`, `ui-text-editor-dispatch!`, `ui-draw-text-editor!` | Optional expanded draft/Lisp editor |Defaults8192 scalars/256 lines; selection/undo supported; explicit larger limits and separate TEXT/clipboard workbenches are not ELIZA integration |
| `ui-file-selection-dialog` | Optional explicit Open/Save for an editor | Path-only VFS selection; caller owns staged read/write/races and partial-save failures |
| `ui-application`, `ui-dispatch!`, `ui-drive!` | A later transient UI controller or replacement driver | Exactly one owner; never nest `ui-run!` inside the existing chat scope |

### Approved radio contract

The user explicitly approved the new arrow/focus UX and requested it as default.
Default ELIZA arrows move focus and selection; Choose separately confirms.
The standard radio dispatcher selects on arrow navigation. It also uses its own
group/gesture state and normalized events. Do not silently change keyboard
semantics or access private slots as an undocumented compatibility hack.

This is approval of the standard arrow/focus contract, not universal native
certification. The approved contract:

- Arrows/Home/End move focus and selection, but do not submit.
- The initial offer still has no selected value.
- Space/Enter/primary release select; Choose remains a separate confirmation.
- Cancel preserves the draft. Navigation/recovery never scores or adds a turn.
- Ordinary composer Space and Enter/Ctrl+Enter retain their existing behavior.

The reusable group/painter retains ELIZA's custom chrome. To opt out explicitly,
`(set! eliza-chat-standard-radio? #f)` after requiring chat and before attachment
restores the retained legacy focus-only-arrow adapter.
Retain release/drag-out/recovery refusal and current choice receipts. A stock
dialog's OK label, shadow and focus appearance are not automatically approved.

### General dialogs and recovery

The old Phase26 wording that modals are filename-specific is obsolete.
Standard dialogs support callbacks, radio/textbox controls and Help.
Toolkit recovery preserves modal text/selection/focus and clears gestures:
it is **not Cancel**. Owners can intentionally cancel where their contract
requires it; ELIZA authoring currently does so. Preserve that distinction in tests.

Do not add confirmation to existing `/new` or profile-switch shortcuts silently.
Use dialogs for genuinely new explicit actions or an optional settings/help UI.

### Multiline editing is an optional mode

The new editor can make longer `=` expressions and drafts easier to edit.
It should be a clearly opened editor with Enter=newline, an explicit Run/Apply
action and Escape=Cancel. The ordinary composer keeps Enter/Ctrl+Enter=send and
Space=insertion.

Reconcile limits before adoption: editor defaults8192 scalars/256 lines and now
supports explicit limits up to65536/4096, copied selection and bounded undo/redo;
the current composer and explicit-evaluation source allow4096 scalars.
Do not silently raise message/execution-source limits or auto-evaluate an opened
file. Only an explicit Run uses the user-only evaluation dispatcher.
Keep editable text/caret as model data if persistence is needed; reconstruct
views, gestures and callbacks. No live ports or file-picker authority in images.

## Architectural separation

The core and scorer remain UI-independent. `chat-state.lisp` owns bounded model
data/projection and explicit view/collection settings; its Markdown dependency
is parser-only. It imports neither evaluator/dispatcher nor widgets/painters.
`chat-actions.lisp` owns the existing explicit reset/clear, canonical choice,
command and USER-only evaluation procedures, moved without changing their
pipeline. It requires state and evaluation, but not a renderer/input owner.
`chat-model.lisp` is the quiet compatibility composition of both, preserving old
imports, procedures and record identity. It is not a “pure” evaluator-free entry:
state-only consumers explicitly require `app/chat-state.lisp` instead.
The event-driven loop/composer and the core/scorer/trace machinery are unchanged.

## Approved EDIT chrome and safe mode navigation

The user also explicitly approved a top-row main menu and bottom-row status bar.
Chat uses File/Exit, View/Why and VADER, Tools/Profile Author, Help/Controls.
F10 or Alt+F/V/T/H opens menus; arrows/Enter or primary clicks use the standard
menu dispatcher. Escape closes a foreground menu before acting on choice/chat.
Ordinary letters/Space/Enter remain composer input when menus are inactive.
Existing Ctrl+E/D/U/L/N and page/follow shortcuts close an active menu and then
use their existing dispatch (initial choices still retain their own precedence).
Menu/choice presses cancel on ownership changes; resize/recovery close menus.
No menu/update/render callback generates or scores a reply.

Deliberate chrome exceptions to earlier cell baselines: row0 and the last row
use EDIT gray/black chrome; full-view title moves to row1, safety subtitle to
the left of row2 in the original tranche. The later user-approved voice cleanup
removed that subtitle and shortened the idle notice; current exact composer
baseline is173 writes rather than202. Compact statistics keep their row1 priority and use the menu
caption when space permits. Chat body, separator, composer, VADER strips,
top-right mean/count and trace geometry/colors remain unchanged. Chat is not
wrapped in a stock window.

`eliza-chat-resume!` / `eliza-chat-run` and `wdos-lisp-teacher` retain unspecified
return contracts. Their outer workbench is ephemeral for that invocation.
For retained staging across calls/images, explicitly:

```lisp
(require "nlp/eliza/app/workbench.lisp")
(define work (make-eliza-workbench existing-chat))
(eliza-workbench-run! work #t)
```

The workbench stores only the supplied chat, up to8 owned copied stages keyed
by selected profile ID, and an informational mode. Changing profile ID selects
a separate stage; replacing an installed version does not silently rebase/drop
old staged edits. `eliza-workbench-stage` explicitly obtains/creates the current
stage. UI apps, menu state, callbacks, captures, screen/input receipts and preview
presentation are recreated and are not record fields. The workbench starts
fresh scopes on explicit run; restoring its data never auto-launches a mode.

Tools/Profile Author returns from chat's screen/input scopes BEFORE the existing
author `ui-run!` starts. Return to Chat/Escape unwinds authoring BEFORE reattaching
the same model. Author File includes Return to Chat and Exit workbench; Tools
shares existing Field/Rule/Preview/Validate/Install/Revert actions. Standalone
`eliza-author-run` still returns its stage and Escape closes it. Tall modals
temporarily hide the author menu through public APIs, preserving title/input
precedence; the existing author cancel-on-recovery policy is retained.

Editing never installs. Confirmed Install remains registry-only. If installation
replaces the live profile, chat is visibly gated as stale; there is no automatic
adoption/reset/reply. Explicit Reset clears history/counters but keeps the draft
and scalar caret, then reattaches the same model to the current installed profile.
The user can instead revisit Author or Exit with stale data retained. Existing
Ctrl+N and `/new` semantics outside this gate are unchanged.

## Recommended implementation order

1. **Baseline and separation:** record representative cells/glyphs/colors and
   paint/transport counts; remove transitive widget imports from model data.
2. **One radio prototype:** reuse group/gesture/viewport machinery with approved
   navigation/chrome, keeping ELIZA's choice data and submission pipeline.
3. **Damage and review:** preserve composer-only updates; repair only affected
   history/panel/overlay rectangles. Ignore irrelevant pointer motion.
4. **Pointer/wheel navigation:** map hits to stable message IDs, not visual row
   indexes. Use retained analysis for that message; preserve draft/follow-latest.
   Specify pixel/line/page wheel conversion and bounded steps before coding.
5. **Optional editor/help:** add only after input precedence and damage are
   proven. Consider a multiline Lisp/draft editor and read-only Markdown Help.
6. **Loop migration only if justified:** benchmark idle CPU, paint counts and
   key-to-visible response. Chat is event-driven; a frame-driven toolkit loop
   can increase idle work. A full migration is not the success criterion.

Keep the existing adapter available until measurable benefit, keyboard behavior,
cell/color parity and cleanup/image parity are demonstrated.

## Gates that remain open

- Broader physical/CPU/input-latency qualification beyond recorded Node cells,
  drawing batches and projection counts.
- Optional editor workflow/loop migration benefit decisions (both deferred).
- Broader native/platform review/input qualification beyond scoped fixtures.
- Current broad debugger continuation: recent synthetic raw-wait continuation
  reports `input-read-event: busy`, despite successful earlier/focused and
  user-reported practical runs. Do not hide it or mark the cleanup gate complete.
- Scoped human/native acceptance for new controls; previous screenshots do not
  certify future input/editor/file-I/O behavior.

No callbacks/ticks/review may generate replies or score data automatically.
User-requested `=` code remains deliberately full-power, separate from UI
rendering, opened file contents and profile choice data.

## 2026-12-18 bounded tranche

Implemented incrementally, not Phase26 completion:

- `console-ui/markdown-rows` is the original parser, moved without algorithm
  changes. `console-ui/markdown` remains the compatible painter entry. The
  ELIZA role shim imports only rows; `chat.lisp` explicitly imports painting.
  Both-VM cold-import tests prove painter/widget names are absent from the model.
  Core/VADER/response machinery is unchanged.
- At this historical first-tranche capture, standard radio was an explicit
  `(set! eliza-chat-standard-radio? #t)` opt-in and legacy was the default.
  Arrows/Home/End select immediately but never send; Enter/Space/primary
  release select, Tab moves to separate Choose/Cancel. No default selection.
  Standard focus/hover/press row colors replace the legacy `> ` marker only
  in the prototype: this deliberate appearance/arrow difference needs review.
  State, cancel, viewport, dispatch, damage and painting use public APIs.
- Scope-local projection/hit caches retain no image/model roots. Explicit
  history/width/explanation/trace/detail/selection changes invalidate rows.
  Offset changes rebuild visible stable-ID hits; composer edits reuse rows.
  Radio navigation repairs affected rows/buttons, not the history/panel.
- Primary press+matching release on retained analyzed-message rows opens the
  same read-only VADER detail as `/vader ID`; no scoring/generation. Drag-out,
  cancel/reflow/resize/recovery discard capture. Irrelevant motion paints
  nothing. `ui-native-event` performs CSS-to-cell conversion.
- Wheel is body-only and vertical:40 CSS pixels per row; native line=rows,
  page=body height; round nonzero magnitude up, cap four pages/event. Positive
  moves newer, negative older; zero offset follows latest. No residue,
  modifier-wheel interception, DPR multiplication or horizontal scrolling.

Packages1–4 remain gated: actions have not yet been extracted from the model;
full history/detail/uncover repaint remains the fallback; comprehensive
transport, compact/tiny visual baselines, latency, eviction/reflow gestures and
physical/native qualification are unfinished. No new profile/settings/help
dialog was selected; retained-analysis clicks are the selected read-only
control. Package5 editor is deferred; package6 retains the event-driven loop
because no measured benefit justifies migration. No clipboard API is called.

The preceding paragraph describes that historical first tranche, not the
subsequent extraction and bounded-review implementation below.

### Evidence and reproduction

Host: Linux, Node25.8.2, actual reference/compiled VMs, recording80×25 console
(640×300 CSS fixture). Not a physical browser/Tauri test.
Runtime SHA256 `2b5d6d242b1331e15a07998e9d4c0fb96bf52e2adbeb4837760ed9ae6df86515`;
compiler `49fa79273e84dd8d3dde02c14a8e799d42d732a056bf1188cdfb7fa808faf110`;
radio source `3af66e967fa113052d34f8451f4a7ac45d2050ce625d58bf9ae40ef25d9f8e59`.
These identify observed sources, not compatibility amid concurrent work.
Checkout heads at capture: lisp-wdos `453e5253af89d52df4b38f1540acb5a7ae24488e`,
wdos `c32f8e234823e0172cc7f2e154161b2341401843`, both with existing uncommitted
work. ELIZA chat source SHA256
`33c7f73b0cb8934f5d86cd3436ea9919c9287c9795b37a3eef5d827ccc997842`;
standard prototype `00fa7b5efa155385ac5b87035f55dd569478cdabe3475fd60b7b5c254bd01d4a`.

- Both-VM Phase26 contracts: cold model import, fixed original response,
  no-default/arrow/repeat/drag-out/cancelled-release radio behavior, wheel bounds
  and projection identity/invalidation pass.
- Composer edit:202 cell writes,0 full clears; exact header/history/separator
  glyph and foreground/background parity. Fixture key-to-ready22.5–25.8ms
  includes settling and is **not** physical input latency.
- Standard-radio arrow:152 cell writes,0 full clears,26.0–26.1ms fixture key-to-ready.
  Same retained selection under blur+focus full invalidation:4864 cell writes,
  2 full clears across the two recovery events (notice differs). These are
  instrumented `setConsoleCell` calls and separate clear counts, not worker
  transport counts, CPU paint time or physical latency.
- Scoped learning fixture passes CLI, fresh-VM images, initial menus, standard
  radio Choose/Cancel/draft/retained canonical history/recovery/reattach,
  Markdown syntax colors and explicit `=` frame-wait continue/abort with one
  effect. It **explicitly excludes** the raw-wait debugger-arithmetic case and
  cannot close the broad cleanup gate. Basic chat fixture independently passed
  raw-wait continue/abort and actual compiled stable-ID pointer/wheel review.
- Toolkit console-ui module:21 passed; Markdown focused subset:4 passed (both
  VMs). wdos typecheck and atlas check passed.
- PWA/manual focused paces:8 passed. Offline shell refreshed; atlas then site
  regenerated successfully. No compiler rebuild, personal app launch or publish.
- Final sequential run: full ELIZA exit0, then VADER exit0. ELIZA's2193 counted
  Lisp checks pass per actual evaluator, plus both-VM Phase26 contracts, CLI,
  console, authoring and fresh-VM images. The default full learning fixture
  passes teacher debugger arithmetic/continue/abort, retained radio selection,
  and single-effect explicit `=` continuation on this run.
  VADER passes4703 original checks (1145 upstream fixtures) and5832 trace checks
  per actual evaluator.
  Scope-specific mode may omit the known raw debugger case only with an
  explicit log; the default full runner never does. The earlier intermittent
  refusal's cause remains unknown: one clean run is not a runtime fix or
  universal recovery/physical certification.

Commands (from `/home/trey/projects/lisp-wdos`):

```sh
node -e "import('./tests/eliza/host/phase26-checks.mjs').then(m=>m.runPhase26Checks())"
node -e "import('./tests/eliza/host/learning-checks.mjs').then(m=>m.runLearningChecks({pure:false,recovery:false}))"
node tests/eliza/run-eliza-tests.mjs
node dev/nlp/run-vader-tests.mjs
```

Recovery boundary: interrupting a terminal event control cancels its owner and
removes matching Host in-flight entries (`Host.cancelConsoleEventRead`);
`ConsoleInput.cancel` rejects the pending promise, and terminal control maps
rejection to `busy`. The worker explicitly answers interrupted terminal
controls with `busy`. This locates the status, **not** the earlier teacher
debugger-evaluation/continue failure's root cause. Basic chat and the final full
teacher continue/abort checks passed; the earlier intermittent failure remains
unexplained. No runtime patch, FD reset, budget change, swallowed refusal or
scratch revert was made.

### Review/acceptance still required

Parent review found and corrected a prototype outer-focus damage gap: after
hovering an unrelated row, Tab/Shift+Tab now invalidate the group/overlay rather
than reusing only the last hover damage. The added regression
`tests/eliza/host/choice-focus-checks.mjs` is in the full runner. Its four checks
passed again independently: literal FG/BG assertions across68 selected-row cells,
no writes outside the overlay, no full clears, retained selection/draft/caret and
zero submitted messages. The subagent's post-fix full ELIZA→VADER run exited0.

Post-fix prototype SHA256:
`cf04f64dbedd31cb1b32a0dca04c93d893ea993bc14677b540979921f191a3f3`.
Regression SHA256:
`52d188233907c3dac9dee395a75ff4f6c388b8c33a6399040941fa6c8e38aa25`.
Earlier metrics/hashes above identify their earlier capture, not these bytes.
The reviewed local bundle builds with26 selected files /856241 bytes. No commit,
publication or physical acceptance was performed by this review.

The user has now approved arrow-selection and standard focus/hover colors as
the default. Native qualification remains separate. On a separately authorized isolated native fixture,
check initial no-selection/disabled Choose, arrow/Space/Enter selection without
submission, one Choose turn, Cancel preserving draft/caret, clipped long menus,
drag-out and blur cancelling held gestures, and resize/uncover without stale
cells. For review, click an older positive analyzed message after a newer
negative turn and verify its original wording/score, unchanged current mean/
count and retained draft; exercise wheel and all existing keyboard shortcuts.
Record platform/build/scale separately. This card is not evidence that those
physical checks ran and does not close the debugger continuation gate.

## Subsequent state/damage/review tranche

- State/actions extraction and compatibility are implemented as described above.
  Cold state imports leave evaluator/dispatcher/widgets unbound in both VMs and
  CLI. Explicit CLI `=` evaluation still executes once and stores formatted text.
- Projection keys compare history/trace identity and bounded scalar generations,
  never deep-walk mutable graphs. Public fresh-row scroll remains unchanged;
  adapter scroll reuses projection. Viewport hit keys additionally copy offset
  and geometry, refusing stale releases before repaint after reflow/eviction.
- Read-only review repairs only status/body/notice/footer, keeping composer,
  separator and mean/count panel intact. `eliza-chat-partial-review?` defaults#t;
  explicit#f retains the full painter. Submission/reset/profile/resize/recovery
  and menu/choice uncover still use full repair. Menu hover uses standard damage;
  unchanged active-menu motion does not redraw status/background.
- Zero/horizontal-only/modifier/outside wheel is ignored without projection.
  Finite huge deltas are bounded BEFORE page multiplication/exact conversion,
  preventing overflow; pixel/line/page remain40 CSS px/row, rows/body pages with
  four-page maximum. Boundary keyboard review is idle without drawing.
- `render-review-checks.mjs` captures source/host hashes before each actual VM and
  records raw glyph/FG/BG cells, full-clear visible cells, drawing batch payloads
  and control-call counts. Public color comparisons normalize only the documented
  native null-background alias to transparent RGBA; all explicit channels remain.
  It covers ordinary/compact/composer/strips/panel/why/VADER, ignored events,
  older retained evidence, drag/cancel/recovery/resize, stale unpainted reflow/
  eviction, huge wheel limits and explicit legacy opt-out.
- `workbench-checks.mjs` covers lazy imports, stage association, EDIT exceptions,
  keyboard/pointer navigation, two invocations, cancel/edit/isolated preview/
  install/stale gate/reset, live history/trace/rotation/scorer/draft/caret/review
  preservation, non-overlapping scope acquisitions, caller restoration, closed
  images, initial choices/modal precedence and facade return compatibility.

Development measurements after chrome (Linux Node25.8.2,80×25 recording console):
composer202 cell writes/0 clears/3 batches/178 payload bytes; ignored events
0 writes/0 clears/0 drawing batches (input/query control traffic remains).
VADER review1932 writes/0 clears/26 batches/1412 bytes versus full repair of the
same review1007 writes plus2000 visibly cleared cells/1 clear/34 batches/1887
bytes; only recovery notice differs, every other public cell agrees. These are
development captures, not CPU/physical-latency or universal native certification.
Final validation/source capture is recorded after the complete sequential run.

### Final sequential validation for this tranche

Full `node tests/eliza/run-eliza-tests.mjs` exited0, followed sequentially by
`node dev/nlp/run-vader-tests.mjs` exiting0. ELIZA's2193 counted Lisp checks pass
per actual evaluator, plus the new state/CLI, render/review, focus and workbench
fixtures and existing console/authoring/fresh-image gates. The default full
runner includes teacher debugger arithmetic/continue/abort and single-effect
explicit `=` continuation; no scoped recovery exclusion was used.
VADER remains4703 original checks (1145 upstream fixtures) plus5832 trace checks
per evaluator. wdos typecheck, package boundaries/docs links and diff checks pass.

Final source/host/transport/cell artifact:
`/tmp/opencode/eliza-phase26-cells-GZTMgk/evidence.json`.
Local exact-allowlist bundle:33 selected files /912088 bytes at
`/tmp/opencode/eliza-phase26-final-XlXmy2/app`; no publication or commit.
This replaces no historical capture above.

Current SHA256:

| Source | SHA256 |
| --- | --- |
| `app/chat.lisp` | `3ab144bc21325e9f18c3000025c15c7a5c5d9683b1765b8cd528d37a8d4bd729` |
| `app/chrome.lisp` | `051ecf365c3b98f4dd9621490d612f8fc600472f1043041413aaeea9832eb26c` |
| `app/workbench.lisp` | `6f4d2b9a7a57e078e41b25a775e942e5a6dcedbdf0571867c0e16e655169e3f2` |
| `app/chat-state.lisp` | `40fe230d33ccc5a4ebaa9cdbcec458206bd236c9f45d24eab061d7b87b5d911b` |
| `app/chat-actions.lisp` | `ff0a51867de46b87f539d860c07ac792c538a3795a14eb6488e62773ae3f0af4` |
| `tests/eliza/host/workbench-checks.mjs` | `2fbf0e6859eb190908f9af8ddcdfae8deb87aaf90594e724803e9473166f04b2` |
| `tests/eliza/host/render-review-checks.mjs` | `9afb6bbf11aa845ceb2ee771f11ce73a8fb821671701303ff53fa86850cc2ed4` |

Compact menus retain a short profile/version caption when the full title does
not fit; this preserves the existing `patterns v2` evidence without weakening
expectations. New author fixtures use actual frame/input ownership readiness,
not a surviving right-hand title or fixed sleeps, and explicitly omit native
chrome only for model-only injected CLI tests.

No optional editor/clipboard workflow or owning-loop migration was adopted.
The current toolkit editor supports selection/undo and separate explicit
TEXT/clipboard/file services; none of those imply ELIZA integration. Broader
native/CPU/latency qualification and the earlier intermittent debugger `busy`
cause remain open despite prior clean runs. No runtime/FD/scratch/budget fix
was made.

Parent integration review confirmed sequential Chat/Author/stale-gate owners and
the compatible unspecified-return chat facade. Active teacher/guide instructions
now name **Host+C** for page interruption (default Right Ctrl+C), while headless
CLI Ctrl+C/SIGINT stays cancellation. Historical acceptance descriptions retain
their original semantic-interrupt evidence; ELIZA adds no clipboard actions.
The reviewed local bundle has33 selected files /912171 bytes. No personal VM,
clipboard, commit or publication was operated by this review.

### Observable application preparation

The later startup tranche adds lightweight `app/loading.lisp` before the core
import in explicit `run-file` entry. It uses boot console/color/input procedures
only, a restoring console screen and one general key/resize/recovery owner.
Latest eight labels, clipped to current geometry, identify profile, VADER and UI
work; each label flushes and waits for a fresh frame before the work starts.
No fake percentage, timer or competing reader is introduced.

Escape cancels at stage boundaries, leaving completed imports cached. Errors
after preparation starts propagate without a retry. Preparation closes before
Chat/stream/panel acquisition; no progress enters history, VADER or tracing.
Quiet imports and CLI stay silent; `eliza-app-loading?` disables the panel.

`tests/eliza/host/loading-checks.mjs` observes production cold core/VADER module opens
in an isolated compiled worker and checks that real progress cells were delivered
first. It covers sequential preparation/Chat ownership, zero history/scoring,
Escape during blocked import, caller restoration, disabled single-call return
and failure cleanup without replay. These are executable recording-console
checks, not physical browser/Tauri rendering or faster-startup certification.
