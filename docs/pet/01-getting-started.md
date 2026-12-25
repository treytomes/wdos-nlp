# Getting started

The M0 example answers a narrow question: which authored goals are supported by
the pet's measured hunger/energy and observed food/bed affordances?
For actions and physiology use the [M2 simulator](05-simulation.md) in a separate fresh VM.

## Prepare a fresh VM

Use a compatible WDOS checkout and mount the **whole `wdos-nlp` repository**
at virtual `/home`. Pet's relative imports need `nlp/expert/` alongside `pet/`;
mounting only the `pet` folder is insufficient.

Use a fresh VM with no caller-owned Expert knowledge or session. Importing Pet
is quiet and does not open a session. Opening a context then reserves one
exclusive Expert lease and a private ephemeral directory under virtual `/tmp`.
No home-init edits or installation are required.

## Run a finite cycle

**WDOS Lisp:**

```lisp
(require "/home/pet/cognition.lisp")
(call-with-pet-cognition
  (lambda (c)
    (write (pet-cognition-step! c 0 80 20 "bowl" "bed"))
    (newline)
    (write (pet-cognition-step! c 1 10 90 "bowl" "bed"))
    (newline)))
```

The first receipt contains goals `("feed" "rest")`. The second contains `()`,
because the new readings no longer support either need. Both receipts have
status `complete`; this means the reasoning step completed, not that an action
was performed.

`call-with-pet-cognition` closes its context on normal return or ordinary error
unwind. Keep contexts local; do not use the raw legacy `observations.lisp`
adapter or mutate Expert directly while an owned context is active.

## Inspect the reasoning

**WDOS Lisp, after the import above:**

```lisp
(call-with-pet-cognition
  (lambda (c)
    (pet-cognition-observe! c 80 20 "bowl" "bed")
    (pet-cognition-reconcile! c)
    (write (pet-cognition-goals c))
    (newline)
    (write (pet-cognition-reasons c 'hungry "true"))
    (newline)))
```

Reasons describe Expert supports, not an executed action trace. Goals and
reasons require explicit reconciliation after observations change.

Continue with [cognition and ownership](02-cognition.md), or
[run the headless checks](03-validation.md).

[Guide index](README.md)
