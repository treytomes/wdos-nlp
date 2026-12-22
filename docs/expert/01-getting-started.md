# 1. Getting started

[Contents](README.md) · [Next: facts and rules](02-facts-rules-questions.md)

## Choose where to work

| Host | Best use | Network policy |
| --- | --- | --- |
| wdos Expert session | Interactive data commands and guided questions | Offline |
| Node notebook CLI | Finite reproducible notebook runs | Permanently offline |
| Optional VS Code extension | Notebook editing, Answer/Skip, diagrams and tests | Permanently offline |
| Independently configured compiled Tauri host | Explicit native provider acquisition | Off until explicitly enabled |
| Lisp library | Embed queries in your program | No networking in the engine |

Use a fresh VM for the session lesson. A session refuses an existing knowledge
base rather than erasing it. Do not reboot a valuable unsaved session just to
try a tutorial.

## Start an interactive session

Mount the **whole** `lisp-wdos` repository as virtual `/home`. At the wdos Lisp
prompt run:

```lisp
(run-file "/home/nlp/expert/session")
```

This starts the owned Expert session, not the older report application.
`require` only loads definitions quietly; `run-file` explicitly runs the guarded
entry. No procedure named `main` is invoked automatically.

Now enter **Expert input**, one line at a time:

```text
is-parent-of(alice,bob)
is-parent-of(bob,carol)
is-grandparent-of(?a,?c) => and(is-parent-of(?a,?b),is-parent-of(?b,?c))
is-grandparent-of(alice,?who)
```

The answer identifies `carol`. The printer normally quotes text values, so
`"alice"` and `"carol"` in output are expected. You did not run forward inference:
the backward query proved the result from the rule and two facts.

```text
/facts
/rules
/help
/exit
```

`/facts` lists authored claims, not every possible consequence. `/exit` closes
the session and returns to its caller; preserve anything you need first.

## Run the same lesson as a notebook

You need an existing wdos checkout/runtime and Node 24 or newer. No dependency
installation or runtime discovery is implied.

```sh
node nlp/expert/notebook/cli.mjs \
  --runtime /absolute/path/to/wdos \
  docs/expert/examples/first-family.kbnb
```

The CLI emits a JSON result for each code cell. Check both `success` (transport
completion) and `failed` (engine refusal). Exit status 0 means every code cell
succeeded; 1 means a failed/incomplete cell; 2 means a file/configuration refusal.
Markdown cells are skipped. Results are not written back to the notebook.

The CLI copies the selected Expert sources into a fresh read-only source home.
It does not mount your personal init, settings or credentials. Unanswered guided
questions are declined; use [VS Code](08-vscode.md) to answer interactively.

## Know which application you started

`(run-file "/home/nlp/expert")` starts the older, bounded report application,
which shares the legacy singleton KB. It uses commands such as `/load`, `/date`,
`/query`, `/explain`, `/run-inference`, `/save` and `/quit`.

The owned session used in this manual starts `/home/nlp/expert/session`, accepts
bare fact/query/rule lines, and uses `/forward` and `/exit`. Do not mix the two
command sets.
