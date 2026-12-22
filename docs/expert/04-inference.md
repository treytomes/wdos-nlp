# 4. Inference and explanations

[Previous](03-domains.md) · [Contents](README.md) · [Next](05-evidence.md)

## Backward search answers the current question

With the first-family facts and rule:

```text
is-grandparent-of(alice,?who)
```

Expert looks for premises supporting this question. It can answer without
publishing every rule consequence. Querying, asserting, loading and Undo do not
automatically run forward inference.

If a premise is missing, the interactive adapter can offer a guided question.
Answer the requested field, not an invented conclusion. Blank input, decline,
`/cancel` or EOF stops the ask. Invalid values are retried only within bounded
limits. A confirmed premise is new authored knowledge, not an inferred proof.

## Forward inference publishes consequences explicitly

**Expert input:**

```text
/network
/forward is-grandparent-of
/why is-grandparent-of(alice,carol)
```

`/network` selects retained incremental edits for the current owner; it does
not infer or load a domain. `/forward [PREDICATE]` explicitly advances the actual
forward network. The optional predicate selects the report; do not treat it as
permission to avoid validating the rest of the network.

The Lisp forward entry is also optional:

```lisp
(require "/home/nlp/expert/forward-chaining.lisp")
(expert-assert-spo 'alice 'parent 'bob)
(expert-defrule (?a ancestor ?b) (?a parent ?b))
(expert-run-inference)
(expert-eval-query '(alice ancestor ?who) '())
(expert-justifications-for-fact '(alice ancestor bob))
```

Use a fresh legacy KB for this example, not a live owned session.

## Inspect reasons, not just values

`/why QUESTION` reports actual selected supports and contribution strengths.
`/conflicts` reports supported confidence/source disagreement, not every
ordinary multivalued relation as a contradiction.

In Lisp, explicitly load proofs:

```lisp
(require "/home/nlp/expert/domain/explanation.lisp")
(expert-domain-prove "is-uncle-of(?who,tim)" "2026-12-16")
(expert-domain-explain "is-uncle-of(george,tim)" "2026-12-16")
```

These calls assume the family is already loaded. A proof is a selected rule
and support path. A claim is evidence-bearing knowledge. A binding is a logical
answer value. Their counts need not be equal.

## Retract and reconcile

```text
/retract is-parent-of(bob,carol)
/forward is-grandparent-of
/why is-grandparent-of(alice,carol)
```

After reconciliation, the removed premise cannot continue supporting that
grandparent conclusion. Other independent support paths can keep it alive.
Until explicit reconciliation, retained inspection can contain dirty/stale
data; stale evidence is not current truth.

Structured retained APIs provide copied facts, derived rows, reasons, proofs
and statistics; see [Lisp integration](10-lisp-api.md). Raw negative or
inconclusive scopes remain inspectable.

## Draw a graph without changing knowledge

```text
/mermaid
/mermaid all
```

Default/BASE includes authored claims. ALL also includes retained derived
evidence. Neither command infers or writes. A visual edge can represent several
metadata-bearing claims; visual deduplication is not evidence merging.

In a notebook, put `/mermaid all` in its **own code cell** to get Mermaid text
and SVG image output. In a multi-command cell it produces text only.
Static SVG has generated IDs, local arrows and escaped metadata, not external
images or executable content.

```text
/export-diagram /tmp/new-family-graph
```

This explicit command creates a fresh `.mmd`/`.svg` pair, after prevalidating
both outputs and destinations. It refuses existing destinations and is not
atomic: a storage failure may leave one complete file and a prefix of the other.
