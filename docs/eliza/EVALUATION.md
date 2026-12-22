# Explicit Lisp at ELIZA's prompt

On a fresh current application, type:

```text
=(+ 2 3)
='(1 2)
=(define answer 42)
=answer
```

The leading `=` requests **real wdos Lisp evaluation**. A result appears as
pretty, syntax-colored text under **Lisp result**. Input is shown under
**You (Lisp)** without interpreting its operators as Markdown.

## Full power and user responsibility

This is not a sandbox or restricted lesson evaluator. Code has normal session
capabilities: it can define/change globals, load code, perform permitted I/O,
hang, halt or crash the VM. Interrupt/continue/abort remain available; a failure
may require a reboot and lose unsaved state. Permitted writes can persist beyond
a reboot. No effects are rolled back.

The dispatcher does not send `=` commands to ELIZA/VADER or advance dialogue
rotation/recall. Explicit code can itself call those APIs or change other state.
Only rendered result **text** is retained, not returned live resources/objects.
Give a value an explicit name to retain it; this view does not update the outer
REPL's `_`. `eval` executes at top level but inherits the active load/application
context: use absolute paths when relative loads are not intended.

Do not start another screen-owning app or competing input reader inside the
active chat. Escape to the ordinary REPL first when appropriate.

## Exact trigger and lifecycle

- `=` must be the **first character**. Leading whitespace means ordinary dialogue.
- Parse one complete datum, with trailing comments/EOF checked **before eval**.
  Empty/malformed/trailing forms refuse; use an explicit `begin` for operations.
- Invalid syntax retains the draft. Once evaluation starts, clear it to prevent
  accidental replay after continue/abort/reopening.
- Runtime/formatting failures report that effects may remain. Retry is explicit.
- A valid command dismisses a pending choice; an invalid parse does not.
- Profile replies, Markdown and choices' canonical inputs **never** invoke eval.
- `eliza-run` offers the same command in CLI/text mode, with a `LISP>` result.

Execution is unrestricted. Formatting alone checks2048 nodes/depth32/4096 scalar
value representations and8192 output scalars. Cyclic/oversized results refuse
after execution; this protects the printer, not the VM. Multiple/zero/unspecified
values are labeled honestly. Pretty lists use the library's comma-separated
human-readable layout, not a promise of executable round-trip source.

## Shared libraries

`(require 'pretty)` supplies unchanged `pretty-string`, plus:

- `pretty-syntax`: display-only Lisp token spans.
- `pretty-text-rows`: wrap already-rendered text and project spans.
- `pretty-rows`: format a value, then return row/span data.

These return data, not ANSI or automatic output, and do not evaluate source.
`pretty-rows` inherits the old formatter's traversal; callers must bound cyclic
values. ELIZA does its own checks before formatting.

Markdown now belongs to `console-ui/markdown`: `ui-markdown-rows`,
`ui-write-markdown-row!`, `ui-draw-markdown!`. ELIZA keeps a role shim and delegates
painting. Both Markdown fences and results share `pretty`'s lexer.

Source: [command](../../nlp/eliza/app/evaluate.lisp), [tests](../../tests/eliza/evaluate.lisp).
See [STATUS.md](STATUS.md) for executed evidence and limits.
