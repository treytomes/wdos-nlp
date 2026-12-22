# Practical architecture

The directory structure separates concerns without imposing a ports-and-adapters
framework on a small Lisp program. Names/procedures are preserved; wdos has no
language namespaces, so these are dependency conventions, not security boundaries.

```text
nlp/eliza/init.lisp / example dispatcher
    ├── app/ ───────────────────► core/
    ├── integrations/ ──────────► core/
    ├── diagnostics/ ───────────► core/
    ├── authoring/ ─────────────► core/ + diagnostics/
    └── profiles/ ──────────────► core/

tests/eliza/ + nlp/eliza/examples/ → public imports / implementations
tests/eliza/host/                 → wdos host/runtime fixtures
```

## Decisions

- **The core owns conversation semantics.** `core/eliza.lisp` owns sessions,
  reply selection, rotation and topic memory. Matching, validation, profiles
  and the original default rules are nearby. It imports neither console/input
  adapters, VADER nor diagnostic collectors.
- **I/O is outside the core.** `app/stream.lisp` owns `eliza-run`; chat/panel
  modules own actual console rendering/input/lifecycle. Import core or stream
  explicitly rather than coupling pure clients to an I/O facade.
- **Optional concerns stay optional.** VADER hooks and traced reply calls are
  wired by `init.lisp`, not eagerly imported by the engine. Their private hooks
  preserve the existing single-pass behavior.
- **State/projection and explicit actions are separate.** Draft/history/review
  and wrapping/meter data live in `app/chat-state.lisp`, without the evaluator
  or command dispatcher. `app/chat-actions.lisp` owns reset, canonical choice
  submission, commands and USER-only `=` evaluation. `app/chat-model.lisp`
  remains the quiet compatibility composition so existing imports/APIs work.
  This is dependency separation, not a namespace/security boundary.
- **Diagnostics are data-first.** Collection, bounded copies and pure trace
  presentation remain in `diagnostics/trace.lisp`. It has no physical console
  calls. `app/chat.lisp` draws the prepared rows/spans.
- **Profiles are data, not engines.** Optional profile declarations belong in
  `profiles/`; validation and registry mechanics belong in `core/`.
- **Pattern Lab uses the existing mechanisms only.** `profiles/patterns.lisp`
  declares four named learning units, practice/hint/key rules, demonstrations
  and bounded return delegation. No lesson-context adapter, grading, PDF
  dependency, renderer/input loop or sentiment-driven policy is introduced.
  The standard initializer registers it for explicit selection, never as default.
- **Authoring is copied, explicit and optional.** `authoring/model.lisp` owns
  baseline/draft data. Pure whole-profile validation is separate from registration.
  A private trusted snapshot seam shares the existing engine and trace collector;
  public replies retain current-profile checks. `authoring/data.lisp` parses a
  small bounded data grammar without `read`/`eval`. Only `app/author.lisp` imports
  the current standard `console-ui`, for a new workbench with one owner. No chat
  migration, VADER policy, auto-install, export or persistent UI authority is added.
- **Tooling is not shipped application logic.** Node fixtures now live under
  `tests/eliza/host/`. One recursive Lisp-source inventory replaces several
  hand-maintained fixture lists.

## Entry points, not wrappers

The runtime contains `init.lisp` and `example.lisp`; the named-suite dispatcher
is `tests/eliza/tests.lisp`. Each has real orchestration behavior. Import-only "stable entry"
files were removed; implementations have one direct path, with no mirrored
library copies or competing record definitions.

Imports use `require`, preserving quiet/cached loading. To refresh code use its
file path or fresh VM definitions. Load `profiles/original.lisp` to refresh default
staging data without silently installing it. Test/example dispatchers accept known names, never evaluate user
arguments or guess filenames.

## Regression gates

`tests/eliza/host/files.mjs` checks inward core imports, no physical I/O loop in the
core and no Node files in the runtime package. The normal harness seeds the
complete package layout in both evaluators and isolated CLI fixtures. Existing
behavior, copied policy/profile data, optional scoring/tracing, input ownership
and screen restoration remain checked—not merely file names.

The reorganization itself is not certification. Subsequent image/reattachment
fixtures and the user's Tauri walkthrough are recorded in [STATUS.md](STATUS.md)
and [ACCEPTANCE.md](ACCEPTANCE.md), with their platform/build limits. The separate
wdos full WebAssembly setup timeout remains unresolved.
