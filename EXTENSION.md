# Using the wdos extension in this project

Install the latest VSIX built from the sibling wdos checkout, then reload VS Code:

```sh
code --install-extension ../wdos/src-vscode-ext/wdos.vsix
```

The workspace recommends `treytomes.wdos` without installing or changing global
extensions. Node.js24+ is required; use a local `wdos.nodePath` if needed.
Trust this project before running Lisp or compiler macros.

## Project-root execution

`wdos.project.json` keeps the entire checkout mounted at virtual `/home` and
uses `../wdos` as its runtime. Nested ELIZA/VADER and word-bag imports therefore
retain their sibling/parent paths. The explicit config enables lazy512-file
cataloguing instead of the legacy200-file index; compiler snapshots still have
their original200-file/4MiB bounds.

**Show Project and Runtime Status** displays coverage, roots and the actual
runtime fingerprint. Use **Reload Project Configuration** if filesystem
notifications are unavailable. A changed configuration never silently replaces
your existing REPL; explicitly restart it when appropriate.

## Named applications

**Run Project Application** offers:

- **ELIZA text conversation:** a thin guarded entry over the existing stream
  adapter, with no canvas or dataset requirement. Enter `bye` to return.
  Existing explicit `=` Lisp-evaluation behavior belongs to the adapter;
  ordinary conversation text is not automatically evaluated.
- **ELIZA finite conversation, trace, sentiment and Pattern Lab:** fresh,
  read-only runs of the existing root example with explicit argument data.
- **ELIZA core tests** and **VADER golden tests:** existing finite Lisp suites
  in a fresh VM.
- **Expert text application:** the existing explicit command loop. Use `/quit`;
  it does not automatically load a domain or run inference.
- **Expert family walkthrough:** a fresh fixed-date example. The separate
  family-forward step needs retained state and is intentionally not offered as
  an independent fresh run.
- **Word-bag report:** an initialized interactive run, retaining the existing
  model/cache policy and giving longer work an explicit interrupt/debugger path.

The text conversation entry is `nlp/eliza/stream.lisp`. The existing graphical
`nlp/eliza/init.lisp`, personal `(eliza)` launcher and authoring workbench remain
unchanged. **Run in wdos Preview** can run the graphical ELIZA initializer or
authoring directory with the real canvas/input and a fresh read-only source
mount. Development sound requires a genuine enable-button click; hiding stops
the document/VM/context and return needs explicit Restart. Tauri networking and
broader physical/native qualification remain separate. Run File's Node text
host still has no native networking or audible backend.

Fresh `clean-test` runs skip personal `init.lisp`/`.wdos.json`, keep source
read-only, and use ephemeral `/tmp`, with the existing30-second deadline.
Interactive **Run File**, **Start REPL** and **Send Selection or Form to REPL**
keep the previous home-init and writable-mount behavior. The extension does not
download/activate datasets or modify personal initialization automatically.

## Validation tasks

**Run Task** offers the existing ELIZA, VADER, Expert and lemma host runners.
They remain explicit tasks, never auto-start jobs. The separate `testSuites`
configuration now exposes selected invocations in VS Code's Testing view:
ELIZA/VADER mixed host acceptance, separate lemma/POS compiled/reference runs,
delivery acceptance and focused Expert names suites.
Heavy suites should run sequentially. Each task sets `WDOS_ROOT` to the sibling
checkout so it agrees with the project config; if selecting another runtime,
update both the config and task environment. The `testRunners` inventory in
the project file remains declaration-only.

Test Explorer serializes selected suites and preserves bounded stdout/stderr,
status, explicit input hashes and the runtime fingerprint under workspace
extension storage. Mixed runner summaries are separate labeled evidence, not
independent VM pass verdicts. Discovery executes nothing; runners are trusted
host code with their own staging policies, not a read-only source sandbox.
Cancellation stops the process tree; failed artifacts are not silently deleted
or retried. Full ELIZA host acceptance is expensive—prefer selected suites.
Separate **Run Configured Benchmark** actions now select existing backward-8
compiled/reference or rete-8 structural workloads; Test Explorer Run All never
runs them. Reports retain original evidence and bounded copied snapshots, phase
timings, whole-child high-water RSS and raw labeled structural counters with
their workload/methodology. No automatic comparison, inference, retry or general
speed claim is made. See the sibling extension's
`src-vscode-ext/docs/test-explorer.md`.

## Exact application packages

**Inspect Application Manifest** and **Build Exact Application Package** select
the configured **ELIZA standalone** manifest from the sibling runtime, resolving
only its listed files/notices against this project's source root. Literal targets
are advisory; computed/macro dependencies remain unverified and no file is added
automatically. Builds use fresh `build/apps/build-<UUID>` output, preserved
receipts and a frozen runtime. **Preview Last Accepted Package** runs the captured
bundle, not later edits to the output directory, without personal init/debugger/
network/audible backend. Review full notices and distribution rights explicitly.

Reports and previews use fixed columns to keep page ticks drawable. Separate
publisher actions now require explicit runner/package/repository/appName
configuration; no destination is added automatically. The generic publisher
and accepted shipping files are captured. Dry-run asks consent for GitHub/clone/
staging; one live attempt needs a recent successful dry-run and target-bearing
Commit and Push confirmation. Cancellation cannot roll back issued changes.
Packaging and preview never publish. See the sibling
`src-vscode-ext/docs/application-packaging.md`.

The wdos extension stays generic Lisp/runtime/workflow tooling. Larger projects
may own companion extensions: Expert's planned `.kb`/`.kbnb`/`.grfon` authoring,
notebook cell/ask protocol and domain renderers belong to its adapter, not the
generic extension. Shared execution/lifecycle facilities can be reused without
moving knowledge-specific semantics into wdos's editor.

Publishing and dataset bootstrap remain separate explicit operations. No
publishing task is added, and opening this workspace makes no network request,
commit or push. See the sibling extension's
`src-vscode-ext/docs/project-configuration.md` for exact policy and limits.
