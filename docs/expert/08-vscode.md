# 8. VS Code workbench

[Previous](07-notebooks.md) · [Contents](README.md) · [Next](09-services.md)

The optional extension lives at repository-root
[`vscode-ext/expert`](../../vscode-ext/expert/README.md). Shared notebook hosts
and Lisp stay under `nlp/expert`. This is not an update to an installed
Micro-Expert or wdos Lisp extension, and this manual does not install it.

Owned sessions are implemented in `nlp/expert/session`. The Testing panel uses
the separate [`tests/expert`](../../tests/expert/README.md) tree; ordinary
notebook and service actions need runtime sources only.

Use an explicitly selected Extension Development Host/disposable workspace
when trying an uninstalled local candidate. Enabling competing `.kb` grammars
is your choice; disable one provider if registrations conflict.

## Configure explicit executables and inputs

Set absolute `wdosExpert.runtimeRoot` and `wdosExpert.nodePath` paths. The latter
must be a standalone Node 24+ executable, not Electron or an assumed PATH entry.
No automatic install, sibling-runtime search, `.env` or
`MINISCRIPT_EXE_PATH` discovery occurs.

`wdosExpert.projectDir` resolves against the notebook workspace.
`wdosExpert.domain` explicitly selects a copied three-file domain snapshot;
empty domain starts empty.

Trust the workspace **only if you trust its code and selected sources**.
An untrusted workspace cannot run cells, validate services, describe the schema
or run Lisp tests. Trust does not enable networking: VS Code is permanently
offline, including `/online`.

## Open and run

1. Open `docs/expert/examples/first-family.kbnb`.
2. If it opens as JSON, choose **Reopen Editor With / Open With → wdos Expert
   Notebook (offline)**.
3. Run setup, then the query cell.
4. Inspect text and `/why`; run the standalone diagram cell.
5. Save/reopen and confirm source remains but outputs are gone.

Each notebook owns a separate VM. Stop/cancel requires explicit Restart before
further execution. Restart confirms unsaved-state loss.

Changing runtime/domain configuration or saving a selected domain file closes
the old VM. The next run loads a fresh snapshot, not the previous session-only
facts. Original source files are not overwritten by execution.

## Service authoring

**Describe Service Schema** runs the real Lisp schema description in a fresh
offline compiled VM and opens Markdown text.

**Validate Selected Service** copies the current `.grfon` as data and runs the
resolver. It publishes categorical diagnostics only for the same current
document version. Neither action evaluates declaration text as Lisp or sends a
request. These are explicit actions, not background execution on each keystroke.

## Lisp tests

**Refresh Lisp Tests** discovers top-level `define-test` declarations. Select
individual tests in the Testing panel; exclusions and no-match selections are
not passes. Each selected case runs in a fresh compiled VM.

Equivalent shell example:

```sh
node vscode-ext/expert/test-cli.mjs \
  --runtime /absolute/frozen/wdos --node /absolute/node \
  --file test-phase8.lisp --name session-positive
```

Missing/zero/multiple summaries, failed checks, unexpected stderr or nonzero
status fail visibly. Coexistence tests need explicit copied peer dependencies;
missing dependencies are failures, not a reason to load personal sibling files.
These are Expert tests, not the compiler's whole suite.

## Diagrams and accepted limitations

The dedicated renderer accepts bounded static SVG and text-only metadata.
Scripts, foreign objects, external links/styles/images, unsafe namespaces and
invalid local references refuse. There is no unsafe built-in fallback.

The owner accepted the editor for now on 2026-12-21. Valid SVG was observed after
a metadata-allowlist correction. Dark-theme edge/legend contrast remains an
issue. Physical edit-during-validation timing was inconclusive, although
controlled stale-result ownership checks passed. The exact observed editor
version and broader renderer/platform qualification remain deferred.

[Recorded observations](../../nlp/expert/docs/physical-editor-acceptance.md) keep
those distinctions; do not treat every automated fixture as a physical editor pass.
