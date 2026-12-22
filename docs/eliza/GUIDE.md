# Learning from this ELIZA

This project is deliberately small enough to read from beginning to end.
It demonstrates a **symbolic, stateful program**, not a trained language model.
Every reply can be traced to a literal template and a few explicit decisions.
Read [README.md](../../nlp/eliza/README.md) first for execution commands and limitations.
Implementation paths are now grouped by concern; see
[ARCHITECTURE.md](ARCHITECTURE.md) and [REFERENCE.md](REFERENCE.md).
For historical context and version-specific comparisons, see
[HISTORY.md](HISTORY.md). Our hand-authored default-script regression contract
is recorded in [BASELINE.md](BASELINE.md), not a historical compatibility oracle.

For actual per-message VADER calculations, older-message Ctrl+D navigation,
worked arithmetic and limitation exercises, see
[VADER wording analysis](VADER-ANALYSIS.md). Ctrl+E still explains ELIZA's reply.

For human-authored policy edits, failed validation, isolated previews, explicit
version installation and separate stale-session reset, see
[Human profile authoring](AUTHORING.md). Its optional workbench is not a chat
migration or autonomous learning feature.

For a finite student-chosen learning route through real captures, ordering,
reflection and rotation, use [Pattern Lab](LESSONS.md) (`/profile patterns`).
Its facts, demonstrations, practice prompts, hints and fixed answer keys are
explicitly labeled; keyword matching is not grading or understanding.

## 1. Read the files in this order

| File | Question it answers |
| --- | --- |
| `profiles/original.lisp` | What is the complete base policy: metadata, phrases, maps and replies? |
| `core/matcher.lisp` | How is text turned into words, matched, and reflected? |
| `core/eliza.lisp` | Which match wins, and what changes between turns? |
| `app/stream.lisp` | How are ordinary ports used for interactive/CLI dialogue? |
| `examples/conversation.lisp` | What does a short, deterministic conversation look like? |
| `tests/core.lisp` | Which behaviors are promised, including edge cases? |
| `init.lisp` | How does a directory become an explicitly started program? |

Later chapters use short module names for readability: `profile.lisp` and
`validation.lisp` mean their `core/` files, chat/model/panel mean `app/`, sentiment
means `integrations/`, trace means `diagnostics/`, and Workshop means `profiles/`.
Root files are application/test/example dispatchers. Import implementations
directly; there are no compatibility wrappers or mirrored libraries.

`require` loads dependencies once, so it is the right operation for libraries.
`run-file` marks the active file as a main program; `main-module?` gates the
interactive loop or finite example. Ordinary `load` does not start either.
This separation makes the responder reusable in tests and other applications.

At the wdos prompt:

```lisp
(require "nlp/eliza/core/eliza.lisp")
(documentation 'eliza-reply)
(documentation '%eliza-match)
```

Docstrings are the first string in a procedure's body. Public and internal helper
procedures have them. `%eliza-*` helpers are shown here for study, not as a stable
extension API. wdos has no namespaces: the `%` prefix is a naming convention.

## 2. A complete turn, with no hidden inference

Start with a fresh session:

```lisp
(define study-session (make-eliza))
(eliza-reply study-session "Well, I feel worried about my future.")
; => "Why do you feel worried about your future?"
```

### Normalize

`%eliza-clauses` produces:

```lisp
'(("well" "i" "feel" "worried" "about" "my" "future"))
```

Case is normalized, the comma separates words, and the final period ends a
clause. Words are built using `cons` in reverse order and reversed once at a
boundary. Repeatedly appending each character would copy the growing prefix.

The tokenizer uses local `set!` operations to assemble fresh lists. It is still
pure from the caller's perspective: it changes neither the input string nor a
session. **Purity is about observable effects, not banning local mutation.**

### Decompose

The feeling rule has this pattern:

```lisp
'(* "i" "feel" *)
```

Its match yields two captures:

```lisp
'(("well") ("worried" "about" "my" "future"))
```

Literal words consume input but do not create captures. The leading wildcard
captures `well`; the trailing wildcard captures the rest. The rule requires
capture 2 to be nonempty, so `I feel` alone cannot produce `Why do you feel ?`.

### Choose a rule and collect a topic

Two rules match this input:

| Rule | Priority | Relevant capture |
| --- | ---: | --- |
| `feel` | 55 | `("worried" "about" "my" "future")` |
| `my` | 20 | `("future")` |

`feel` wins, but the engine still visits `my` and saves its topic template.
Consequently this turn changes **two** pieces of state:

- the `feel` counter advances to its second response;
- memory queues `Earlier you mentioned your future. Can you say more about that?`.

The queue stores a reflected suffix, not a semantic understanding of “future.”

### Reflect and reassemble

The selected template is:

```lisp
'("Why do you feel " 2 "?")
```

`2` selects the second capture. Reflection changes `my` to `your`; literal pieces
and reflected words are concatenated into a new string.
No response fragment is read or evaluated as Lisp.

On a later unmatched turn:

```lisp
(eliza-memory-count study-session)
; => 1
(eliza-reply study-session "unrelated")
; => "Earlier you mentioned your future. Can you say more about that?"
(eliza-memory-count study-session)
; => 0
```

This small mechanism can look like understanding. The source makes clear that
it is only a queue and a template—the distinction behind the ELIZA effect.

## 3. Understand the rule data format

A rule is a quoted vector with six base fields (and optionally a seventh topic
id for ordered decompositions; see [POLICY.md](POLICY.md)):

```lisp
#(feel 55 (* "i" "feel" *) (2)
  (("Why do you feel " 2 "?") ("When do you feel " 2 "?"))
  #f)
```

| Vector index | Meaning | Important constraint |
| --- | --- | --- |
| 0 | Rule id | Unique symbol; `fallback` is reserved for the engine |
| 1 | Priority | Larger wins; equal priorities retain earlier declarations |
| 2 | Decomposition | Lowercase word literals, `*`, and `(@ group)` |
| 3 | Required captures | One-based indices whose word lists must be nonempty |
| 4 | Reply templates | Nonempty list; literals and valid integer capture indices |
| 5 | Memory template | `#f` or a template collected independently of the winner |

Vector indices are zero-based; **capture numbers are one-based**. The explicit
`(- part 1)` in `%eliza-render` converts between those two conventions.
A string `"2"` prints the character 2; an integer `2` inserts capture 2.

Synonym groups create their own captures:

```lisp
(%eliza-match '(* (@ family) *) '("my" "mother" "works"))
; => '(("my") ("mother") ("works"))
```

Here capture 2 is `mother`, not the suffix. Groups match complete words.
`motherboard` does not match `mother`; there is no stemming or WordNet lookup.

Rules are trusted source data. Phase 3 now validates their bounded format before
installation and copies them into a private active snapshot. Malformed source
edits fail before installation/session effects; source mutation alone cannot
change active policy. Successful default-script installation makes ORIGINAL sessions stale until
explicit reset. This is not a general transaction over private-internal tampering.

## 4. The matcher is a small backtracking search

`%eliza-match` carries three values through recursion:

- `pattern`: the pattern atoms still to match;
- `tokens`: the input words still to consume;
- `captures`: completed captures accumulated in reverse order.

A literal consumes one equal word. A group consumes and captures one matching
word. A wildcard first tries an empty prefix, then one word, then two, until the
rest of the pattern matches. A final wildcard takes the entire remainder at once.
Success requires the complete token list to be consumed.

The returned captures are reversed into natural left-to-right order.
Input token lists are never mutated; the matcher can safely try alternatives.
Their sharing is internal: callers must not mutate private captures.

### Why this resembles Prolog

Both this matcher and Prolog can search symbolic alternatives and backtrack when
a choice fails. Consider:

```lisp
(%eliza-match '(* "i" "feel" *) '("well" "i" "feel" "sad"))
; => '(("well") ("sad"))
```

The leading wildcard first takes no words. Matching `"i"` against `"well"`
fails, so the matcher tries again with `"well"` in the first capture. The
literals then match, and the trailing wildcard takes `"sad"`.

In Prolog, a similar list-splitting relation could be written as:

```prolog
feeling(Words, Prefix, Feeling) :-
    append(Prefix, [i, feel | Feeling], Words).

% Query:
% ?- feeling([well, i, feel, sad], Prefix, Feeling).
% Prefix = [well], Feeling = [sad].
```

This is illustrative Prolog, not executable wdos Lisp. With a conventional
`append/3` definition, the query tries progressively longer prefixes. Prolog
can also search for further solutions on backtracking; our matcher returns only
the first successful decomposition.

The resemblance does **not** make ELIZA a full logic-programming engine:

| Our matcher | Prolog |
| --- | --- |
| Independent numbered captures | Named logical variables with consistent bindings |
| Flat word-list patterns | Unification of structured terms |
| One first-success result | Queries can enumerate alternative solutions |
| Explicit priority selects a response rule | Goals are resolved against program clauses |
| Captures fill response templates | Successful queries produce variable bindings |

For example, repeated use of a Prolog variable constrains its occurrences to
unify with the same value. Our two `*` atoms have no such relationship: each
captures independently. Reusing capture `2` in a response template merely
inserts the same captured text again; it does not impose an input constraint.

The useful description is **a small backtracking pattern matcher**, not a
general unification or inference system. Named captures and repeated-variable
constraints could be future learning exercises, but are not current features
and do not require turning this project into a full Prolog interpreter.

### An important Lisp truth-value lesson

Only `#f` is false. An empty list is a legitimate successful result:

```lisp
(%eliza-match '("hello") '("hello"))
; => '()       ; success, but no capturing atoms
(%eliza-match '("hello") '("hello" "there"))
; => #f        ; not a full match
```

This is why the engine checks `captures`, not `(not (null? captures))`.
Individual required captures, however, must be nonempty word lists.

### Why the shipped search is manageable

Inputs have at most 4096 scalar characters, 128 expanded words and 32 clauses.
The 20 shipped rules have only leading/trailing wildcards. There is no arbitrary
user-supplied regex or pattern. Search is not claimed to be perfectly linear:
trying leading prefixes and reversing captures can do quadratic list work.
Additional interleaved wildcards could create much more backtracking.
Keep the shipped pattern shape unless you also review the bounds and algorithm.

## 5. State is explicit and deliberately small

A session owns:

| Field | Purpose |
| --- | --- |
| `choices` | Hash table from rule id to **next** response index |
| `memory` | Queue of at most eight rendered topics, oldest first |

`%eliza-rotate` reads index 0 for an unseen id, returns that template and stores
`(modulo (+ index 1) template-count)`. Counters never grow without bound.
Each id has its own cursor; selecting `feel` does not advance `family`.

The response precedence is:

```text
matching rule
    else oldest memory
    else next fallback template
```

Memory recall does not advance the fallback counter. Blank input and complete
quit commands advance nothing. A repeated MY topic still rotates the MY reply,
but is not queued twice and does not refresh its FIFO age.
When the queue is full, the oldest entry is dropped before a new one is appended.

Use `make-eliza` for independent conversations and `eliza-reset!` to clear one.
`eliza-response` creates and discards a fresh session on every call; it is useful
for deterministic examples, but cannot remember previous calls.
Reset is a logical operation, not secure erasure of strings held elsewhere.

## 6. Reflection is a heuristic, not a grammar

Substitutions are simultaneous. A decision looks at the original previous word,
not an already reflected output word:

```lisp
(eliza-reflect "I am tired and you were awake")
; => "you are tired and I was awake"
(eliza-reflect "They are happy")
; => "they are happy"
```

Blindly replacing every `are` with `am` would break the second example.
The code also uses a simple trailing/preposition rule to decide whether `you`
becomes `me` or `I`. It cannot reliably classify all subjects and objects.
Captures are reflected separately, so context outside a capture is unavailable.
Awkward sentences are a known limitation, not evidence of hidden intent.

## 7. Reading, errors and safety boundaries

`eliza-run` reuses the same library responder and reads/writes the current ports.
File redirection therefore tests the dialogue without keyboard simulation.
The native CLI supplies stdin and does not echo piped input. In the page, the
normal line editor handles typing; ELIZA does not acquire raw keyboard input.

Invalid input is parsed and rejected before session state changes. The loop
reports recoverable conditions and accepts another line. A whole normalized
`bye`, `quit` or other documented farewell returns; a sentence merely containing
one of those words does not. EOF also returns.
`guard` does not swallow Host+C/nonlocal transfers in the page; normal debugger
rules apply. The headless CLI's Ctrl+C/SIGINT remains cancellation.

No network, model, file write or telemetry is involved. Memory is plaintext local
data, and an explicitly saved wdos image can contain reachable session records.
The program is an educational pattern matcher, not a therapist or a factual
assistant. Its bounds do not promise a hostile-code VM sandbox.

## 8. Exercises that preserve the useful separation

1. Add one FAMILY response without changing the matcher. Start a fresh session
   and observe the new cycle.
2. Swap the declaration order of `want` and `need`, which both have priority 57.
   Predict the response to `I need rest. I want a dog.` before running it.
3. Change a required-capture list, then compare `I feel` with `I feel sad`.
   Explain why allowing an empty tail can make an awkward response.
4. Add a synonym and a whole-word boundary test. Do not implement it as substring
   matching unless you intend to change the behavior.
5. Improve one reflection ambiguity with a small rule and a regression test,
   rather than introducing a trained model.
6. Explore how duplicate memory differs from an LRU cache. The current queue is
   FIFO; decide whether repeating a topic should refresh its age.
7. Extend the trusted-rule validator with clearer diagnostics. Reject malformed
   capture indices, empty template lists or unsupported pattern shapes before
   session mutation; do not evaluate user text as code.

After editing, remember that `require` is cached. Use a fresh session/VM or
explicitly reload the changed source; old response indices are not migrated to
new response counts. Re-run the language-level tests:

```lisp
(run-file "tests/eliza/tests.lisp")
```

The expected strings are hand-authored policy assertions, not generated by the
responder being tested. They are not a historical ELIZA compatibility or language
understanding benchmark. Optional `tests/eliza/run-eliza-tests.mjs` also tests both
evaluators and actual CLI EOF/quit/error recovery.

## 9. Optional sentiment analysis and console ownership

Read `sentiment.lisp` only after understanding the core turn above. It explicitly
requires the existing offline VADER library; the core never does. Each session
has an initially absent accumulator/scorer. Enabling installs the pure staging
function in **that session**; no shared “current conversation” exists.

The turn order is important:

1. Validate/normalize all input to determine eligibility. Blank (including
   punctuation-only) and complete quit input take their unchanged early exits.
2. If enabled, call VADER **once on the original string**, before changing
   choices or memory. Capitalization and punctuation must not be discarded.
3. Build the ordinary ELIZA reply using exactly the existing decision pass.
4. Commit the staged, fresh accumulator only after successful reply construction.

A scoring error rejects the turn with no partial statistics or ELIZA mutation;
it never converts an already successful response into an error requiring replay.
Phase 3's validated installation now rejects malformed script data before
activation and makes old sessions stale without changing their statistics.
Tampering with private internals remains unsupported. The reference evaluator's
host replay on a pending datum is a
separate VM mechanism; suspended graphical loops are not certified there.

### Work through the arithmetic

These expected scores come from the bundled VADER fixtures' pinned upstream
Python oracle, not from ELIZA:

| Original text | Compound | Class |
| --- | ---: | --- |
| `The book was good.` | +0.4404 | positive |
| `Today SUX!` | −0.5461 | negative |
| `table chair` | 0.0000 | neutral |

After three successful turns, count is 3, sum is −0.1057, mean is
−0.1057/3, and each class count is 1. The panel/summary shows mean `-0.0352`.
VADER compounds are four-place decimals; the integration accumulates exact
1/10000 units rather than letting repeated floating-point additions drift.
Each turn weighs equally even if one is much longer. The sum is an internal
accumulator, **not calibrated whole-conversation sentiment**. Before the first
measurement, `#f`/`n/a` distinguishes “unavailable” from a measured `+0.0000`.
Latest scores retain VADER's original `neg`, `neu`, `pos`, `compound` values.

The query copies its outer alist and latest score pairs. Changing the returned
pairs cannot change session data. There is no full transcript, automatic file
save or network request. Explicit images can still contain reachable statistics
and existing ELIZA topics, under the normal VM/image rules.

`eliza-reset!` clears the accumulator and ordinary choices/topics, retaining the
enabled/disabled setting. Disabling pauses analysis and preserves old data;
re-enabling does not retroactively score skipped turns. A new session starts
disabled. Explicit profile reset/switch also resets statistics; it never carries
old aggregate data silently into a different conversation profile.

### Configure the application entry

`init.lisp` has editable startup bindings:
`eliza-app-vader?`, `eliza-app-panel?`, `eliza-app-clear?` and
`eliza-app-summary?`, plus `eliza-app-chat?`, `eliza-app-trace?` and
`eliza-app-loading?`.
`eliza-app-profile` selects a registered symbol id. These are configuration conventions using ordinary
`define`, not a new constant form or persistent settings system.
`run-file` executes the definitions again; edit the source to select a mode.

The entry validates seven switches as Booleans and the profile id as a symbol,
creates one fresh selected session, and loads
`sentiment.lisp` only if VADER is enabled. A graphical console can then select
`panel.lisp`; otherwise the same tracked session runs through plain `eliza-run`.
On the CLI, clearing/panel drawing is skipped and an optional final mean/count
summary works without graphics. VADER still requires its sibling lexicon folder
inside the CLI's scoped home, so use a project-root wrapper when enabling it.

Choosing VADER off keeps a standalone entry; the current source enables VADER
and its final summary. Chat is enabled by default and restores its own screen rather than
clearing the prior REPL first. Requiring
or loading the initializer never starts input, clears the screen or loads the
optional integrations—even if its VADER setting is enabled. This demonstrates
why application setup belongs inside the explicit `main-module?` guard, rather
than inside a reusable library's top-level initialization.

On graphical consoles, startup shows a bounded preparation log before the
core, profiles, VADER/lexicons and Chat UI imports. The latest eight stage
messages remain visible, with the current stage highlighted. Each update is
flushed and waits for a fresh frame before that work begins; stage numbers are
not a percentage or time estimate.

Escape cancels at stage boundaries (not halfway through a synchronous import).
Completed imports may remain cached. Loading releases its temporary screen/input
scopes before Chat starts, and restores them on cancellation or failure.
Messages never enter conversation history or sentiment scoring. Set
`eliza-app-loading?` to `#f` in the initializer to disable the log; CLI and quiet
`load`/`require` remain silent. This makes startup observable, not faster.

### Why the panel stays visible during line input

Read local wdos manual chapter 12 (`../wdos/docs/manual/12-console-input-and-layers.md`
from the project root),
“Console state,” “Drawing,” “Scoped top console headers” and the exact glossary
entries before changing the layout. There is no built-in window widget.
`console-size` is in cells; `display-size` is in CSS pixels. Coordinates are
zero-based column/row. Program layers are suppressed during line input; simply
turning off that protection would risk obscuring input and debugger prompts.

The first panel implementation used layer 0 and consequently flashed briefly,
then vanished as `read-line` opened. The corrected `panel.lisp` reserves five
top console rows and draws directly on console layer 3. Every update emits
four fixed-width CP437 strings at `(columns - 29, 1)`, covering 28×4 cells.
The single-line border uses the same tile indices as `data-table.lisp`:
196 horizontal, 179 vertical, and 218/191/192/217 for the four corners.
`integer->char` constructs characters with those numeric glyph indices.
Do not substitute Unicode `─`/`│`/corner characters: their code points exceed
255 and the console would draw `?` instead of the intended atlas tiles.
Fields have four signed decimal places (round halves away from zero) and are
padded; shorter fields erase old digits. Very large count strings use an ellipsis.
Below 30×6 cells the panel hides; updates clear only the effective reserved
header, never the stream/input area.

The Host owns a bounded, LIFO reservation receipt and a snapshot of the covered
header cells; Lisp retains no transcript snapshots or graphics handles.
Acquisition moves the stream caret below the header when necessary. Ordinary
output, automatic/signed scrolling, clear and the single normal line editor
stay below it. Positioned drawing still uses full-grid coordinates. The panel
does not hide before output or while typing, and overlay suppression remains
unchanged. Scoped style restoration prevents drawing from altering the prompt.

Release restores the covered header, including clipped backing, without
rewinding the transcript caret. At extreme shrink sizes the effective header
clips to leave one input row; release restores the original saved header even
where that temporary row overlaps it. Resize during a pending line read is
handled at the next safe boundary, not by another event reader. A newer/rebuilt
wdos runtime and host are required together for the reservation APIs.

The finite compiled-console example gives each update a `wait-frame` opportunity
and closes in `dynamic-wind`. The compiled interactive loop similarly closes on
exit/unwind. The reference evaluator is suitable for individual finite redraws,
not these suspended resource scopes: its replay can repeat acquisition or exhaust
the bounded journal. Physical interruption, OS/browser painting, native resize
and image/UI reattachment remain unverified.

### Limits and exercises

VADER describes sentiment-bearing **English text**, not the writer's internal
state. Sarcasm can invert intended meaning. Quoting a negative statement can
score negative even when rejecting it. Mixed subjects can cancel each other,
and an equally weighted turn mean hides those distinctions. Domain vocabulary
and non-English text can be poorly covered. `neg`/`neu`/`pos` are lexical
proportions, not confidence probabilities; class labels are threshold decisions.
None of this measures mood, mental health, therapeutic progress or understanding.

1. Compare the three-turn arithmetic above with the finite
   `sentiment-example.lisp`; then add a neutral turn and predict the new mean.
2. Compare `VADER is smart, handsome, and funny.` (+0.8316) with
   `VADER is VERY SMART, handsome, and FUNNY!!!` (+0.9342). Why would scoring
   `%eliza-clauses` lose important information?
3. Disable tracking for a turn, re-enable, then reset. Predict count, mean,
   enabled flag and ELIZA response rotation before executing.
4. Change copied `latest` pairs and check that another query is unchanged.
5. Draw text in the header before acquiring a panel, then close it after a
   resize. Explain why the Host, rather than Lisp snapshots of visible cells,
   restores the clipped backing.
6. Compare program-layer suppression with scoped console-row reservation.
   Explain why long wrapped input cannot scroll the panel away, and predict
   the behavior of a one-row stream area after an extreme shrink.

`sentiment-tests.lisp` tests pure integration/formatting in both evaluators and
CLI. `panel-checks.mjs` uses actual wdos `TextDisplay`, `DisplayManager`, keyboard
owner, compiler worker and reference VM, with a headless recording render context.
It checks anchor, padding, resize, styles, protected scrolling, persistent
input-time rendering, header restoration and the compiled finite example/live
line dialogue with actual typing. This is real language/console
integration evidence, **not physical/native UI acceptance**.

## 10. A chat interface is not a new conversation engine

Phase 8 separates three responsibilities:

| File | Responsibility |
| --- | --- |
| `eliza.lisp` | The unchanged responder, topics, rotation and optional scoring hook |
| `chat-model.lisp` | Draft editing, bounded message history, reset commands and visual-row review |
| `chat-state.lisp` | State/projection-only import, without evaluator or command dispatch |
| `chat-actions.lisp` | Explicit commands, canonical choice submission and USER-only `=` actions |
| `chrome.lisp` | EDIT-style menu/status inside chat's existing input owner |
| `workbench.lisp` | Explicit chat/stage data and sequential Chat/Author/stale-gate orchestration |
| `chat.lisp` | Cell layout, colors, CP437 separators and the one general-input loop |

`init.lisp` explicitly selects the chat view with `eliza-app-chat?`. Loading any
of these files stays quiet. The view itself does not load VADER; the initializer
loads the optional integration/panel only when its flags request them. The
headless CLI still uses plain `eliza-run`, regardless of the chat setting.

### Why a screen scope, rather than another overlay or input reader?

wdos now provides `(with-console-screen thunk)`. The Host saves a bounded
snapshot of the prior console backing/caret/style, temporarily gives console 3
presentation priority and restores the prior screen on return or unwind.
Other program layers' content/alpha remain unchanged. It is exclusive with
other screen/header scopes and limited to 65536 initial backing cells.
Resizing cannot leave hidden chat cells to reappear after the scope closes.

This is explicit application ownership—not a window manager, global reset or
session image. The program may clear/redraw its **own temporary screen** without
silently destroying earlier REPL output. A chosen final summary prints only
after restoration. Close the UI before image operations; its receipt is not
persisted UI authority.

Inside that scope the chat uses `with-input-events '(key pointer wheel resize)`, including
mandatory recovery, and only `input-read-event`. There is no simultaneous
`read-line` or second DOM listener. The program owns a simple single-line editor
and can reanchor it at the bottom on resize without the normal line editor's
resize cancellation. Host+C enters the compiled debugger; continue keeps
the draft, and abort unwinds input and screen ownership.

### The model is small and explicit

A chat model contains its ELIZA session, oldest-first history, scalar size,
eviction count, draft, scalar cursor, review offset and notice. Two models have
independent UI state. Public history/draft getters return copies.

- Drafts have at most 4096 scalar characters; insertion/deletion are local edits.
- History has at most 64 messages and 32768 scalars; oldest entries are evicted.
- Individual UI messages are capped at 8192 scalars with visible abbreviation.
- UI history is not ELIZA's eight-topic memory or a sentiment accumulator.
- No transcript is automatically written, transmitted or exported.

The submit path calls `eliza-reply` once on the original draft before recording
the accepted user/reply pair. A validation/scoring error records an Error entry
and retains the draft for correction. It does not score a rendered string or
replay a successful response. Empty whitespace is not sent; complete ordinary
farewells still work. These are presentation choices, not changes to the API's
blank-input/farewell contracts.

Measured user messages also retain a **four-field copied VADER snapshot**.
The model observes the session's turn count before/after the responder call:
only a one-turn increment attaches its new `latest` score. This prevents
punctuation-only or farewell text from inheriting the preceding message's score.
The ordinary `(role text)` history API is unchanged; the optional
`eliza-chat-message-scores` query returns copied fields by retained-message index.
No scorer callback, port or other authority is retained as message metadata.

### Per-message analysis is data, not another scoring pass

After a measured user bubble, the view displays a signed compound score with
`[+] positive`, `[=] neutral` or `[-] negative`, using the same +/-0.05 VADER
thresholds. The classification row is color-coded; a second row shows six-cell
proportion meters and rounded percentages for `pos`, `neu` and `neg`.
Solid tile 219 and shaded tile 176 are literal CP437 atlas indices.

The first `The book was good.` snapshot remains +0.4404 even after `Today SUX!`
updates the session's latest score to -0.5461. Rendering, review and resize use
stored numbers and **never call `vader-polarity-scores` or `vader-sentiment`**.
Conversation count/mean are therefore unaffected by how often the view redraws.
The strip is available with VADER enabled even if the top-right panel is hidden.
Unmeasured messages are labeled as such, not as neutral; VADER-off turns add no
analysis metadata. Reset/eviction clears snapshots with their messages.

The meter percentages are rounded independently and can differ from a 100% sum.
They describe lexical sentiment proportions, not confidence probabilities,
the user's actual mood or a health assessment. A colorful strip does not fix
VADER's sarcasm, quotation, mixed-subject or English-domain limitations.

The explicit `/new`/Ctrl+N action resets session, statistics, history and draft,
preserving the session's tracking choice. `/clear`/Ctrl+L clears **only UI
history**. Topic memory, response rotation and aggregate sentiment survive.
`/quit`/Escape returns to the REPL. Other input is still plain conversational
text, never Lisp code or a dynamically loaded command.

### Rendering and review

The view wraps original stored messages into a maximum 72-cell content width,
adds distinct speaker headings/colors and blank spacing, and places the composer
below a CP437 horizontal separator. Word wrapping prefers spaces, hard-wraps
long words without dropping characters and normalizes only display glyphs.
Unsupported Unicode becomes `?`; original input/history and VADER text remain
unchanged. Error and user body rows keep distinct colors even when a heading has
scrolled above the visible interval.

An offset of zero follows latest. PageUp/PageDown move that offset in visual
rows; Ctrl+Home/End reach oldest/latest. Sending follows latest again. Resize
reflows originals and clamps the offset: it is a distance from the tail, not
a semantic message bookmark. Reviewing never discards the unsent draft.

The composer horizontally scrolls around its scalar cursor. Most edits redraw
only the composer/notice; they do not clear or reflow the whole transcript.
Resize/recovery, submit, reset and review redraw the full view. Compact layouts
use a text mean/count summary instead of the full panel; under 12×6 cells the
view asks for a larger window while retaining all model state.

The interface is deliberately **not an LLM**: it does not fake token streaming,
reasoning, tools or therapeutic understanding. This first editor also does not
promise selection, multiline input, native TEXT/IME or paste support. Those
require a separately specified text-input integration, not generic browser
clipboard APIs or an additional reader.

### Try and test it

Set `eliza-app-chat?` to `#t` and run the directory, or load `chat.lisp` and call
`eliza-chat-run` without stats. Use `chat-example.lisp` for finite rendering,
`chat-tests.lisp` for pure/model checks and `chat-checks.mjs` for actual-console
fixtures. Both evaluators support tested finite/model operations; live,
indefinitely suspended chat is supported/headlessly tested on the compiled
console, not certified on the reference evaluator.

Exercises:

1. Send the same FEEL input twice. Clear UI history, send again, then create a
   new conversation. Predict which response rotates and which action resets it.
2. Review older rows, type without sending, and resize. Explain what is preserved
   and why the visible message position can change.
3. Enable VADER and clear UI history. Verify that sentiment count does not change.
4. Add a long unbroken word. Compare stored text with its display-only wrapping.
5. Explain why returning to the REPL needs Host-owned backing restoration, not
   a Lisp snapshot of only the currently visible cells.

Physical typing, resize, review, painting and interruption/cleanup require human
evidence, not headless inference. The user reported the Tauri walkthrough passing;
see [ACCEPTANCE.md](ACCEPTANCE.md) for its scope and untested builds/platforms.

## 11. Trace the decision, not a second conversation

`trace.lisp` is optional. `eliza-reply` and `eliza-reply/trace` call the same
private `%eliza-reply-engine`; only the latter supplies a bounded collector.
There is no second match/response pass and no retrospective scoring. Instrumented
helpers observe the operations that actually run:

- `%eliza-find/observe` records the first acceptable clause and required-capture
  rejection while preserving `every`'s original short-circuit behavior.
- `%eliza-render/observe` records the raw/reflected words for each actual
  placeholder insertion, not a separate reconstructed reflection.
- Rotation records the used index, next index and selected template.
- Topic events record actual enqueue, duplicate, eviction and recall actions.
- Candidate events explain higher priority and declaration-order ties.

For the guide's `Well, I feel worried about my future.` example, a returned
trace identifies FEEL at priority 55, its actual two captures, MY losing at
priority 20 but still queuing a topic, response index 0 advancing to 1, and
`my` becoming `your` in the reply. A later `unrelated` records FIFO recall with
no fallback rotation. A further unmatched turn records fallback index 0.
These are observable program decisions, not language understanding.

### Version-1 data contract

`eliza-reply/trace` returns an alist with `reply` and `trace`. The trace contains:

| Key | Meaning |
| --- | --- |
| `version` | API version, currently 1 |
| `decision` | `rule`, `memory`, `fallback`, `blank` or `quit` |
| `rule`, `priority` | Final rule identity/priority, or `#f` for other routes |
| `events` | Retained chronological `(kind data)` observations |
| `event-count`, `omitted-events` | Total emitted observations and those not retained |
| `truncated?` | Details hit a storage/depth/type bound |
| `characters`, `data-nodes` | Used copied-string/data-node budgets |

Event payloads are plain data. For example:

```lisp
'(match (feel 55 1 (* "i" "feel" *) (("well") ("sad")) #f))
'(rotation (feel 0 1 2 ("Why do you feel " 2 "?")))
'(insertion (reply 2 ("my" "future") ("your" "future")))
```

Match fields are id, priority, **one-based clause**, pattern, captures and first
empty required index (or `#f`). Rotation indices are **zero-based used/next**.
Insertion fields are purpose (`reply`/`topic`), **one-based capture**, raw words
and the reflected words actually inserted. Keep these conventions separate.

The collector caps 128 events, 16384 copied string scalars, 4096 copied data
nodes and nesting depth 8, plus fixed event/schema wrappers. It copies strings
and rejects opaque records/procedures/ports rather than exposing session
authority. Node exhaustion also ends accidental cyclic data. Detail omissions
are explicit, but the complete reply and final compact decision survive them.
Input/scoring failures produce no partial API result; arbitrary trusted rule
installation errors leave active data/state unchanged. Private-internal
tampering remains unsupported.

`eliza-trace-lines` renders fresh lines without invoking the responder.
It groups no-match records to keep the main explanation readable; the original
event list remains chronological. Each printed datum is capped at 2048 display
characters. `eliza-trace-copy` isolates callers from strings/list mutation.
No text is read or evaluated as Lisp to make either representation.

### Pretty Lisp and syntax colors

The chat now uses `eliza-trace-rows`, a separate presentation over the same trace.
It names tuple fields and groups them under short section headings, for example:

```lisp
(rule feel)
(priority 55)
(clause 1)
(pattern (* "i" "feel" *))
(captures (("well") ("sad")))
```

These are **displayed data forms**, not calls to `rule`, `priority` or other
procedures. Small forms stay on one line; larger lists hang their children
under the head with aligned closing parentheses. Strings/long atoms may wrap
across physical display rows. This is not a source-code editor or a promise that
clipped display text can be pasted back into the interpreter unchanged.

`eliza-trace-pretty` first copies bounded plain data, excluding opaque authority.
Each block has 2048 copied string scalars, 4096 data nodes, at most 96 output rows
and fewer than 8192 displayed characters. Explicit clipping markers remain
visible; the full structured trace and reply are unaffected.

`eliza-trace-syntax` is a small **display lexer**, not the Lisp reader. It produces
scalar `(start end kind)` spans for parentheses/quotes, strings, numeric atoms,
symbols, Booleans/character literals and line comments. It tracks escaped quotes,
quoted symbols and unfinished strings; semicolons inside strings do not become
comments. Numeric conversion is only token classification, never evaluation.
This is trace-focused highlighting, not a full compiler/parser or block-comment
syntax implementation.

The whole pretty block is lexed before spans are projected onto physical rows,
so wrapped string fragments stay green even without their opening quote on that
row. The renderer uses positioned console writes with color overrides:
strings green, numbers magenta, symbols cyan, literals yellow, parentheses gray,
comments muted. It does not change the input owner, move the composer caret,
query live symbols or borrow trusted prompt metadata. Chat/user message text is
not arbitrarily reclassified as code.

The styled view is capped at 2048 rows. Small bookkeeping observations remain
compact, while matched rules, reflection, reassembly, rotation and topics expose
named Lisp fields. PageUp/PageDown still review display rows. Formatting,
highlighting and resize never call the responder or VADER again.

### Latest-reply explanation in chat

Enable `eliza-app-trace?` and chat mode in `init.lisp`. The model invokes the
traced API **instead of**, not in addition to, `eliza-reply`. The same session
scorer runs once, and per-bubble VADER snapshots still come from that turn's
already committed statistics. Ctrl+E or `/why` changes presentation only.

Chat stores just one bounded trace. The why view opens at its beginning and
uses the same PageUp/PageDown review interface. Ctrl+E preserves the draft;
sending a new turn returns to the conversation and replaces the trace. A literal
`/why` command is not a conversational/scored turn. Disabling, view clear,
new/reset or rejected input removes stale data; the view never fabricates a
trace. Older message traces are not stored or recomputed.

Traces contain user text, including older remembered topics. They are not
automatically saved/transmitted, but a user can explicitly retain their plain
data outside the UI under normal VM/image rules. Active UI scopes still must
be closed before image operations. Fresh library definitions are required
after the core refactor; record-library reload creates new types, so old
instances must not be reused.

### Checks and exercises

The trace suite compares traced/plain replies, choice tables, memory and
statistics after each turn; it also verifies real captures, priority ties,
required-empty rejection, topic deduplication/eviction/recall, exact rotation,
bounded omission and copying. Real VADER tests count scorer calls. Actual-console
compiled fixtures verify opening/reviewing why, retaining drafts and unchanged
turn counts/rotation. Physical/native why-view acceptance remains separate.

1. Compare `I need rest. I want a dog.` and explain why WANT wins despite the
   NEED clause occurring first.
2. Trace `I feel. I feel sad.` and identify the rejected capture and accepted
   clause without running the responder again.
3. Trace a MY/FAMILY overlap, then unmatched input. Identify which effects occur
   independently of the selected response.
4. Fill a trace budget and compare its reply/compact decision to the plain path.
5. Change a copied trace string and prove that input, rules and session state
   remain unchanged.

Observation is separate from the Phase 3 validator below and the Phase 4
profiles. Each layer has its own data/state contract.

## 12. Validate, copy, then explicitly reset

`validation.lisp` treats the five source tables as **staging data**. It validates
the complete bounded script before installing a deeply copied private snapshot.
The engine's rule/group/contraction/reflection/fallback accessors read that
snapshot; they never follow mutable caller data or revalidate a script per key.

This separates three operations:

```lisp
(load "nlp/eliza/profiles/original.lisp") ; update staging bindings, not active policy
(eliza-validate-script)      ; report errors without installation or session effects
(eliza-install-script!)     ; update ORIGINAL; old ORIGINAL sessions become stale
```

With explicit data, supply rules, groups and fallbacks, optionally both maps.
No arguments selects the five source tables. Installation does not execute
script forms: it accepts only the supported data shapes. The later data-only
delegation extension is specified in [POLICY.md](POLICY.md); macros remain absent.

### What is checked?

- Six fields per rule, optionally a seventh topic id; unique rule ids and reserved `fallback`.
- Finite real priorities in -1000000..1000000.
- Nonempty proper patterns: lowercase word literals, bounded memoized `*` anywhere,
  and exactly `(@ group-id)` referring to a declared group.
- One-based, unique required captures and all template placeholder indices,
  computed from wildcards/groups—not literal words.
- Nonempty response lists/templates, supported literal/integer parts and
  optional valid memory templates.
- Unique group/map keys, lowercase words, contraction expansion shapes,
  reflection string pairs and string/NUL bounds.

List traversal is bounded, so dotted/cyclic/oversized lists fail rather than
hanging. The supported caps are 64 rules/groups, 128 words per group/map entries,
32 pattern atoms/required captures, 16 response templates, 64 template parts,
4096 scalars per string and 65536 total string scalars. Duplicate member words
are retained because they are harmless; duplicate group identities are rejected.
Errors name the rule, field/atom/template/part where practical.

### Why snapshot identity matters

Each session stores its selected snapshot identity. A successful default installation
creates a new snapshot—even for identical source data—and does **not** reset
any existing session. Reply/trace calls check identity before normalization,
VADER or choice/topic mutations. A stale session gets an explicit reset/create
diagnostic. `eliza-reset!` adopts current policy, clears choices/topics/statistics
and keeps the tracking choice. A new session starts with current policy.

Migrating response index 1 into a newly shortened response list would be unsafe;
silently clearing topics would also violate caller ownership. Explicit reset is
the conservative Phase 3 contract. Phase 4's separate profile bindings preserve
it while ensuring this compatibility installer updates only ORIGINAL.

A failed validation/copy leaves the active snapshot and session state unchanged.
Changing source bindings, input vectors, template strings, synonym words or maps
after installation cannot alter it. Source reload requires installation; repeated
`require` is still cached. The API is not a sandbox against deliberate mutation
of private active descriptors or replacement of private helper procedures.

### Tests and exercises

`tests/validation.lisp` checks malformed fields, ids, groups, placeholders,
list/string/count bounds, exact scalar budget, cyclic input,
atomic failure, stale refusal, explicit reset and deep copies of every table.
Real VADER tests verify stale reply/trace rejection before scoring and unchanged
statistics, topics and choices. Existing traces now stress their cap using a
valid 64-rule script, not unvalidated duplicate-id/private-table mutations.

1. Create a template with capture 3 for `(* "i" "feel" *)`. Find the diagnostic
   and prove no session/scorer state changes.
2. Install a script with one response instead of two. Observe stale refusal
   rather than an out-of-range response index, then reset explicitly.
3. Mutate the caller's original strings after installation. Explain why the
   active response/normalization stays unchanged.
4. Stage invalid source data, validate it, and verify that active sessions
   continue using their previously installed policy.
5. Compare this data validation with arbitrary Lisp macro execution. Explain
   why passing these checks does not claim a hostile-code VM sandbox.

## 13. Profiles are scripts, not separate interpreters

`profile.lisp` wraps Phase 3's copied script data in a versioned, read-only
conversation descriptor. The registry has at most 16 ids including reserved
`original`; it contains no default conversation session. `profiles/workshop.lisp` quietly
registers one original non-DOCTOR planning/learning script.

The format is an alist with exact `api` 1, symbol `id`, positive exact `version`,
description/provenance, the five script tables, memory policy, greeting/farewell,
quit-command strings, engine requirements and optional blank-response. Script
tables undergo the existing validation/copy path. Metadata and normalized quit
commands are also validated; duplicate/unknown fields and unsupported requirements
are refused before registration. No source code or callback is executed from
profile data.

Unsupported requirements include NEWKEY, PRE and historical hash-memory.
FIFO and NONE collection now have explicit immediate/periodic-4 recall timing.
See [POLICY.md](POLICY.md) for ordered decomposition, delegation, finite traces
and exercises, and [DOCTOR.md](DOCTOR.md) for the selected scan's provenance,
supported mechanisms and deliberate adaptations.

### Pass the selected tables, never swap globals

`make-eliza` optionally takes a registered id or current descriptor, defaulting
to ORIGINAL. Each session holds its chosen descriptor and copied script. The
engine passes its groups/maps explicitly to normalization, matching and reflection.
It uses that profile's templates, fallback, quit list and blank/farewell text.

That detail matters: temporarily assigning global tables while running one
profile would make nested calls, suspended execution and other sessions see the
wrong policy. No such swapping occurs. VADER still sees the original input and
keeps session-local statistics independent of the selected script.

```lisp
(require "nlp/eliza/core/eliza.lisp")
(require "nlp/eliza/profiles/workshop.lisp") ; no conversation starts
(define a (make-eliza))
(define b (make-eliza 'workshop))
(eliza-reply a "I can't sleep")
; => "What makes you think you cannot sleep?"
(eliza-reply b "I can't sleep")
; => "Could you try a smaller version of sleep?"
```

Both sessions can be used in any order without consuming each other's counters
or topics. FIFO collects/recalls as before. NONE skips both operations even if
the profile data has a memory template.

### Replacement and explicit switching

A registered profile can be replaced only with a strictly increasing version.
Validation failure leaves the registry unchanged. Successful replacement makes
sessions of that id stale; it does not affect sessions using other profiles.
Old descriptor handles may be inspected through copied settings but cannot
create a new session. `eliza-reset!` refreshes the same id by default.

An explicit `(eliza-reset! session 'workshop)` switches-and-resets: old response
indices, topics and statistics are cleared before use, while the tracking choice
is retained. The chat model similarly clears UI history/draft/latest trace while
retaining tracking/tracing choices. An invalid selection changes no state.

`eliza-install-script!` remains the Phase 3 compatibility API: it updates the
ORIGINAL script slot/revision and stales only ORIGINAL sessions. It does not
overwrite registered custom profiles or silently select a new global default.

The initializer's `eliza-app-profile` is an explicit startup symbol. During a
started chat `/profile` lists available names and `/profile NAME` performs the
explicit reset/switch. Names are matched against the bounded registry; arbitrary
user strings are neither interned as symbols nor guessed as filenames. `/new`
keeps the current id. Each profile's ordinary farewell commands still work:
Workshop adds the complete `done` command.

Traces now include profile id/version as data, and nondefault chat titles show
them. Broader profile/image restoration and physical/native profile switching
are not certified by headless tests. These are conversation profiles, not actual
personalities, understanding or advisory capabilities.

### Exercises

1. Interleave ORIGINAL and Workshop greeting calls; predict each independent
   response index.
2. Compare reflection of `our project` in the two profiles. Identify the supplied
   map rather than assuming global reflection state changed.
3. Derive a NONE-memory profile from copied ORIGINAL settings and verify that
   MY replies still work but no topic is queued.
4. Replace one profile with a newer version, observe stale refusal, then reset.
   Verify that another profile's session still works.
5. Add an unsupported requirement and prove registry/session state is unchanged.
6. Switch in the chat UI and distinguish that reset from `/clear` and `/new`.

## Review findings

The review did not require a change to shipped response behavior. It added
documentation for internal contracts and tests for literal matches with no
captures, empty wildcards, priority ties, first-clause selection, exact input
bounds, contraction-expanded word limits, blank/quit state preservation and
FIFO duplicate age. The intentional limitations above remain explicit.

It also found a test-quality bug: older limit tests used `make-list`, which wdos
does not supply, inside a catch-all error assertion. An unbound-name error could
therefore count as a successful limit test. The tests now use a local list
builder, check the specific limit messages and verify values exactly at each
boundary. **Testing that something failed is weaker than testing why it failed.**
## wdos Lisp Teacher

Select `/profile wdos-lisp` for independently authored beginner units.
For a real REPL round trip with retained draft/history, use the named-model
recipe in [WDOS-LISP.md](WDOS-LISP.md). Escape closes the view; debugger continue
resumes suspended work; abort unwinds. A standalone packaged chat has no REPL.
