# ELIZA tests

All ELIZA regression suites,test runners,browser fixtures and test data live here.
The application stays at [`nlp/eliza`](../../nlp/eliza/README.md); its guides stay
at [`docs/eliza`](../../docs/eliza/README.md).

From the repository root:

```sh
node tests/eliza/run-eliza-tests.mjs
node tests/eliza/run-eliza-baseline-tests.mjs
node tests/eliza/host/profile-category-checks.mjs
node tests/eliza/host/relocation-checks.mjs
node tests/eliza/run-eliza-comparison.mjs
```

- Root `.lisp` files are independently authored finite assertions and corpora.
- `tests.lisp` dispatches named finite suites; no application imports it.
- Root `.mjs` files are entry points for focused and unified checks.
- `host/` holds shared VM/CLI plumbing,recorders,images,browser pages and fixtures.

`host/files.mjs` reads suites from this directory. Its copied,isolated test VMs
retain package-local `/home/nlp/eliza/tests` aliases so existing replay,load-path
and CLI fixtures keep their original topology. These are synthetic paths,not
repository files or shipped application dependencies. The real Lisp suites use
`../../nlp/eliza/` imports; the helper rewrites only literal imports in fixture
copies. Boundary checks validate real imports and reject tests in the runtime.

The CLI mounts the entry's parent as its home. To run a Lisp suite directly with
runtime/VADER siblings available,use a temporary launcher in a fresh project-root
fixture containing `(run-file "tests/eliza/tests.lisp")`; the Node runners already
stage isolated fixtures. Do not launch a personal app or access OS clipboard/audio
for these checks. Synthetic checks are not physical/native certification.
