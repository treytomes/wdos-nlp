# 2. Facts, rules and questions

[Previous](01-getting-started.md) · [Contents](README.md) · [Next](03-domains.md)

## A fact has two fields

**Expert input:**

```text
is-parent-of(alice,bob)
has-age(bob,24)
has-name(bob,"Bob Smith")
```

Read the first line as “Alice is a parent of Bob.” The internal triple is
`(subject predicate object)`, although the file spelling puts the predicate
first. Predicates have exactly two nonempty fields and lowercase names beginning
with a letter. Names and paths are case-sensitive.

Bare words are text values. Numbers are numbers; quoted numerics are text.
`24` and `"24"` are not interchangeable under a numeric schema.

`//` starts a comment outside quoted text:

```text
has-url(bob,"https://example.org/bob") // this URL is data, not a request
```

A fact does not read a URL, execute Lisp, or automatically fire the forward
network.

## A variable makes a question

```text
is-parent-of(alice,?child)
is-parent-of(?parent,bob)
is-parent-of(?parent,?child)
```

`?child` and `?parent` are variables. Repeating a variable requires its bindings
to agree. A quoted `"?child"` is literal text.

A ground call in the session **asserts** a fact. To check an already-ground
proposition without asserting it, use a transient group, for example:

```text
and(is-parent-of(alice,bob))
```

Or use the Lisp query API. This distinction matters when testing negative cases:
typing a ground call is not a harmless membership test.

## Write the conclusion before the premises

```text
is-grandparent-of(?a,?c) => and(is-parent-of(?a,?b),is-parent-of(?b,?c))
```

The arrow means “the head follows from the body,” not “execute the head, then
the body.” A comma-delimited body is also an implicit conjunction. Conditions
run in order: establish values before comparing them or testing an absence.

```text
is-sibling-of(?a,?b) => and(is-parent-of(?p,?a),is-parent-of(?p,?b),not-equal(?a,?b))
```

Rules can continue across physical lines inside parentheses or after the arrow
in domain files. In a notebook, prefer one complete rule line for clarity.

## Combine and constrain

| Form | Meaning |
| --- | --- |
| `and(A,B)` | Both conditions hold |
| `or(A,B)` | At least one alternative holds |
| `not(A)` | The current bounded search/snapshot has no proof of A |
| `equal(?x,?y)` | Domain binding equality, including free aliases |
| `not-equal(?x,?y)` | Inequality |
| `less-than`, `greater-than` | Numeric comparisons |
| `less-than-or-equal`, `greater-than-or-equal` | Inclusive numeric comparisons |

`not` is an absence test, not a universal real-world negative fact. Bind shared
variables first. Its local existential variables do not leak into later
conditions.

Whitelisted numeric expressions include `add`, `subtract`, `multiply`, `divide`
and `round`:

```text
has-fahrenheit-value(?p,?f) => and(has-temperature-2m(?p,?c),equal(?f,add(divide(multiply(?c,9),5),32)))
```

An unresolved/nonnumeric argument or zero divisor has no value. Unknown nested
calls refuse; they are not evaluated as Lisp. `round` uses half-away-from-zero
ties with integral precision -12 through 12. Fractional/out-of-range precision
has no value, rather than being truncated or capped.

## Practice

Add `is-parent-of(carol,dana)`, then ask `is-grandparent-of(bob,?who)`.
Expect `dana`. Ask `is-grandparent-of(?who,carol)` and expect `alice`.
Inspect `/facts` and notice that the query did not add a grandparent fact.

Search is bounded by depth and visited guards, not complete Prolog tabling.
Fully open symmetric queries can miss a reversed answer that a ground or
explicit-forward query can prove. A missing answer is not proof of impossibility.
