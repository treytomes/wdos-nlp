# ELIZA library and application reference

Canonical implementations are grouped under `core/`, `app/`, `integrations/`,
`diagnostics/`, `profiles/` and optional `authoring/`; suites and demos live in `tests/` and `examples/`.
Short module names below refer to those implementations unless a full root path
is given. Import these files directly; root files only orchestrate app/tests/examples. For reload
instructions and the package map, see [README.md](../../nlp/eliza/README.md) and
[ARCHITECTURE.md](ARCHITECTURE.md).

Phase11's optional copied staging API and separate `console-ui` workbench are
documented in [AUTHORING.md](AUTHORING.md). `eliza-validate-profile` returns a
validated detached descriptor; `eliza-register-profile!` alone installs it.
Preview uses the shared engine in a fresh unscored snapshot, never changing
the registry or weakening public stale-session checks. Chat does not import it.

Phase16's optional [failure and repetition studies](FAILURES.md) add
`eliza-coverage-report`, `eliza-repetition-study`, `eliza-two-session-study` and
read-only `eliza-study-lines` in `experiments/failures.lisp`. They use isolated
unscored sessions; registered profiles or validated author drafts are explicit
inputs. Version1 traces add actual failure counts without changing reply policy.

The explicitly selectable `patterns` profile is an independently written,
data-only [Pattern Lab lesson](LESSONS.md). The standard initializer registers
it alongside Workshop/DOCTOR; default selection remains ORIGINAL. There is no
lesson-context adapter, grading, VADER-driven policy or new input/renderer.

A small, inspectable conversational toy written entirely in wdos Lisp.
It borrows the idea of ELIZA's DOCTOR-style keyword decomposition, reassembly,
pronoun reflection and delayed topic recall. **It is not a reproduction of the
historical script, a language model, a therapist or a source of medical advice.**
It matches patterns; it does not understand the conversation.

For a line-by-line learning route, a complete input-to-response trace, the rule
format, algorithm/state invariants and exercises, read [GUIDE.md](GUIDE.md).
Public and private helper procedures have inspectable wdos docstrings:

```lisp
(require "nlp/eliza/core/eliza.lisp")
(documentation 'eliza-reply)
(documentation '%eliza-match)
```

## Run

With this project mounted as `/home`, from the compiled wdos console:

```lisp
(run-file "nlp/eliza")
```

The directory entry selects `init.lisp`. Type `bye`, `goodbye`, `quit`, `exit`,
or `bye bye` as a complete utterance to return to the prompt. EOF also returns.
Mentioning those words inside a sentence does not quit. The page uses Host+C for
interruption; headless CLI Ctrl+C/SIGINT cancels. The stream library acquires no
keyboard/raw-input owner itself.

The native CLI works too. For this standalone nested-directory invocation, set
`eliza-app-vader?` to `#f` in `init.lisp`; enabled VADER needs a project-root
wrapper so its sibling folder is inside the CLI's scoped home:

```sh
printf 'Hello\nI feel worried\nMy mother worries me\nunrelated\nbye\n' \
  | node ../wdos/bin/wdos.mjs nlp/eliza
```

The CLI does not echo piped input; `YOU>` and `ELIZA>` are literal program prompts.
For a longer terminal conversation choose an explicit CLI `--timeout`; the
normal runner deadline still applies.

A finite, deterministic example needs no input:

```lisp
(run-file "nlp/eliza/example.lisp")
```

Loading or requiring any library/example/initializer is quiet and never starts
the conversation. Interactive execution is guarded by `main-module?`.

### Configure the directory app

Edit the startup constants at the top of `init.lisp`, then start with
`(run-file "nlp/eliza")`:

| Constant | Current setting | Effect |
| --- | --- | --- |
| `eliza-app-vader?` | `#t` | Enable optional VADER tracking |
| `eliza-app-panel?` | `#t` | Show the console stats panel when VADER is enabled |
| `eliza-app-clear?` | `#t` | Clear the console before starting; skipped on the CLI |
| `eliza-app-summary?` | `#t` | Print final mean/count after exit when VADER is enabled |
| `eliza-app-chat?` | `#t` | Use the restoring chat screen on the compiled console |
| `eliza-app-trace?` | `#t` | Capture the latest reply's bounded decision trace in chat mode |
| `eliza-app-profile` | `'original` | Select the registered conversation profile |

`'patterns` selects the four-unit Pattern Lab; `/profile patterns` selects and
resets it in an existing standard chat. Its command/fallback/return limitations
and fixed answer keys are in [LESSONS.md](LESSONS.md).

Set **`eliza-app-vader?` to `#t`** for the graphical sentiment-enabled app.
Set `eliza-app-panel?` to `#f` to track without a panel. The six switches must be
actual Booleans; the profile selector must be a symbol. They are ordinary `define` bindings treated as startup constants,
not immutable values or persistent user preferences. `run-file` executes their
definitions again, so edit the source rather than relying on prompt overrides.

The core library remains VADER-free. Turn VADER off for a standalone,
lexicon-free directory entry; your current enabled VADER/summary choices are
preserved in `init.lisp`.
Even with it enabled, `load`/`require` of `init.lisp` remains quiet and does not
load VADER or acquire the panel. The app creates a fresh session each run.
Panel/summary settings are ignored when tracking is disabled. Graphical panel
selection requires the updated wdos header API; dependency/startup errors are
reported rather than silently disabling requested tracking.

On the non-graphics CLI, an enabled app uses `eliza-run` without drawing;
`eliza-app-summary?` can expose its final stats. VADER still needs the sibling
`nlp/vader/` directory: use a root-level entry that runs `nlp/eliza` as described
under optional CLI use below. Direct CLI execution of the nested ELIZA directory
only mounts that directory, so it works with the default VADER-off configuration,
not an enabled sibling dependency. With chat enabled, non-graphics hosts still
use the plain responder; the chat mode does not acquire unsupported CLI input.

### Opt-in chat view

Set **`eliza-app-chat?` to `#t`** in `init.lisp`, then run:

```lisp
(run-file "nlp/eliza")
```

The compiled console now shows:

- A clear ELIZA/educational title and optional mean/count sentiment panel.
- Separate colored `You` and `ELIZA` headings, spaced turns and word wrapping
  within a maximum 72-cell content width.
- A bottom single-line composer with a CP437 separator and horizontal draft
  scrolling. Editing does not repaint/reflow the transcript on every key.
- Review of retained history, explicit reset/clear actions, and resize recovery
  without discarding the draft.
- When VADER is enabled, a color-coded analysis strip **after each user message**:
  positive/neutral/negative label, signed compound score and six-cell CP437
  meters for positive/neutral/negative proportions.

For example, `The book was good.` shows
`VADER [+] positive | compound +0.4404`, with approximately 49% positive,
51% neutral and 0% negative. The meters use atlas tiles 219 (solid block) and
176 (light shade). Percentages are independently rounded; they are not confidence
probabilities, mood estimates or medical assessments.

Each strip uses a **copied snapshot of that turn's already computed score**.
It does not call VADER again, modify totals or reuse the latest score for older
messages. Review/resize preserves the original snapshot. Unmeasured punctuation/
farewell input is explicitly labeled “not analyzed” when tracking was enabled;
with VADER disabled no strip is added. The per-message strips follow the VADER
setting independently of the optional top-right panel setting.

`(eliza-chat-message-scores chat index)` queries copied score fields for a retained
message; indices are zero-based in `eliza-chat-history`. Assistant/error/unscored
messages return `#f`. The existing history getter still returns `(role text)`
entries. Score snapshots still contain only four numeric fields. VADER-enabled
graphical chat additionally collects bounded version-1 evidence attached to each
analyzed message. `eliza-chat-message-id`, `eliza-chat-message-analysis` and
`eliza-chat-analysis-lines` query copied retained data without rescoring.
`eliza-chat-set-sentiment-detail! chat #t/#f` explicitly enables future collection/
clears detail while preserving scores. See [VADER wording analysis](VADER-ANALYSIS.md)
for bounds, ownership, failure/image behavior and independent arithmetic.

| Action | Keyboard / command |
| --- | --- |
| Send | Enter or Ctrl+Enter; repeats do not send again |
| Edit draft | Left/Right, Home/End, Backspace/Delete |
| Clear draft | Ctrl+U |
| Review older/newer rows | PageUp/PageDown |
| Follow latest / oldest retained rows | Ctrl+End / Ctrl+Home |
| New conversation: reset session, stats, history and draft | Ctrl+N or `/new` |
| Clear **view history only**, preserving topics/stats/rotation | Ctrl+L or `/clear` |
| List/select profiles; selection explicitly resets the conversation | `/profile` / `/profile NAME` |
| Toggle latest reply's explanation, when tracing is enabled | Ctrl+E or `/why` |
| Expand/collapse selected/latest VADER wording analysis | Ctrl+D or `/vader` |
| Select older/newer retained analyzed message | Ctrl+Shift+D / Ctrl+Alt+D |
| Select a displayed stable sentiment-detail ID | `/vader ID` |
| Return to REPL | Escape, `/quit`, or an ordinary complete ELIZA farewell |

The view takes an **explicit restoring console-screen scope**. It temporarily
redraws the screen, then restores the prior REPL cells, caret and style on
exit/unwind, including clipped backing after resize. It does not clear the
prior REPL before saving it; `eliza-app-clear?` applies to the older stream modes,
not this view. Optional final summaries print after the old screen is restored.
Other program layers are only hidden during the scope, never reset.

UI history is separate from ELIZA's eight-topic memory and VADER's aggregate.
It retains at most **64 messages / 32768 scalar characters**, dropping oldest
messages with a visible counter. Each stored message is capped at 8192 scalars
with an ellipsis if necessary. History/draft getters return copies. Sending
returns to follow-latest; reviewing is a visual-row offset from the tail, clamped
after reflow, not a semantic bookmark. Clearing is logical, not secure erasure.

Only complete replies from the unchanged rule engine are displayed—no simulated
LLM streaming or reasoning. The view uses the existing **single general key/
pointer/wheel/resize/recovery owner**, not `read-line` plus a competing keyboard listener.
Resize/focus recovery keeps the draft. Host+C uses the ordinary compiled debugger:
continue retains the draft/scope, abort restores the prior screen.

This first version is single-line and has no selection, multiline editing,
native TEXT/IME or paste integration. Do not expect browser clipboard shortcuts
to insert text in this raw-key composer. Original input is scored unchanged;
display normalizes control characters and folds unsupported Unicode to `?`.
Long words hard-wrap without dropping stored text. Under 12×6 cells the view
hides its contents and asks for a larger window; compact views clip labels.
The screen snapshot requires at most 65536 backing cells.

Direct use without VADER:

```lisp
(require "nlp/eliza/app/chat.lisp")
(eliza-chat-run)
```

To show stats with a supplied session, explicitly require `panel.lisp`, enable
that session, then call `(eliza-chat-run session #t)`. The view never enables
tracking implicitly. `(run-file "nlp/eliza/examples/chat.lisp")` is a finite,
VADER-free compiled-console example. `chat-tests.lisp` is pure/CLI-testable.

Both evaluators pass model and finite-render checks. The **live UI is supported
and headlessly tested on the compiled console**, not the reference evaluator's
indefinitely suspended datum replay. Physical/native input, paint, resize and
cleanup acceptance remain open. Close this transient screen before image
operations; UI/image reattachment is not supported.

### Explain the actual reply decision

Set **`eliza-app-trace?` to `#t`** with chat mode enabled. After a reply,
Ctrl+E or `/why` opens its explanation; PageUp/PageDown review it and Ctrl+E
returns to the conversation. Ctrl+E retains an unsent draft. These are actual
rule-engine observations, **not LLM reasoning**. No trace is fabricated before
a successful reply, after a rejected turn or while tracing is off.

The why view uses compact section headings and **pretty-printed Lisp data**
instead of long positional tuples. Matched rules show named `rule`, `priority`,
`clause`, `pattern` and `captures` fields; rotation/reflection/topic sections
likewise name their values. Forms stay flat when they fit and use hanging
indentation otherwise. Bookkeeping counts/scoring stay compact.

Trace code is syntax-colored: strings green, numbers magenta, symbols cyan,
Booleans/character literals yellow, parentheses light gray and line comments
muted. Escapes and strings spanning display wraps retain their colors. This
lightweight, trace-focused lexer does **not** read/evaluate Lisp, query the VM
per token, or reuse trusted REPL prompt highlighting.

The optional library is independently usable, including on the CLI:

```lisp
(require "nlp/eliza/diagnostics/trace.lisp")
(define session (make-eliza))
(define result (eliza-reply/trace session "I feel sad"))
(cdr (assq 'reply result))
; => "Why do you feel sad?"
(cdr (assq 'rule (cdr (assq 'trace result))))
; => feel
```

`eliza-reply/trace` runs the same engine pass as `eliza-reply`, not another
responder call. Its result contains the full reply and version-1 trace data:
normalized clauses, matches/rejected required captures, selected/lost candidates,
rotation, actual reflected insertions/templates, topic queue/deduplication/
eviction/recall and the final rule/memory/fallback/blank/quit route.
Clause/capture references are one-based; response indices are zero-based.
Optional scoring is observed as staged/committed, never performed again.

| Optional procedure | Contract |
| --- | --- |
| `(eliza-reply/trace session text)` | Return `((reply . string) (trace . data))`, with ordinary reply/session effects |
| `(eliza-trace-copy trace)` | Copy a returned trace, including strings; no replay |
| `(eliza-trace-lines trace)` | Fresh readable lines; no-match records are grouped for readability |
| `(eliza-trace-pretty value width)` | Bounded, indented display lines for copied plain data |
| `(eliza-trace-syntax text)` | Scalar `(start end kind)` color spans; no execution |
| `(eliza-trace-rows trace width)` | Sectioned `(role text [spans])` rows used by the chat view |
| `(eliza-chat-set-tracing! chat boolean)` | Require `trace.lisp` first; enable future captures or disable/clear |
| `(eliza-chat-trace chat)` | Copied latest reply trace, or `#f` |

The trace has at most **128 events, 16384 copied string scalars, 4096 copied
data nodes and nesting depth 8**, plus fixed schema/event wrappers. Truncation
and omitted-event counts are explicit; the full reply and compact final
decision remain available. The ELIZA session retains no trace; chat retains
only its latest trace, not one per historical message. View clear, new/reset,
disable or a rejected reply removes it. Sending a new turn replaces it.
Pretty code blocks are additionally bounded to 96 rows / fewer than 8192 display
characters, with explicit clipping; the whole styled view is capped at 2048 rows.
Long atoms can wrap visually and clipped display text is not promised as
round-trip source. The original structured trace is unchanged.

Trace data can contain normalized user text and previously remembered topics.
It holds no procedures, ports, display handles or session authority; there is
no automatic persistence or transmission. Input/scoring errors still throw
without a partial result. Phase 3 now validates script installation separately;
tracing is not the validator and unsupported tampering with private active data
remains outside those guarantees.

Use `(run-file "nlp/eliza/examples/trace.lisp")` for a finite walkthrough and
`trace-tests.lisp` for the API/parity suite. Since this feature changes the core
responder definitions, use fresh library/VM definitions rather than cached
`require` calls. Reloading record libraries invalidates old session/model types;
finish the current chat first and do not reuse old instances after reload.
The trace flag is ignored by plain stream/CLI app mode; call the trace API
explicitly there.

Use [TRACE-ACCEPTANCE.md](TRACE-ACCEPTANCE.md) for the remaining physical/native
visibility, draft, count, resize and debugger/cleanup checks.

### Validate and install trusted scripts

`eliza.lisp` now loads `validation.lisp` and installs a **deeply copied, validated
snapshot** of the source tables once. The engine reads that snapshot, not mutable
source/caller tables. Default replies remain unchanged.

```lisp
(require "nlp/eliza/core/eliza.lisp")
(define session (make-eliza))
; After editing the declarative source:
(load "nlp/eliza/profiles/original.lisp")
(eliza-validate-script)       ; #t or an actionable diagnostic; no installation
(eliza-install-script!)      ; validates/copies all five source tables atomically
(eliza-reset! session)       ; explicitly adopt it and clear old conversation state
```

| Procedure | Contract |
| --- | --- |
| `(eliza-validate-script)` | Validate the staging tables from `profiles/original.lisp`; no effects |
| `(eliza-validate-script rules groups fallbacks [contractions reflections])` | Validate explicit data; omitted maps use source defaults |
| `(eliza-install-script! [rules groups fallbacks [contractions reflections]])` | Validate the whole script, copy it and replace active policy; unspecified |

Validation checks six-field rule vectors with optional seventh topic id, unique symbol ids (`fallback` is
reserved), finite numeric priorities, whole-word literals, exact `(@ group)`
references, bounded memoized interior wildcards, required captures and every numbered
template placeholder. It rejects dotted/cyclic/oversized lists, wrong types,
empty response lists, unsupported atoms and NUL strings before installation.
Contraction/reflection tables are also checked. Repeated words within a synonym
group are harmless; duplicate group ids/map keys are not.

Bounds: **1–64 rules, up to 64 groups, 128 words per group/map entries,
32 pattern atoms/required captures, 16 response templates, 64 parts per template,
4096 scalars per string and 65536 total string scalars**. Priorities are finite
real values in −1000000..1000000. Only leading/trailing wildcards are supported.
This is a bounded trusted data format, not a general pattern engine or macro API.

Failed installation leaves the active snapshot, response choices, topic memory
and statistics unchanged, without calling VADER. Successful installation
intentionally makes **ORIGINAL sessions stale**, even for identical data.
Reply/trace calls refuse a stale session before normalization/scoring/effects.
Use `eliza-reset!` or `make-eliza`; nothing silently resets or migrates counters.
Reset clears old topics/stats/choices while retaining the tracking choice.

Source-table and caller-data mutation cannot change an installed snapshot.
Changing/loading `profiles/original.lisp` only stages data until installation.
The former `core/rules.lisp` path forwards to that data file. Do not mutate
private active descriptors/accessors; this is not a hostile-code VM sandbox.
The compatibility API updates ORIGINAL; separately registered profiles remain
independent, as described below.
Fresh library/VM definitions are required after the session-record change;
old instances from earlier definitions must not be reused.

### Swappable conversation profiles

ELIZA is one engine with explicitly selected, declarative profiles—not genuine
personalities or an LLM. **`original` remains the default**, preserving the current
script, greeting, farewell, bounds and deterministic replies. The `workshop`
profile is newly written planning/learning response data, not DOCTOR text or advice.

The initializer quietly registers the bundled workshop data only when explicitly
starting the app. Select `'workshop` in `eliza-app-profile`, or in chat use
`/profile` to list names and **`/profile workshop`** to switch. Switching resets
session choices/topics/statistics, UI history and draft; tracking/tracing choices
are retained. `/new` refreshes the same selected profile, not ORIGINAL.
Unknown names retain the draft and change no session state. Profile names are
case-sensitive; no user-supplied name is interned as a new symbol or guessed as a
filename to load.

Library use is independent of the application:

```lisp
(require "nlp/eliza/core/eliza.lisp")
(require "nlp/eliza/profiles/workshop.lisp") ; data registration only, no input
(define original-session (make-eliza))
(define workshop-session (make-eliza 'workshop))
(eliza-reply original-session "Hello")
; => "Hello. What would you like to discuss?"
(eliza-reply workshop-session "Hello")
; => "Choose a project you would like to move forward."
(eliza-reset! original-session 'workshop) ; explicit switch-and-reset
```

| API | Contract |
| --- | --- |
| `(eliza-profile id)` / `(eliza-profile-ids)` | Current descriptor / copied registered names; no implicit loading |
| `(eliza-profile? value)` | Recognize a canonical descriptor |
| `(eliza-profile-id profile)` / `(eliza-profile-version profile)` | Read identity/version |
| `(eliza-profile-settings profile)` | Deep-copied declarative data, not mutable registry authority |
| `(eliza-register-profile! data)` | Validate/copy/register a profile; return its descriptor |
| `(make-eliza [profile])` | Bind a new independent session; default ORIGINAL |
| `(eliza-session-profile session)` | Selected descriptor |
| `(eliza-reset! session [profile])` | Refresh the same profile, or explicitly switch-and-reset |
| `(eliza-response text [profile])`, `(eliza-reflect text [profile])`, `(eliza-quit? text [profile])` | Explicit one-shot/pure selection; default ORIGINAL |

Profile data is an alist with `api` (exact 1), symbol `id`, positive exact
`version`, `description`, `provenance`, all five script tables (`rules`, `groups`,
`fallbacks`, `contractions`, `reflections`), `memory-policy`, `greeting`, `farewell`,
`quit-commands`, `requires` and optional `blank-response`. See `profiles/workshop.lisp` for
an example. Script data uses Phase 3 validation and deep copies; metadata,
requirements and normalized whole-command quit lists are validated too.

Supported memory policies are **`fifo` and `none`**. NONE disables collection/
recall even if rule data contains memory templates. Supported requirement names
are `literal`, `wildcard`, `synonym`, `rotation`, `fifo`, `contractions`, `reflection`,
`decomposition`, `delegation`, `periodic-recall`.
Optional `recall-policy` is `immediate` (default) or `periodic-4`.
Unknown capabilities/policies fail before registration; NEWKEY, PRE,
historical-hash memory, macros and arbitrary callbacks are not implemented.
See [POLICY.md](POLICY.md) for ranking, captures, link counters/limits and
accepted-turn timing; [DOCTOR.md](DOCTOR.md) documents the opt-in historical profile.

The registry holds at most 16 ids including ORIGINAL. That id is reserved:
`eliza-install-script!` remains the compatibility way to update its script and
revision. A named profile replacement requires a **strictly increasing version**
and makes only sessions of that profile stale. Obtain its current descriptor and
reset explicitly; old descriptors cannot create new sessions. Registration
failure changes nothing. `require` is cached; re-registering a source file with
the same version is intentionally refused rather than silently replacing it.

Sessions use their own snapshot for matching, groups, contraction normalization,
reflection, quit commands, blank/farewell messages and memory policy. The engine
does **not** temporarily swap global tables. Counters/topics/optional VADER data
remain session-local; VADER still analyzes original user input independently.
Trace data includes profile id/version, and the chat title shows selected
nondefault profiles. Canonical profile records are data, not native UI resources;
broader profile/image restoration and physical profile-switch acceptance remain
unverified.

## Library API

```lisp
(require "nlp/eliza/core/eliza.lisp")
(define session (make-eliza))

(eliza-reply session "I feel worried about my future.")
; => "Why do you feel worried about your future?"
(eliza-reply session "I feel worried about my future.")
; => "When do you feel worried about your future?"

(eliza-response "My mother worries me")
; => "Tell me more about your family."
(eliza-reflect "I am here with you")
; => "you are here with me"
```

| Procedure | Meaning |
| --- | --- |
| `(make-eliza)` | Independent session with fresh response counters and empty memory |
| `(eliza-session? value)` | Recognize this library's canonical session type |
| `(eliza-reply session text)` | Return one response; update only that session |
| `(eliza-response text)` | First response using a new session each time |
| `(eliza-reflect text)` | Pure normalized pronoun reflection |
| `(eliza-reset! session)` | Clear response rotation, topics and optional statistics; retain tracking choice |
| `(eliza-memory-count session)` | Number of queued topics, 0–8 |
| `(eliza-quit? text)` | Recognize a whole normalized quit command |
| `(eliza-run [session])` | Explicit interactive loop, fresh session by default |

Sessions rotate each rule's responses deterministically, without randomness,
so tests and example conversations are reproducible. Different sessions cannot
consume one another's counters or memory. A direct farewell reply does not reset
caller-owned state; the interactive loop simply returns.

## Optional offline sentiment statistics

Ordinary `eliza.lisp`, `init.lisp`, `tests.lisp` and `example.lisp` remain
VADER-free. Explicitly load the integration, with the whole `nlp/vader/` sibling
folder available:

```lisp
(require "nlp/eliza/integrations/sentiment.lisp")
(define session (make-eliza))
(eliza-enable-sentiment! session)
(eliza-reply session "The book was good.")
(eliza-sentiment-summary session)
; => "Mean compound: +0.4404 | Turns: 1"
(eliza-sentiment-stats session)
; => ((enabled? . #t) (turns . 1) (compound-sum . 1101/2500)
;     (mean-compound . 1101/2500) (positive . 1) (neutral . 0)
;     (negative . 0) (latest (neg . 0.0) (neu . 0.508)
;                              (pos . 0.492) (compound . 0.4404)))
```

| Optional procedure | Contract |
| --- | --- |
| `(eliza-enable-sentiment! session)` | Enable future scoring; repeated enabling retains accumulated data |
| `(eliza-disable-sentiment! session)` | Stop scoring; retain queryable data, never backfill skipped turns |
| `(eliza-sentiment-stats session)` | Fresh alist, including copied latest score pairs |
| `(eliza-sentiment-summary session)` | Plain summary string; no drawing or input |

VADER analyzes **original user text**, not normalized captures or ELIZA's replies.
Only successful nonblank/nonquit turns count; rejected input and EOF do not.
Classification uses compound ≥ +0.05 / ≤ −0.05, otherwise neutral.
The compound sum is an exact accumulator of VADER's four-decimal compounds;
mean is sum/count with **equal weight per turn**, not per word or sentence.
Before any analyzed turn, mean/latest are `#f`, displayed as `n/a`, not neutral.
Scores are staged before any ELIZA state changes and committed after reply
construction succeeds. A scoring failure rejects that turn before choices or
memory advance; do not replay a successful reply to recover statistics.
Invalid script installation is atomic; private-internal tampering is unsupported.

`eliza-reset!` clears statistics as well as choices/topics while retaining whether
tracking is enabled. Disable/re-enable preserves the accumulator. Separate
sessions never share statistics. Profile switching uses this explicit reset hook,
not silent migration of old aggregate data. No transcript, filesystem writes or
automatic persistence is added by sentiment tracking.
These descriptive scores are not mood, health, progress or confidence measures;
see [GUIDE.md](GUIDE.md#9-optional-sentiment-analysis-and-console-ownership).

The finite statistics example is `(run-file "nlp/eliza/examples/sentiment.lisp")`.
The CLI mounts **only the entry's parent directory** as `/home`: invoking that
nested file directly cannot access sibling VADER. For optional CLI use, put a
small entry file at the project root containing
`(run-file "nlp/eliza/examples/sentiment.lisp")` and run that root-level file.
The test adapter stages an isolated package-root fixture to verify this path.
Do not copy lexicons into ELIZA or bypass the CLI's scoped mount.

### Persistent top-right console panel (physical acceptance pending)

From the **compiled page/Tauri console**, not the non-graphics CLI:

```lisp
(require "nlp/eliza/app/panel.lisp")
(eliza-panel-run) ; explicitly enables tracking in a fresh session
; Or finite, no input:
(run-file "nlp/eliza/examples/panel.lisp")
```

This is a console-API renderer, not a window manager or DOM widget. It uses
wdos's **scoped five-row console header**, refusing an existing reservation.
The 28×4 single-line CP437 border with padded `Mean compound` and `Turns` is drawn directly
on console layer 3, one cell from top/right; minimum is 30×6 cells.
It therefore **stays visible while typing**. Stream output, scrolling and the
normal line editor stay below the header without disabling overlay suppression.

The Host saves the covered header cells and restores them on close, including
clipped backing after resize. The remaining transcript and selected style are
preserved; acquiring the panel moves a caret below the header if necessary.
The loop keeps the panel visible during output/input, flushes completed updates
and re-queries cell geometry at safe boundaries. On tiny consoles it hides the
panel and leaves at least one input row. It does not repaint mid-read on resize;
the cancelled read/next safe boundary reanchors it. See the wdos manual's
“Scoped top console headers” for extreme-shrink restoration semantics.

**Requires a rebuilt/current wdos runtime and host** providing
`console-reserve-top!`, `console-release-top!` and `console-reserved-top`.
Older hosts/runtimes must be updated together. No program layer or additional
input reader is acquired. Close panels before image operations. Explicit UI/image
reattachment passes headless checks and the user's Tauri walkthrough; see
[acceptance](ACCEPTANCE.md) for the recorded local scope and untested setups.

The border uses the tiles listed in `data-table.lisp`: horizontal 196,
vertical 179, and corners 218/191/192/217. These are **atlas glyph indices**,
not Unicode box-drawing code points; no general table-printer dependency is
needed. The user confirmed visibility, resize, interruption and cleanup during
the guided Tauri walkthrough; recording-context checks remain separate evidence.

For a caller-managed finite console scope: `make-eliza-panel`,
`eliza-panel-update! panel session` (returns drawn `#t` or hidden `#f`),
`eliza-panel-hide! panel`, and idempotent `eliza-panel-close! panel`.
Update at a safe boundary and close with `dynamic-wind`; hiding before stream
output is no longer necessary. The reserved header belongs to the panel while
active; other code must not deliberately draw there or release its reservation.
`eliza-panel-layout` and `eliza-panel-lines` are pure and CLI-testable.

Finite renderer updates pass both evaluators' actual-console headless fixtures.
The suspended interactive loop/multi-frame example are supported on the compiled
evaluator only: reference replay can re-enter resource acquisition and exhaust
its bounded journal. Use ordinary `eliza-run` plus statistics on reference.
The user subsequently reported Tauri visibility, resize while typing and
interruption cleanup passing. Other browsers/builds/platforms remain unverified;
headless checks alone do not certify physical behavior.

## How it works

1. Lowercase input, normalize common straight/curly-apostrophe contractions, and
   separate clauses at `.`, `!`, `?`, `;` and line breaks. Other punctuation
   separates words. Original input strings are not mutated.
2. Match literal word sequences and synonym groups against complete clauses.
   `*` captures any number of words; `(@ family)` matches a whole family word,
   not substrings such as `motherboard`. Wildcards try the shortest leading
   prefix first; a final wildcard consumes the remainder.
3. Choose the highest matching priority across all clauses, breaking ties by
   declaration order. Computer, greeting, explanation, family, dream and
   first-person patterns are examples; this is deliberate script policy,
   not a probabilistic interpretation.
4. Reassemble a response from literal strings and numbered captures. Reflection
   is simultaneous and uses original neighboring words for simple
   `I am`/`you are`, `I was`/`you were` and subject/object `you` heuristics.
   It is not a full grammar parser and can produce awkward sentences.
5. Remember the first matching `my ...` topic even when another keyword wins.
   An unmatched later input recalls the oldest topic before generic fallback.
   Duplicate normalized memories are suppressed; the ninth topic evicts the oldest.

`profiles/original.lisp` isolates the base metadata and declarative English
response data. Template integers
select one-based captures; user input is **never** read or evaluated as Lisp.
No generated answer is used as a factual, diagnostic or accuracy claim.

## Bounds and privacy

Input is limited to 4096 Unicode scalar characters, 128 words after contraction
expansion, and 32 nonempty clauses. Invalid input is rejected before changing
session state; the interactive loop reports the error and accepts another line.
Interior/adjacent wildcards use bounded memoized suffix search, not exponential
backtracking. Counter values wrap within each fixed response list.

The core retains only up to eight normalized topic strings, not a transcript.
The explicitly selected chat view additionally retains bounded UI history as
described above; it is not shared with the core or saved automatically.
There is no networking, telemetry, filesystem write or automatic persistence.
Explicit wdos image saving can capture reachable session data; this module does
not promise encryption or retention outside the normal VM/image rules.
Unicode letters are preserved by the pure API, but the page console's CP437 font
and line-input limitations still apply.

No WordNet, POS model, Snowball, Python, JavaScript NLP tooling or download is
needed. Core dependencies are ordinary wdos Lisp primitives. Only explicitly
requiring `sentiment.lisp` loads bundled VADER and its offline lexicons.

## Explicit retained-model/image reattachment

`(eliza-chat-resume! chat [show-stats?])` reopens an existing model with fresh
screen/general-input scopes. It retains session, history, draft, review, trace
and sentiment choices; it does not reset or score. It reflows to current cell
geometry and restores the **current caller's** screen on exit.

Validate the model/current profile and optional Boolean before acquiring
ownership. Stale sessions require explicit `eliza-chat-new!`. Require the
optional panel/sentiment adapter before requesting stats. The previous view
must already have returned.

At an idle compiled REPL, after closing every screen/input/header scope, an
explicit image may save the model/session. Fresh-VM tests verify canonical
record identity, shared profile/session references, counters, recall, VADER
closure, history/draft and trace data. Images do **not** save old screen contents
or resume live ownership. Reattach explicitly after restoring; create a new panel
rather than reusing a closed receipt. Images contain conversation data and are
not encrypted. No automatic saving was added.

The headless console fixture verifies fresh/repeated attach, resize and cleanup;
[ACCEPTANCE.md](ACCEPTANCE.md) contains the separate human/native checks.
Indefinite reference graphical replay remains unsupported.

## Tests

Language-level tests are Lisp and hand-authored:

```lisp
(run-file "tests/eliza/tests.lisp")
```

Optional host validation runs both evaluators and actual compiled CLI stdin:

```sh
node tests/eliza/run-eliza-tests.mjs
node tests/eliza/host/panel-checks.mjs
node tests/eliza/host/chat-checks.mjs
node tests/eliza/host/image-checks.mjs
```

Checks cover decomposition captures, synonym boundaries, keyword precedence,
contractions, reflection, response rotation, memory FIFO/eviction/deduplication,
session isolation/reset, complete quit commands, input bounds and preservation.
They also verify quiet/cached require, guarded examples, file-backed dialogues,
CLI EOF/quit and recovery from oversized input. No synthetic check claims
physical keyboard or native UI certification.
The adapter also runs the separate 156-check `sentiment-tests.lisp` suite in both
evaluators and the package-root CLI, plus actual-console headless panel checks.
The unchanged 138-check core baseline still runs without VADER.
The 85-check `chat-tests.lisp` suite covers the VADER-free model/layout in both
evaluators and CLI; actual-console fixtures cover finite rendering/restoration
in both and live compiled editing, review, resize, recovery, reset and debugger
continue/abort. These are headless integration checks, not physical acceptance.
The 173-check `trace-tests.lisp` suite verifies single-pass replies/state parity,
real capture/priority/memory/rotation observations, bounds, copies and the latest
chat explanation. Compiled actual-console fixtures additionally exercise the
trace-enabled initializer, Ctrl+E and `/why` without scoring or rotation changes.
It also verifies pretty layout, scalar syntax spans, escaped/comment-like strings,
character literals, continued string colors and display bounds. Actual-console
fixtures check named fields and literal string/number foreground colors.
The 80-check `validation-tests.lisp` suite adds complete-script schema/bounds,
cyclic data, atomic installation, deep copies and stale/reset behavior. It runs
in both evaluators and the CLI; real VADER checks cover refusal before scoring.
The 69-check `profile-tests.lisp` suite covers declarative metadata, selection,
version replacement, profile-specific normalization/reflection/quits/memory,
independent sessions and explicit switches. Original/workshop file-backed
dialogues and compiled native CLI paths are checked; actual-console headless
fixtures also exercise `/profile workshop`, `/new` and the `done` farewell.

## Background

Inspired by Joseph Weizenbaum's 1960s ELIZA work and the DOCTOR conversational
style. ELIZA is the engine, DOCTOR a script, and MAD-SLIP the original
implementation environment—not another conversational personality.

See [HISTORY.md](HISTORY.md) for pinned historical sources, per-artifact reuse
evidence and our intentional differences; [BASELINE.md](BASELINE.md) preserves
our default script's regression contract. The rules here are newly written;
historical script/file compatibility is not claimed.
[Completed milestones](STATUS.md) record the independently implemented
improvements and optional profiles, not a blanket port of Cosell's edition.
## Teacher composition

Raw leading `=` invokes the explicit USER-only parser/evaluator in
`app/evaluate.lisp`; ordinary/profile/choice source dispatch still never evaluates
code. Results use standard pretty text/rows, not Markdown or responder machinery.
See [EVALUATION.md](EVALUATION.md). Reusable Markdown now lives in standard
`console-ui/markdown`; ELIZA's adapter only translates row roles and paints through
`ui-write-markdown-row!`.

Structured `(choice title options [text])` reply alternatives are validated
alongside ordinary templates. `eliza-choice-offer`, `eliza-choice-input` and
`eliza-dismiss-choice!` expose bounded copied data/receipt checks; chat's
`eliza-chat-choose!` submits once through normal machinery and preserves the
composer. See [CHOICES.md](CHOICES.md) for the generic contract and profile review.

Optional `(initial-choice . rule-id)` seeds that rule's first choice on session
construction/reset, without matching/scoring/rotation/history. It is copied and
validated with profile settings and is available through human authoring.
The teachers opt in; ordinary profiles default to no initial offer.

`app/markdown.lisp` exports `(eliza-markdown-rows text width)` returning fresh
`(role text [spans])` display rows. `chat-model.lisp` applies it to both user and
assistant source messages. The existing plain `eliza-chat-wrap` API is unchanged.
Shared `diagnostics/syntax.lisp` preserves `eliza-trace-syntax` and exports its
`eliza-lisp-syntax` alias. See [MARKDOWN.md](MARKDOWN.md) for limits and colors.

Version2 `patterns` and `wdos-lisp` also accept exact `activity UNIT` and
`route free/guided/hints` text requests through normal reply/trace machinery.
See [TEACHER-ACTIVITIES.md](TEACHER-ACTIVITIES.md). No new API, route-state record,
grading or UI reader is introduced. `wdos-lisp` has64 rules; further additions
must consolidate/replace within the existing quota.

Quietly require `app/teacher.lisp`, then `(define teacher (make-wdos-lisp-teacher))`
and `(wdos-lisp-teacher teacher)` in full compiled wdos. Factory: fresh
`wdos-lisp` session/model, tracing on, VADER off, no view/input started.
Runner: existing `eliza-chat-resume!` with aggregate panel off, no reset/rescore.
Escape/abort release the view; the explicit model survives for reopening.
See [WDOS-LISP.md](WDOS-LISP.md) for scope and debugger cautions.
