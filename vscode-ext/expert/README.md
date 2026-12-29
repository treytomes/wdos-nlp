# wdos Expert VS Code adapter

Extension JavaScript and VS Code metadata live at `vscode-ext/expert`.
The Lisp library and shared notebook hosts remain at `nlp/expert`.
Source-tree execution resolves that repository-relative library; a prepared
extension uses its explicit `resources/expert` copy instead.
Runtime session modules are under `nlp/expert/session`. Regression suites,
probes and walkthroughs are separate under repository-root
[`tests/expert`](../../tests/expert/README.md); prepared extensions copy them to
`tests/expert` beside `resources`. Ordinary notebook/schema/service actions do
not need or copy that test tree.

This is a separate local extension, **not** an update to Micro-Expert Knowledge
or the wdos Lisp extension. `.kbnb` uses an optional notebook provider: choose
**Open With → wdos Expert Notebook (offline)**. Installing/enabling a second
`.kb` grammar is an explicit user choice; disable one language provider if their
registrations conflict. Nothing changes an installed extension or user settings.

Configure absolute `wdosExpert.runtimeRoot` and `wdosExpert.nodePath` (Node24+).
The Node executable is explicit because VS Code's process executable is Electron,
not the standalone wdos CLI. No `MINISCRIPT_EXE_PATH`, `.env`, sibling runtime
lookup or automatic dependency installation is used.

`projectDir` resolves against the notebook workspace; `domain` explicitly selects
a copied schema/facts/rules snapshot. Empty domain starts empty. Config changes
and saving a selected domain file close the old VM; the next run uses a fresh
snapshot. Restart/Stop discard unsaved engine state, not notebook source.
Cancellation terminates a running cell's VM; queued cancellation does not run.
A stopped session requires explicit Restart rather than silent continuation.

Only a **trusted workspace** can execute a notebook, validate a service, describe
the schema or run Lisp tests. This extension's host is permanently offline:
`/online` refuses, even in a trusted workspace. The independently supported
native adapter is separate; no pretend VS Code/Tauri transport is added.

Source-only version1 files preserve code/Markdown and concatenate source arrays.
Execution output is transient. Answer/Skip boxes carry a random per-ask nonce plus
the protocol ID; messages are checked against the notebook that owns the ask.
Close/restart/config changes settle asks and cancel work. Text uses ordinary
stdout; Mermaid remains text; SVG uses a dedicated strict static renderer with
no scripts/foreign objects/external links/styles/images. Unsafe SVG refuses
visibly rather than falling back to an unsanitized built-in renderer.

**Describe Service Schema** runs the actual `expert-service-describe` in a fresh
compiled offline VM. **Validate Selected Service** copies the current `.grfon`
as data, runs the existing resolver, and adds a categorical diagnostic only if
the document version still matches. Validation never loads declaration text
as Lisp. These are explicit actions, not background execution on every keystroke.

**Refresh Lisp Tests** discovers top-level `define-test` sites in
`tests/expert/test`, not in the runtime library. Testing-panel selection/exclusion and the CLI file/name filters
run each selected case in a fresh compiled VM. Nonselected bodies are inert.
Only complete nonselected top-level declarations are replaced in a disposable
source copy; original files, helpers, relative imports and line counts remain
unchanged. The real test framework macro registers the selected body.
Missing/zero/multiple summaries, unequal checks, runtime/stderr refusal and
nonzero status fail. No-match selection refuses. This tests Expert, not the
compiler's entire suite. Explicit coexistence tests requiring ELIZA/VADER/lemma
need those copied dependencies; absence is a failure, never a skip-as-pass.
Known Phase11/12 suites use explicit bundled frozen corpus/oracle setup from the
existing qualification harness. The extension does not refresh those expectations
or read a real credential file; credential fixtures contain dummy strings only.

```sh
node vscode-ext/expert/test-cli.mjs \
  --runtime /absolute/frozen/wdos --node /absolute/node \
  --file test-phase8.lisp --name session-positive
```

Use a separate VS Code Extension Development Host for manual acceptance. Do not
automatically install, launch or publish this extension. The Phase15 package tool
can prepare its self-contained extension directory; creating/installing a VSIX
is a separate user action. The owner-authored editor extension uses the
[MIT License](LICENSE), selected by the owner on2026-12-21. The package remains
private to prevent accidental publication. Bundled domains/services/peers/runtime
retain their own licenses; existing third-party notices remain intact.

The complete automated candidate plan passed16/16 gates; see
[archived results and fixes](../../dev/nlp/expert/documentation/archive/phase-14-validation.md).
The owner accepted the editor for now with documented mixed physical/automated
coverage and limitations; see [observations](../../nlp/expert/docs/physical-editor-acceptance.md).
[The user manual](../../docs/expert/08-vscode.md) teaches setup and use;
[archived Phase14](../../dev/nlp/expert/documentation/archive/phase-14.md) retains the reusable card. Expert remains an
in-repository sub-app/library, not an installed or published extension release.
