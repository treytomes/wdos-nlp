# Expert — knowledge, inference and `.kb` domains

[User manual](../../docs/expert/README.md) · [Remaining work](TODO.md) ·
[Unfinished-work notes](docs/README.md) ·
[Historical evidence](../../dev/nlp/expert/documentation/README.md)

Expert is an optional cog-lisp library/sub-app within `lisp-wdos`: authored
SPO/OAV knowledge, backward queries, explicit retained forward inference,
truth maintenance, metadata-bearing proofs, strict three-file `.kb` domains,
owned sessions, guided questions, diagrams and optional services/notebooks.

Imports are quiet and backward-only unless explicitly extended. Nothing
installs into personal home init, loads a domain, saves, starts networking or
automatically fires forward inference.

Owned session/CLI/inference/diagram modules live in `session/`, formerly called
`parity/`. Regression suites, probes, examples and tours are separate under
[`tests/expert`](../../tests/expert/README.md). Runtime imports never depend on
that test tree.

## Start here

With the whole repository mounted at virtual `/home`, use a fresh wdos VM:

```lisp
(run-file "/home/nlp/expert/session")
```

Then enter Expert **data**, not Lisp:

```text
is-parent-of(alice,bob)
is-parent-of(bob,carol)
is-grandparent-of(?a,?c) => and(is-parent-of(?a,?b),is-parent-of(?b,?c))
is-grandparent-of(alice,?who)
/exit
```

Or run the finite offline notebook from the host repository root:

```sh
node nlp/expert/notebook/cli.mjs --runtime /absolute/path/to/wdos \
  docs/expert/examples/first-family.kbnb
```

The [getting-started chapter](../../docs/expert/01-getting-started.md) distinguishes
the owned session from the older report application at `/home/nlp/expert`.

## Choose an interface

- [Facts/rules/questions](../../docs/expert/02-facts-rules-questions.md) and
  [domains/schema](../../docs/expert/03-domains.md).
- [Inference/proofs/diagrams](../../docs/expert/04-inference.md) and
  [time/confidence/sources](../../docs/expert/05-evidence.md).
- [Sessions/Undo/saving](../../docs/expert/06-sessions.md).
- [Notebook hosts](../../docs/expert/07-notebooks.md) and
  [finite offline tours](../../tests/expert/tours/README.md).
- Independent optional [VS Code adapter](../../vscode-ext/expert/README.md)
  at repository-root `vscode-ext/expert`, not inside the Lisp package.
- [Services/native providers](../../docs/expert/09-services.md): CLI/VS Code
  remain hard offline; native acquisition requires explicit trusted configuration.
- [Lisp API/independent contexts](../../docs/expert/10-lisp-api.md):
  contexts are backward-only, not shared provider sessions.

## Scope and validation

The owner selected an in-repository milestone, not standalone distribution,
universal parity or a clean portable runtime release. Isolated Ubuntu/Tauri
notebook acceptance is complete7/7; the editor has interim acceptance with
recorded limitations. Historical16/16, post-fix selected12/12 and relocation
selected7/7 runs qualify their exact captured inputs, not every later change.
See [scope and evidence](../../docs/expert/12-scope.md).

Canonical saves are fresh, non-atomic and not crash durable. Claims, logical
bindings, proof paths and display groups are distinct. Signed CFs, inclusive
literal moments and numeric half-open intervals must not be silently conflated.

From repository root:

```sh
node dev/nlp/run-expert-tests.mjs --list
node dev/nlp/run-expert-tests.mjs --file tests/expert/test/test-domain.lisp
node dev/nlp/expert/check-manual.mjs
node dev/nlp/expert/run-phase15.mjs
```

The last command prints the gate plan; only explicit `--run` executes it.
The [maintainer evidence guide](../../dev/nlp/expert/documentation/README.md)
documents historical audits and frozen runtime requirements. No installation,
publication or push is authorized by packaging.
