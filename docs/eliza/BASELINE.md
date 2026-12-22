# Original-script baseline

These are hand-authored assertions of **our current script's policy**, not
historical DOCTOR reference answers or measures of conversational understanding.
The pre-Phase-1 checkpoint is `b140e5c`; the earlier implementation/documentation
checkpoints are `a753b27` and `e8265f4`.

## Finite example: one fresh session

The following sequence is used by `example.lisp` and explicitly asserted, in
order, by the `original baseline` checks in `tests.lisp`.

| Input | Expected reply | Queued topics afterwards |
| --- | --- | ---: |
| `Hello` | `Hello. What would you like to discuss?` | 0 |
| `I feel worried` | `Why do you feel worried?` | 0 |
| `My mother worries me` | `Tell me more about your family.` | 1 |
| `unrelated` | `Earlier you mentioned your mother worries you. Can you say more about that?` | 0 |
| `Bye` | `Goodbye.` | 0 |

FAMILY wins the third turn, but MY independently queues its reflected suffix.
The fourth turn recalls that topic immediately. This deliberately differs from
the recovered listing's collection and recall conditions (see
[HISTORY.md](HISTORY.md)).

## Other preserved contracts

The existing `tests.lisp` assertions cover:

- Normalization, contraction expansion, Unicode scalar preservation and exact
  input bounds, including checking the reason for each limit error.
- Whole-clause matching, shortest-prefix search, empty captures, whole-word
  groups, priority ties and first acceptable clause selection.
- Response rotation/wrap, fresh-session one-shot replies and session isolation.
- Memory FIFO order, deduplication without age refresh, eight-topic eviction,
  independent collection, recall and fallback counter behavior.
- Reset, blank/quit state preservation, invalid-input state preservation,
  input immutability and code-like text being treated only as text.
- Inspectable procedure docstrings and the worked GUIDE conversation.

The optional host adapter additionally checks both actual evaluators,
quiet/cached loading, guarded directory/example execution, file-backed dialogue
and compiled CLI stdin/quit/EOF/oversized-input recovery.
It is development tooling outside `nlp/eliza/`, not a runtime dependency.

## Reproduce

From the `lisp-wdos` repository root with sibling `wdos` available:

```sh
node tests/eliza/run-eliza-tests.mjs
node tests/eliza/host/relocation-checks.mjs
node ../wdos/bin/wdos.mjs nlp/eliza/example.lisp
git diff --check -- nlp/eliza
```

The host adapter accepts `WDOS_ROOT` for a different wdos checkout.

Phase 1 validation on 2026-12-15:

| Check | Result |
| --- | --- |
| Reference and compiled evaluators through the host adapter | Full 138-check Lisp suite and quiet-load/file-backed dialogue checks pass |
| Direct compiled CLI suite | `ELIZA: 138 checks passed.` |
| Compiled CLI interaction through the host adapter | Stdin, quit, EOF and oversized-input recovery pass |
| Direct compiled finite example | All five turns match the table above |
| Scoped whitespace check | `git diff --check -- nlp/eliza` passes |

Inside a wdos VM with this project mounted at `/home`:

```lisp
(run-file "tests/eliza/tests.lisp")
(run-file "nlp/eliza/example.lisp")
```

When behavior intentionally changes, review affected expected strings and explain
why; do not regenerate them from the implementation. Future profiles must keep
this default baseline passing unless an explicitly documented default-policy
change is approved. Headless success is not historical or physical UI proof.
