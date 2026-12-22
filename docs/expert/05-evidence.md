# 5. Time, confidence and sources

[Previous](04-inference.md) · [Contents](README.md) · [Next](06-sessions.md)

## Read an annotated claim

**Expert input:**

```text
has-temperature-2m(Paris,10.4) @ 2026-12-21 09:00:00 ~ 80% # example/weather 2026-12-21
has-temperature-2m(Paris,?value) @ ?when
```

| Part | Meaning |
| --- | --- |
| `has-temperature-2m(Paris,10.4)` | Triple |
| `@ ...` | Written validity moment or span |
| `~ 80%` | Confidence, 0 through 100 in `.kb` syntax |
| `# example/weather ...` | Supplied source endpoint and fetched day |

Here `example/weather` is deliberately **authored example metadata**. Typing it
does not authenticate a provider or fetch weather.

Omitted time means unrestricted validity; omitted confidence means 100%;
omitted source means unknown/unspecified. No user, provider, clock or location
is inferred from omission. `@ ?when` binds an actual selected written window,
not a fabricated timestamp.

## Identity is finer than a triple

Two readings can have the same subject, predicate and value but different
written times, strengths or endpoints. They remain individual evidence claims.
Exact assertion repeats are idempotent. Same-endpoint refresh can update a
nonolder fetched stamp in place; a different endpoint is not that refresh.

Retraction/correction identifies the particular claim. Triple-only removal in
the legacy API is deliberately broader. A logical-value projection can group
equal bindings while retaining all attached evidence; it must not erase sources.

## Two time systems coexist

Authored literal moments/spans use inclusive containment. Numeric core intervals
are half-open:

```lisp
(expert-assert-claim 'sensor 'reading 10 '(interval 0 10) 4/5)
```

That numeric interval includes 0 but not 10. It is not a Unix timestamp or
equivalent to a `.kb` wall-clock span. Do not convert endpoints with an epsilon.
Exact written-time identity and normalized diagnostic comparison are distinct.

Calendar arithmetic is Gregorian. Short annotation dates select day 1 and short
times select second 0. Mixed clock/calendar axes and unsupported zone forms
refuse instead of guessing.

Date-dependent questions need an explicit as-of day. Clock expressions need
one trusted snapshot per question: canonical wall datetime, machine UTC offset
in seconds, and any verified place-offset/day rows. There is no default place
lookup or implicit `Date.now()` substitution.

Derived windows come from actual child answers. The selected reference window
policy uses half-open intersection or an enclosing hull when disjoint; an
explicit union policy retains separate windows. Literal inclusive matching
remains separate. Inspect the selected policy rather than assuming all APIs
have identical temporal semantics.

## Certainty factors are not probabilities

The Lisp core supports signed certainty factors and its established threshold
policy (default 0.2). Negative and inconclusive evidence is not ordinary positive
truth. Canonical `.kb` confidence cannot represent signed core CFs.

Compatible derived contributions combine only within the same conclusion,
normalized window **including endpoint convention**, and exact full source
tuple. Unspecified source combines only with unspecified source.

For example, compatible 50% and 60% rule contributions give an 80% consensus
claim under the retained EMYCIN formula. Both original strengths and proof paths
remain visible. A 50% rule proof does not become an 80% rule proof. Different
windows, endpoints or fetched stamps do not enter one fold; base claims are not
overwritten by derived consensus.

This policy does not establish statistical independence or calibrated
probability. Distinct correlated paths still follow the existing CF model.

`--min-confidence` labels a selected weak answer “a guess”; it does **not**
change the core threshold or filter the query. Explicit reference confidence
views are a separate policy, not a global threshold trick.

## Report disagreement honestly

Use `/why` to inspect leaves and contributions and `/conflicts` to see supported
dissent. Ordinary authored multivalued relations are not automatically conflicts.
Old provider facts may answer when refresh fails, but selected stale leaves must
be labelled stale. A stale source stamp is not a new successful request.
