# Owned engine/domain contexts

`context-state.lisp` and `domain/context.lisp` add explicit independent
backward-only contexts without changing the legacy singleton API. The
ELIZA Phase23 [integration contract](../../eliza/docs/EXPERT.md) specifies
state coverage, supported structured queries, limits, staged publication,
fault recovery and portable data snapshots.

## Generic API

```lisp
(require "/home/nlp/expert/domain/context.lisp")
(define schema (expert-domain-read-schema "schema.kb" "link(text,text)"))
(define rules (expert-domain-read-rules "rules.kb" ""))
(define a (expert-domain-context-open "example/1" schema rules))
(define b (expert-domain-context-open "example/1" schema rules))
(expert-domain-context-admit! a '(("one" link "two") #f 1 #f))
(expert-domain-context-query a '("one" link ?value))
(expert-domain-context-query b '("one" link ?value))
(expert-domain-context-evidence a)
(expert-domain-context-release! a)
(expert-domain-context-release! b)
```

The first query completes; the second has no answer. They do not install either
KB in the process-global default. No files are read by these constructors when
the caller supplies reader documents.

Other APIs are `expert-domain-context-admit-group!`, `-claims`, `-retract!`,
`-replace!`, `-correct!`, `-undo!`, `-reset!`, `-version`, `-revision`,
`-snapshot`, `-restore` and `-recover!`. Correction changes confidence on one
exact core claim, not arbitrary object replacement. Source endpoint identity
is the core identity; updated fetched metadata refreshes that evidence in place.
Changing schema/rules/version requires explicit new construction.

`expert-domain-context-stage-claims owner claims` returns a verified independent
candidate without changing `owner`. Phase27 uses it to publish only after
complete reply/trace construction. The caller must publish its owned model or
release the candidate on unwind; no global KB swap or forward inference occurs.

The `expert-state-module` source macro routes selected state cells only:
quoted terms/diagnostic strings and the engine's algorithms remain intact.
Existing direct globals outside an owner scope continue to address the legacy
default. Low-level callers use `expert-context-call`, not temporary global KB
rebinding. The singleton `expert-session-open` and provider/application layers
are not supported inside this selected domain-context API.

Run `nlp/expert/test/test-contexts.lisp` explicitly or the focused
`node dev/nlp/run-eliza-expert-tests.mjs`. The latter stages only disposable
source data and verifies both VMs, CLI and fresh-worker snapshots.
