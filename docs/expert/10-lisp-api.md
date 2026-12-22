# 10. Embedding the Lisp library

[Previous](09-services.md) · [Contents](README.md) · [Next](11-troubleshooting.md)

Load only the modules your program needs. Imports are quiet and initialize
empty stores; they do not install demos, start input loops, infer, save or grant
network authority. cog-lisp libraries introduce global names, not enforced
namespaces. Expert-owned APIs use `expert-*`.

## A finite core query

**wdos Lisp**, in a fresh legacy KB:

```lisp
(require "/home/nlp/expert/init.lisp")
(expert-assert-spo 'alice 'parent 'bob)
(expert-assert-spo 'bob 'parent 'carol)
(expert-defrule (?a grandparent ?c) (?a parent ?b) (?b parent ?c))
(expert-eval-query '(alice grandparent ?who) '())
```

The result is a list of binding environments, potentially carrying additional
proof/claim metadata, not simply a list of object names. Use
`expert-walk '?who env` for a selected value. Symbols here are intentional:
domain `.kb` bare text instead becomes strings.

## Core operations

| API | Meaning |
| --- | --- |
| `expert-assert-spo s p o [cf [timeframe [source]]]` | Compatible plain/CF assertion |
| `expert-assert-claim s p o [timeframe [cf [source]]]` | Explicit individual metadata |
| `expert-retract-claim` with corresponding metadata | Exact claim removal |
| `expert-correct-claim s p o at old-cf new-cf [source]` | Exact in-place strength correction |
| `expert-retract-fact s p o` | Whole-triple removal |
| `expert-base-claims`, `expert-fact-claims s p o` | Copied authored claim data |
| `expert-eval-query goal environment` | Backward query |
| `expert-eval-query-at goal environment time` | Explicit time-filtered query |
| `expert-query-projected` / `expert-project-solutions` | Logical-value grouping retaining evidence |
| `expert-run-inference` | Explicit retained forward inference |
| `expert-reset-derived-state` | Ordinary-error reset, not rollback |
| `expert-prove`, `expert-prove-paths` | Selected proof/individual contribution paths |

Metadata claim shape is `(triple timeframe cf source)`. Notice the different
optional argument order of `assert-spo` and `assert-claim`.
Plain legacy CF assertion corrects only an unambiguous unrestricted unspecified-
source claim; new window/source/strength evidence is not a triple-wide overwrite.

OAV frames/inheritance, signed CFs, rule confidence/salience and localized
distinct-binding `count`/`sum` belong to the Lisp engine. Do not advertise them
as arbitrary `.kb` grammar or assume canonical export can represent them.

## Owned session data and retained networks

Use `expert-session-open` only with an empty singleton KB, and close on unwind.
Its API includes `expert-session-assert-data!`, `-retract-data!`,
`-correct-data!`, `-query-at` and `-project`.

```lisp
(require "/home/nlp/expert/session/init.lisp")
(define s (expert-session-open))
(expert-session-network-open! s)
(expert-session-network-add! s '(("a" p "b") #f 1 #f))
(expert-session-network-rules! s '(((?x q ?y) ((?x p ?y)) 1/2 0)))
(expert-session-network-advance! s)
(expert-session-network-derived s 'q)
(expert-session-network-reasons s '("a" q "b"))
(expert-session-close! s)
```

This requires a fresh VM, separate from the earlier core example.
`network-hold!` accepts 1–32 structured add/retract/correct edits as one
prevalidated undo group. Accepted mutation enables retained mode; advancement
stays explicit. No-op edits create no history.

Copied `(origin carrier status)` inspection rows distinguish authored,
positive, negative, inconclusive and stale evidence. Reasons are actual
activation records, not a freshly re-run chainer. Inspection does not reconcile.
Schema replacement is a whole-network boundary, not an incremental fact delta.

## Independent backward-only contexts

Use contexts when multiple owners need backward queries in one VM without
installing their state into the legacy global KB:

```lisp
(require "/home/nlp/expert/domain/context.lisp")
(define schema (expert-domain-read-schema "schema.kb" "link(text,text)"))
(define rules (expert-domain-read-rules "rules.kb" ""))
(define a (expert-domain-context-open "example/1" schema rules))
(define b (expert-domain-context-open "example/1" schema rules))
(expert-domain-context-admit! a '(("one" link "two") #f 1 #f))
(expert-domain-context-query a '("one" link ?value))
(expert-domain-context-query b '("one" link ?value))
(expert-domain-context-release! a)
(expert-domain-context-release! b)
```

Results are alists with `status`, `answers` and `work` fields. The first query
has status `complete` and an evidence-preserving answer for `"two"`; the second
has status `no-answer` and an empty `answers` list. `unsupported`, `incomplete`
and `quota` are distinct from no-answer. Supplied reader
documents mean these constructors read no files. Always release your owners.

The domain-context family also includes `admit-group!`, `claims`, `retract!`,
`replace!`, `correct!`, `undo!`, `reset!`, `version`, `revision`, `snapshot`,
`restore` and `recover!`. Correction changes one exact claim's confidence.
Changing schema/rules/version requires constructing a new context.

`expert-domain-context-stage-claims owner claims` builds a verified independent
candidate without changing the owner. Publish your own model only after reply/
trace construction succeeds; otherwise release the candidate.

Low-level `expert-context-call` routes selected state cells to an explicit
owner. Do not temporarily rebind global KBs as a context switch.
This API is backward-only: singleton sessions, provider orchestration and
retained forward sessions are not supported inside it.

ELIZA's separate [integration contract](../eliza/EXPERT.md) documents
its structured templates, evidence and portable snapshots. Free user text must
not become Lisp code or arbitrary rule templates.
