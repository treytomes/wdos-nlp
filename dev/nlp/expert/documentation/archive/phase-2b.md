# Phase 2b — bounded domains and backward semantics

**Current update:** [Phase 4](phase-4.md) implements literal annotations, proofs
and canonical writers. The then-required annotation refusals below are
deliberately superseded; malformed/rule negative coverage remains at 233 checks.

Implemented **2026-12-16**. The Phase 2b done criteria are fulfilled: the
unchanged frozen domain loads, fixed-date answer sets pass in both actual VMs,
and invalid components leave the active domain unchanged. This is **not**
full micro-expert parity, forward inference or explanation acceptance.

## API and ownership

```lisp
(require "/home/nlp/expert/domain/init.lisp") ; quiet, no domain load/inference
(expert-domain-load! "/home/nlp/expert/domains/family") ; replaces this VM's KB
(expert-domain-query "is-uncle-of(?x,tim)" "2026-12-16")
(expert-domain-query "has-age(tim,?n)" "2026-12-16")
(expert-domain-assert! "has-temperature-2m(test-place,10.4)")
(expert-domain-query "has-fahrenheit-value(test-place,?n)" "2026-12-16")
```

The three pure readers take **filename, text** and return
`(kind filename ((original-line entry) ...))`:
`expert-domain-read-schema`, `expert-domain-read-facts`,
`expert-domain-read-rules`. `expert-domain-stage` takes those three documents,
in that order, and returns `(schema-map schema-document facts-document
rules-document)`. `expert-domain-install!` revalidates this staging value before
installation. `expert-domain-load!` reads the exact three component filenames
from an explicit virtual directory. File input is bounded and port-scoped.

`expert-domain-assert!` accepts one untimed fact, checks schema and both unique
directions, and refuses clashes; it does **not** silently replace a previous
value. Session correction/undo belongs to Phase 8. The old `expert-assert-spo`,
`expert-eval-query`, reset and legacy family APIs keep their old contracts;
they are not schema-aware domain admission APIs. Legacy resets do not clear
domain schema metadata. All state remains one KB per fresh VM.

## Reader contract and limits

Runtime implementation is only Lisp in `domain/`: reader, schema, goals,
consistency and explicit loader. No Lisp `read`, `eval`, `load` of `.kb` input,
dynamic procedure lookup, MiniScript dependency, home-init installation or I/O
on import. Node only stages fixtures and runs actual wdos kernels.

Limits are **262144 scalar characters/document, 8192/entry, 1024 entries,
24 nested calls/goals, 256 characters/name or numeric token, 256 expanded
alternative paths**, and numeric input/results of magnitude at most `1e100`.
Binding-chain traversal is cycle-checked and bounded to 256 links. File input
stops at the document limit before accumulating an unbounded string. These are
target hardening limits, not reference limits or a hostile-VM sandbox promise.

Physical LF/CRLF lines, absent final newline, blanks, quote-aware `//` and
parentheses, and trailing `=>` continuations are supported. Diagnostics use the
original first entry line, including failures discovered during staging.
Quotes have **no escape convention**; multiline or embedded quotes refuse.
Quoted commas, arrows, parentheses, comment markers and annotation markers
remain literal text. Every call has exactly two nonempty fields except ordered
and/or groups and unary not. Predicate sections are lowercase letters/digits,
first character a letter, with no empty hyphen sections.

Text, including dates and the domain boolean words `"true"`/`"false"`, stays
strings. Only admitted bounded predicates/variables and fixed whitelisted
operators are interned. Quoted `"?x"` is text; unquoted `?x` is an engine variable
symbol (not a new record type). Variables use a restricted lowercase
letter/digit/hyphen name grammar, unlike the reference's broad `?text`.
Numbers use the source mantissa/exponent grammar, not permissive prefix
conversion: leading `+`, incomplete exponents and malformed numerics remain
**text**, and a number schema then refuses them. Numeric exactness is a wdos
representation detail; domain matching/equality/dedup use numeric value equality,
while `"24"` remains distinct from either numeric `24` or `24.0`.

Explicit differences from the pinned parser:

- Follow quote-aware implementation/tests rather than first-`//` prose.
- Require a letter first and nonempty hyphen sections, despite permissive BNF.
- Refuse variable predicates in this authored/query API; future session work
  may provide a separate variable-predicate policy.
- Require exactly one structural arrow; quoted arrows remain valid.
- Refuse nonwhitelisted nested calls rather than the source's fallback to text;
  quote literal parentheses. No unknown call is ever invoked.
- Schema primitive types plus enums (including singleton enums) are accepted;
  enum separator whitespace is trimmed. Empty/quoted enum members refuse.
- All unquoted `@`, `~`, `#` annotations explicitly refuse, including standalone
  fixtures. **Phase 4** owns their metadata/round-trip semantics; rules prohibit
  annotations rather than accepting a future fact extension.

## Rules, schema and time

`predicate(subject, object)` maps to `(subject predicate object)`.
`head => body` means the head follows **from** the body. Comma conjunction and
nested and/or preserve order. Constraints translate to distinct `domain-*`
operators; old Lisp comparison-only `equal` and old not safety are unchanged.

Domain equality unifies both free sides into an alias; later binding propagates
through it. Expressions must already have resolved numeric operands; equality
does not solve arithmetic backwards. Existing occurs checks remain in use,
with cyclic caller environments refused. The common registry and additional
pure rule check prevent direct tagged rule registration from bypassing
alias-aware head safety. Or guarantees only bindings available in every branch.
Domain not searches existential locals and returns **only** the incoming
environment, never local bindings. A variable appearing only under not cannot
bind the head. Unrelated Lisp rules still reject free variables under old not.

Only `add`, `subtract`, `multiply`, `divide`, two-argument `round` are evaluated,
recursively and without host eval. Unresolved, nonnumeric, zero-divisor,
unsupported precision and out-of-bound results have **no value**, distinct
from a successfully evaluated false text. Comparisons are numeric-only.

Rounding is explicitly **half away from zero**, with integral decimal places
`-12..12`; fractional/out-of-range places have no value. The pinned
`triples.ms:1236–1245` delegates ties/precision to MiniScript and its docs establish
`round(2.567,2) = 2.57`, not a portable tie oracle. Supplemental inspected C++
implementations (`miniscript/.../MiniscriptIntrinsics.cpp:540–545` and
`hyperspace/miniscript2/cpp/core/CS_Math.h:32–34,94–97`) use `std::round`;
the latter generated intrinsic truncates precision and caps positive places
at 15, whereas C# uses `Math.Round`. Those checkouts are **not pinned
micro-expert execution evidence**. Our bounded precision policy and C++ tie
choice are deliberate, tested decisions, not full cross-host rounding parity.
No MiniScript baseline was manufactured or interpreter bootstrapped.

**Update 2026-12-17:** `g4-reference.md` records 40 independent vectors from the
now-available SHA-pinned MiniScript 2 C++ runtime and pinned micro-expert evaluator.
Both actual wdos value adapters match 32 within stated tolerance; eight precision
policy differences remain. Ordinary half-away ties now have runtime evidence.
This does not retroactively claim universal rounding or all query/forward/proof parity.

`years-since` uses a caller-supplied canonical as-of date, never a monotonic or
implicit host clock. It counts birthdays, rejects future/impossible dates,
and counts a Feb-29 birthday on **Mar 1** in nonleap years. Like the source,
birth input may be `yyyy-M[-d]`, with absent day meaning the first; typed schema
date fields remain strictly canonical. Date/time/datetime checks validate
Gregorian leap years, positive four-digit years and real clock ranges.

Schema is data, never inferred facts. Duplicate schema definitions are
last-wins; unknown predicates are permitted. Loaded/asserted base facts and
concrete query/rule fields must fit; variables remain admissible. Rule/schema
consistency checks every alternative, scalar literals, arithmetic/date
restrictions and equality aliases; not's type restrictions remain scoped.
This admission is deliberately stricter than the source's file-only parser.

Unique fields work in either direction and compare scalar values by type/value,
not overlapping intervals. The pure `expert-domain-unique-clash?` extension
helper accepts claims `(triple written-at)` and compares **exact written-at
identity**, including absent versus present and spelling differences.
Phase 2b installed facts are untimed; accepting timed claims is deferred.
Repeated equal values are not clashes. Unique on any rule-concluded predicate
refuses before mutation.

## Lifecycle and later adapters

Staging does not change active stores, rules, schema, counters, listeners or
memo. Installation uses existing reset/assert/rule/replacement hooks; it clears
derived working memory and never forward-fires. All document/component
validation failures are pre-commit and preserve active identity/state.
Arbitrary **user hook failures during the commit are not rollback-safe**; this
is not a general mutation transaction or cancellation durability guarantee.
Do not install untrusted callbacks or interpret process termination as cleanup.

Domain questions isolate legacy memo state on entry/ordinary unwind, since
as-of calendar is not a legacy memo-key field. Scoped numeric unification and
variant branch-cycle keys restore afterwards. Variant keys normalize free
variables positionally and prevent the marriage symmetry rule from endlessly
freshening; this is **not** complete tabling/left-recursive Prolog inference.
Legacy depth/visited/memo behavior and its two expected warnings remain unchanged.

Future forward and explanation modules should:

1. Classify tags using `expert-builtin-goal?`; never report arithmetic/equality/
   calendar/negation tags as missing fact predicates.
2. Reuse `%expert-domain-constraint-env` (goal/env -> env or #f) and the explicit
   as-of parameter snapshot. Forward adapters must retain alias bindings and
   existing support/CF provenance, not call a same-named host procedure.
3. Use incoming-only domain-not scope and the shared validators/type admission;
   joins/absence invalidation and full proof nodes remain Phase 3/4 work.
4. Keep temporal written-at/provenance separate from engine half-open support
   intervals. Do not epsilon-convert inclusive spans or drop confidence/source.

The extension tables in core/backward register **distinct names** and cannot
replace legacy built-ins. There is no fake forward evaluator, explanation API
or derived proof implementation. Domain constraints preserve incoming supports;
full built-in proof/trace presentation is deferred, while existing tracing can
already observe the registered tagged goals.

## Executed evidence

From the lisp-wdos repository root:

```sh
node dev/nlp/expert/run-phase2b.mjs
node dev/nlp/expert/run-phase2.mjs
node dev/nlp/expert/run-phase1.mjs
node dev/nlp/expert/review-inventory.mjs
```

| Acceptance | Reference | Compiled |
| --- | ---: | ---: |
| New domain suite | **233/233** | **233/233** |
| Preserved Phase 2 suites | **486/486** | **486/486** |
| Phase 1 probes | **30/30** | **30/30** |

The new suite uses the independent frozen `expected.json` hand-derived family
sets/ages/conversions and pinned source grammar/schema semantics, not generated
oracles. It reads **all three unchanged files**, 54 facts/18 rules/50 schema
entries, and checks siblings, uncles/aunts, grandparents, only-child, symmetric
marriage, age groups, equality propagation, all 15 ages and injected conversions.
Focused checks cover malformed/oversized input, original-line diagnostics,
annotation refusals, calendar/leap boundaries, primitive/enum types, both unique
directions/exact temporal identity, late/schema/rule/file failures, no code
execution, quiet cached imports, distinct false/quoted values, safe alias/occurs,
no local leakage, no derived mutation and no loaded forward entry.

Each selected suite/VM, including focused invocations, runs in a fresh bounded
child process (90 seconds, 1 MiB output), actual `/home/nlp/expert` memory VFS
layout and existing wdos `typeLines` kernels. The runner independently verifies
the three pinned hashes/byte lengths and exact positive summaries/PASS counts,
rejecting errors, warnings, stderr, missing/unknown/empty selections. The
compiled transcript host retains its own 60-second deadline. No VM budgets,
runtime/compiler files, source fixtures or personal live app were changed.

Runtime is the adjacent **working tree** wdos, Node `v25.8.2`, not a certified
clean runtime release. Original Pharo 848-check captures and the three explicitly
deferred report checks are untouched. No service, native UI, performance,
annotation round trip or broader host parity claim follows from these checks.
