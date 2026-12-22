# Cognition and ownership

## Truth, observations and goals

The future Lisp model owns physiology and world truth. The current adapter
accepts a complete observation snapshot; rules do not read sensors or mutate
world state.

The fixed subject is `"pet"`. The [domain](../../pet/domain/rules.kb) contains
six acyclic rules:

- Hunger at least 60 supports `hungry`.
- Energy at most 30 supports `exhausted`.
- A need plus the corresponding observed resource supports an opportunity.
- Feeding/resting opportunities support the authored goals `"feed"`/`"rest"`.

The adapter injects readings, not those derived conclusions. It explicitly
reconciles forward inference and then backward-queries goals. Returned goals are
sorted names, **not ranked actions or an automatic plan**. Missing observation
is not evidence that a resource is absent.

## Public API

Import `pet/cognition.lisp` before using these procedures.

| Call | Contract |
| --- | --- |
| `(pet-cognition? value)` | Recognize a Pet cognition context. |
| `(call-with-pet-cognition procedure)` | Open, pass one context to the callback, and close on return/unwind. |
| `(pet-cognition-open)` | Acquire an empty VM's exclusive lease and scratch directory. |
| `(pet-cognition-close! c)` | Close the owned context and remove its scratch file/directory. |
| `(pet-cognition-cancel! c)` | Close once, returning `#t`; repeated cancellation/closed contexts return `#f`. |
| `(pet-cognition-observe! c hunger energy food bed)` | Replace changed observations; return `#t`, or `#f` for an identical snapshot. |
| `(pet-cognition-reconcile! c)` | Explicitly reconcile the current domain. |
| `(pet-cognition-goals c)` | Return supported goal names after reconciliation. |
| `(pet-cognition-reasons c predicate value)` | Inspect support for a triple with subject `"pet"`, e.g. `'hungry` and `"true"`. |
| `(pet-cognition-statistics c)` | Return an alist with snapshots, epochs, history and Expert network statistics. |
| `(pet-cognition-step! c tick hunger energy food bed)` | Observe, reconcile and query; return a copied tick receipt. |

Hunger and energy must be exact integers in 0..100. Food/bed are `#f` or strings
of 1..32 printable ASCII characters without double quotes. IDs stay text even
when they look numeric. Invalid snapshots refuse before publication.

`step!` ticks are exact integers in 0..2147483647 and must strictly increase after
the first successful receipt. Receipt fields are `tick`, `changed`, `status`
(`complete`) and `goals`. Only one internal receipt is retained; mutating a
returned receipt does not change the internal tick. An unchanged observation can
advance the tick without rewriting facts.

These ticks label reasoning calls. They do not currently advance age or
metabolism. Facts are timeless; numeric interval/calendar queries are not used.

## Snapshot lifecycle

Each changed snapshot is parsed and schema-validated, written as data to one
private VM `/tmp/.../current-facts.kb` file, and published through
`expert-session-component!`. Public facts replacement clears Undo. The selected
non-retained mode rebuilds the bounded domain and discards obsolete derived
supports; it does not reopen the lease on every tick.

The scratch file is replaced, not appended, and bounded to 2048 characters.
Directory admission tries at most 16 names. Cleanup deletes only its file and
empty directory; unknown entries are never recursively removed. There is no
atomic write, concurrent-writer protection or arbitrary-effect rollback promise.

## Refusals are not empty answers

- Dirty goals/reasons refuse with `pet cognition requires reconciliation`.
- Inference faults quarantine further ordinary operations; use owned cleanup,
  then a fresh VM. A fault is not reported as `()`.
- Nonempty or already-owned Expert state refuses admission.
- Foreign KB mutation refuses operations and destructive cleanup; the adapter
  does not reset caller state to recover its lease.
- Closed/cancelled contexts cannot be reused. Cleanup/file failures remain visible.

Names prefixed `%pet-` are implementation details, not application APIs.
Do not serialize contexts, session handles or transient proof identities as
future Pet persistence data.

[Previous: Getting started](01-getting-started.md) ·
[Next: Validation and limits](03-validation.md) · [Guide index](README.md)
