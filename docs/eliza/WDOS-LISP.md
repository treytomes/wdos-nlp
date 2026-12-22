# wdos Lisp Teacher

`wdos-lisp` is an independently authored beginner profile for **wdos's
Scheme-like Lisp**, not a Common Lisp course, code evaluator or grading system.
BASELINE is now the application default; preserved ORIGINAL and Pattern Lab
(`patterns`) remain separate.

## Start and retain a conversation

In a **full compiled wdos REPL**, with this project's folder mounted at `/home`:

```lisp
(require "/home/nlp/eliza/app/teacher.lisp")
(define teacher (make-wdos-lisp-teacher))
(wdos-lisp-teacher teacher)
```

These are real REPL forms, not chat messages. `require` is quiet; the factory
creates a fresh model without starting input. Keep the explicit `teacher` binding.
The view uses the existing chat screen, composer and Ctrl+E rule explanations;
it does not introduce a second input reader or secretly store a shared session.
VADER is off by default for this factory. If explicitly enabled by the caller,
it remains observational wording metadata, never a skill or correctness score.

Type `topics`, `demo expressions` or `practice values` inside the chat.

### Actually try Lisp, then return

1. Leave an unsent draft, or finish reading a lesson.
2. Press **Escape**. The view closes and restores the caller's screen/input.
3. At the ordinary REPL, evaluate a real form:

   ```lisp
   (+ 2 3)
   ```

   Its result is `5`. Typing it into chat would only submit lesson text.
4. At that same REPL:

   ```lisp
   (wdos-lisp-teacher teacher)
   ```

   The **same model** reopens: history, draft, tracing choices and per-session
   reply counters remain. Screen/input scopes are newly acquired, not saved
   inside the model. Reopening does not regenerate replies or rescore them.

The helper deliberately takes a model argument. Making another model creates
an independent conversation. `/new` explicitly resets the selected conversation;
`/profile NAME` switches/reset its profile using existing chat semantics.
Calling the helper again preserves explicit profile/tracing/sentiment choices;
it does not force a switched model back to `wdos-lisp`.

The standard `(run-file "/home/nlp/eliza")` also offers
`/profile wdos-lisp`, but **rerunning that entry creates a new chat model**.
Use the named-model recipe above for a retained REPL round trip.

**Host limits:** this recipe needs the compiled, general wdos REPL with the
consumer source folder available. A standalone packaged chat page intentionally
has **no general REPL**; closing it ends the app. The packaged profile supports
reading lessons, not this round trip. The headless CLI is a script runner, not
this graphical chat view. The reference evaluator does not provide the compiled
resumable debugger.

## Interrupt, continue and abort are different from Escape

While the compiled teacher is running, use **Host+C** (default **Right Ctrl+C**).
Ordinary Ctrl+C is an application Copy key, not page interruption; ELIZA does
not currently add clipboard actions. The break prompt is inside the paused computation and has
a level such as `1>`; it is not the ordinary top-level prompt.

- Evaluate a harmless form such as `(+ 2 3)` at that prompt if desired.
- Type the offered restart name **`continue`** (without parentheses) to resume
  the paused teacher. The existing input scope and draft return.
- Type **`abort`** to unwind the active view call, run its cleanup and return
  one debugger level. From this simple top-level call that reaches the ordinary
  REPL. In nested debugging, abort may instead reach an outer break prompt.
- Once the old view has returned, `(wdos-lisp-teacher teacher)` reattaches the
  globally retained model. **Do not launch another view inside the suspended
  teacher's debugger**: it still owns its screen scope.

Escape is the easiest routine exit. Continue is for resuming *paused work*;
it is not a way to exit the teacher. `(abort)` as a form is also not the same
as selecting the debugger restart. Choose only restarts actually offered.
An ordinary evaluation error may offer abort but no continue.

These operations do not save source or create a session image. Reboot/reload
can lose the named model and unsaved definitions; restore replaces a session,
not merges it. Preserve work before either operation. See the wdos manual's
chapters **2 (prompt), 4 (source files), 5 (images), 6 (break loop)**.

## Learning goals and finite plan

You can deliberately try a form without leaving chat: `=(+ 2 3)`.
This [explicit mode](EVALUATION.md) uses the real VM and a pretty, syntax-colored
result—not grading or a sandbox. Unprefixed lesson text remains inert.
Escape/debugger round trips still work and remain useful for screen/input tasks.

Version2 adds six [short activities and three finite route plans](TEACHER-ACTIVITIES.md).
Try `activity lists`, `hint lists`, `answer lists` or `route guided`.
Routes are explicit plans, not automatic sequencing; the nine original topics
and their requests remain available.

The [full Hayward reading](HAYWARD-READING.md) informed these improvements.
Formative coverage review remains a human follow-up; no hidden lesson-state
commands, visit-based mastery or tutorial bookmarks have been implemented.

Nine independently selectable units, in any order:

| Unit | Goal | Fixed example/result |
| --- | --- | --- |
| `expressions` | Read prefix calls and nested arguments | `(+ 2 (* 3 4))` → `14` |
| `values` | Distinguish values and Scheme-like truth | `(if '() 'yes 'no)` → `yes`; only `#f` is false |
| `quote` | Distinguish data from evaluation | `'(+ 2 3)` → `(+ 2 3)`, not `5` |
| `lists` | Use `list`, `car`, `cdr`, `cons` | `(cdr '(red green blue))` → `(green blue)` |
| `names` | Use `define` and local `let` bindings | Outer `apples` stays `7` after local shadowing |
| `functions` | Define/call procedures and use `lambda` | `(twice (+ 2 3))` → `10` for the supplied definition |
| `files` | Choose `require`, `load`, `run-file` | Cached import / reexecute / explicit main entry |
| `repl` | Leave the chat, try forms, reopen a retained model | Escape → real `5` → same history/draft |
| `interrupts` | Distinguish debugger resume from unwind | Continue resumes; abort exits this top-level view call |

For a finite introductory pass, take each unit once: read `UNIT`, then
`demo UNIT`, predict the result from `practice UNIT`, try the form in the real
REPL, consult `hint UNIT` if needed, and compare with `answer UNIT`.
The keys are human-authored, not produced by evaluating arbitrary chat input.
The teacher **does not assess** your answer, confidence, completion or mastery.
The `files` exercise requires no creating or overwriting files.

### Worked conversation (fixed lesson text, not VM output)

```text
YOU> demo expressions
TEACHER> DEMO (expressions): ... (+ 2 3) returns 5; (+ 2 (* 3 4)) returns 14. ...
YOU> practice values
TEACHER> PRACTICE (values): compare (if #f 'yes 'no) with (if '() 'yes 'no) ...
YOU> no and yes
TEACHER> LIMIT: ... fixed lessons ... does not evaluate or grade arbitrary Lisp. ...
YOU> answer values
TEACHER> ANSWER KEY (values): the #f test chooses no; the empty-list test chooses yes. ...
YOU> pause
TEACHER> CHOICES: expressions, values, quote, lists, names, functions, files, repl, interrupts. ...
YOU> return quote
TEACHER> FACT (quote): quote returns data instead of evaluating it. ...
```

`pause` shows choices; it does not suspend the VM or remember a lesson position.
`return UNIT` explicitly names a topic and uses bounded existing delegation,
not a hidden curriculum stack. Unknown wording falls back; known keywords in a
negated sentence may still select that topic. With multiple topics, priority
and declaration order decide, not comprehension. `Ctrl+E` exposes this actual
selection. Repeated practice never infers improvement.

## Independently checkable exercises

Try at the ordinary REPL, **not in chat**:

```lisp
(+ 2 (* 3 4))
(if #f 'yes 'no)
(if '() 'yes 'no)
'(+ 2 3)
(car '(red green blue))
(cdr '(red green blue))
(define apples 7)
(let ((apples 3)) (+ apples 2))
apples
(define (twice x) (* 2 x))
(twice (+ 2 3))
((lambda (x) (+ x 1)) 4)
```

Fixed keys in order: `14`, `no`, `yes`, `(+ 2 3)`, `red`, `(green blue)`;
the definition installs `apples`, the `let` returns `5`, outer `apples` is `7`;
the procedure definition installs `twice`, the call gives `10`, lambda gives `5`.
Definition return values are not quiz answers. Definitions entered at the REPL
are real state; this teacher never performs them on your behalf.

## Source, tests and scope

- Corpus: [profiles/wdos-lisp.lisp](../../nlp/eliza/profiles/wdos-lisp.lisp).
- Composition: [app/teacher.lisp](../../nlp/eliza/app/teacher.lisp).
- Independent lesson/VM keys: [tests/teacher.lisp](../../tests/eliza/teacher.lisp).
- Finite CLI example: [examples/teacher.lisp](../../nlp/eliza/examples/teacher.lisp), or
  `node ../wdos/bin/wdos.mjs nlp/eliza/example.lisp teacher` from the project root.
- Developer runner: `node tests/eliza/host/learning-checks.mjs`.

No new engine or UI behavior, hidden globals, arbitrary reader/eval of chat,
automatic downloads/files, grading, lesson state or sentiment-driven policy.
Existing renderer/colors/composer and independent sessions remain unchanged.
The standalone allowlist adds only the profile source, not the REPL helper,
PDF, examples, tests or docs. Hayward's discussion-unit idea is background;
these Lisp lessons and keys are independent content, not copied thesis text.

Automated evidence is reported in [STATUS.md](STATUS.md). Actual compiled-host
screen/input tests exercise Escape, real REPL evaluation, reopening, semantic
VM interrupt/continue/abort and reattachment with retained history/draft.
That is not physical Ctrl+C/OS certification; an optional human lesson-content
walkthrough and other engines/platforms remain unperformed.

The user subsequently reported that wdos interrupt/continue works fine. That
supports the current practical workflow; no debugger change is needed. The
report does not specify every OS/hardware variant or certify new tutorial-state
mechanisms. Hayward's discussion-level detours are a separate design question.
