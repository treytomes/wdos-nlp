# Frozen `.kb` contract

This is the original frozen **decision matrix**, with Phase 2b implementation
status updated below. Exact APIs, limits and intentional differences are in
[`phase-2b.md`](phase-2b.md); current annotation metadata/writer decisions are in
[`phase-4.md`](phase-4.md).
Actual explicit forward integration is now tested in [`phase-3.md`](phase-3.md):
optional `domain/forward.lisp`, retained-fact adapters, binding equality,
whitelisted expressions, explicit calendar and snapshot-aware existential not.
Backward-only imports remain unchanged. Phase 4 deliberately evolves valid fact
annotations while retaining malformed and rule/schema refusals.
Normative review inputs (with pinned hashes) are recorded in
`dev/nlp/expert/source-inventory.json`, `domainReview`.

## Compatibility matrix

| Surface | Reference contract / target decision | Current status |
| --- | --- | --- |
| Three unchanged files | 54 facts, 18 rules, 50 schema entries; schema/facts/rules filenames preserved; no annotations in shipped facts | Implemented/tested P2b |
| Lines/comments | LF/CRLF, no final newline, blank/comment lines; quote-aware `//`; join open parentheses or trailing arrow with spaces; entry-start diagnostics | Implemented/tested P2b |
| Terms | Strings for text/dates/boolean words; bounded predicate/variable symbols, quoted numerics/variables stay text | Implemented P2b; validated engine variables, not new variable records |
| Calls/rules | Exactly two nonempty fields; lowercase names beginning with letter; head **follows from** body; SPO; ordered conjunction | Implemented/tested P2b; variable predicates refused |
| Groups | Nested and/or, unary not; existential locals, no leakage | Implemented/tested P2b; legacy not unchanged |
| Equality | Domain binding equality/free aliases, numeric value equality, occurs/cycle safety; legacy equal unchanged | Implemented/tested P2b |
| Comparisons | Numeric-only less/greater/inclusive variants; unresolved/nonnumeric fail | Implemented/tested P2b |
| Numeric calls | Bounded whitelist, nesting; unresolved/nonnumeric/zero divisor have no value; no eval | Implemented/tested P2b; unknown nested calls refuse, unlike source fallback text |
| Round | Half-away ties, integral places -12..12; fractional/out-of-range has no value | 40 independent C++ reference vectors captured; 32 match both value adapters, eight precision-policy differences remain; see `g4-reference.md` |
| years-since | Whole calendar years/birthdays, future refusal, explicit canonical as-of; source short birth inputs supported | Implemented/tested P2b |
| Schema | Two fields, actual primitive/calendar/enum checks, variables/unknown predicates, last-wins | Implemented/tested P2b; singleton enums supported |
| Unique | Either direction, exact written-at identity, repeats allowed, nested/derived unique refused | Implemented/tested P2b; installed facts untimed, pure timed-identity helper |
| Loading | Complete validation before active mutation, empty derived state, explicit inference | Implemented/tested P2b; arbitrary commit hook errors not transactional |
| Confidence | Decimal 0..100%, default100, exact p/100; legacy signed consensus/threshold stays separate, signed export refuses | Implemented P4; domain triple projection max CF, not full reference conflict/weak-confidence parity |
| Literal moments/spans | Preserved spelling/short shapes, inclusive/reversed containment in separate wall-calendar/clock views, **no epsilon conversion** | Implemented/tested P4; mixed clock/calendar and zones refuse, no half-open equivalence |
| Query moments | Literal filtering and base-claim written-at variables/proofs; no fabricated rule windows | Implemented P4; calls/place clocks/full temporal policy deferred P9 |
| Conclusion windows | Source intersects half-open support windows, or uses a hull when disjoint; Lisp engine intersection/interval-union contract must not silently become a hull | Deliberately different metadata policy; deferred P4/P9 |
| Provenance | Source token/fetched spelling is data, independent of supports/recency; duplicate provider identity refreshes stamp, authored source-free claims protected | Implemented P4; broader acquisition/conflicts P9/P12 |
| Identity | Separate sidecar preserves SPO + exact at + confidence, excluding source/fetched | Implemented P4; broader reference differential/conflict policy P7/P9 |
| Writers | Bounded data-only reparse, values/types/ordered rules/metadata preserved; unsupported legacy CF/salience/intervals refuse | Implemented/tested P4; fresh output, not durable/atomic domain replacement |
| Limits/refusals | Bound document/entry/depth/names/alternatives/output; malformed/unsupported annotations/calls refuse before effects | Implemented/tested P2b/P4 |
| Paths | Explicit virtual domain directory and pure component readers; relative imports; existing wdos path semantics | Implemented P2b; component/session path memory remains later |
| Services/notebooks/console | No MiniScript runtime, live service, notebook or Pharo presentation dependencies in inference | Refused as core dependencies; later separate adapters |

The shipped relation expectations in `dev/nlp/expert/expected.json` use **answer
sets**, not MiniScript discovery order or cosmetic proof text. No unimplemented
syntax is silently accepted. `expert-domain-load!` is now the explicit domain
load operation; no automatic load or forward inference occurs.

## Prose/reader discrepancies and review findings

These are static source findings, not executions of MiniScript.

1. **Comments are quote-aware.** Grammar “Entries and lines,” lines 117–133,
   says remove everything at first `//`; `knowledge.ms:797–810` only removes
   unquoted `//`. `test/knowledge.ms:403–409` explicitly retains a quoted URL.
   Follow the reader/test, not that prose.
2. **Continuation parentheses are quote-aware.** The same prose describes raw
   counts; `parenDepth` (`knowledge.ms:779–795`) ignores quoted parentheses.
   Quoted unmatched delimiters do not join the next entry. Quote state for
   comment stripping starts anew on each physical line; multiline quoted
   values need explicit refusal/decision, not a generic Lisp string reader.
3. **Predicate grammar is inconsistent.** The BNF allows a digit first; the
   predicate prose and `triples.ms:743–765` require a letter. The last grammar
   paragraph claims `18(a,b)` parses; the file reader calls `predicateProblem`
   on the raw name and **refuses it**. `?p` is explicitly allowed. Adopt strict
   names for authored domain predicates; variable predicates need explicit
   query policy, not blind numeric/variable predicate acceptance.
4. **Schema name validation is a separate admission step.**
   `parseSchemaEntry` uses `parseCall` without predicate validation;
   `schema.ms:39–46` `misnamed` validates before schema admission.
   A standalone successful parse is not a successful domain load.
5. **Term BNF omits expression calls/quotes.** `triples.ms:2561–2578` recognizes
   quoted text before variables/numbers, then only reserved call names.
   Other nested calls remain text. The shipped conversion rules require this
   expression layer; treating all nested forms as ordinary text is not parity.
6. **Confidence is narrower than generic number BNF.**
   `readConfidence` uses `spelledNumber`, not `isNumber`; decimals and optional
   minus are allowed, exponent/+ notation is not. The `%` must attach to the
   numeric token (`80 %` refuses). Enforce this distinction.
7. **Dates in schema are stricter than prose suggests.** `fieldFits` uses
   `receiveStrict`; `temporal.ms:125–133` compares formatted text with the
   original. Short/one-digit spellings may be valid annotation moments but
   refuse typed schema fields if not canonical `yyyy-MM-dd HH:mm:ss`.
   Calendar years are four digits and >0, minute/second two digits; leap-year
   rule is divisible by 4, excluding centuries except divisible by 400.
8. **Rule arrows are found, not counted.** `parseRule` finds the first unquoted
   `=>` (`knowledge.ms:455–465`); no separate “exactly once” check exists.
   The target should refuse extraneous structural arrows while permitting
   quoted arrows; do not infer a parser invariant from the BNF prose alone.
9. **Fact annotations share query machinery.** `readAnnotations` calls
   `readAtTerm`, which can return a variable, call or term-span, despite
   stored-fact prose describing only literal moments. Authored stored facts
   should refuse nonground/query-only at terms until explicitly supported.
10. **Unique identity is exact at equality**, `knowledge.ms:287–300`, not
    interval overlap or normalized short-date equivalence. Both absent at
    values are one pair; an untimed fact and timed reading are different pairs.
    Check both slot directions, duplicate values, and spelling differences.
11. **“Whole line identity” is too broad.** `triples.ms:331–350` excludes
    provenance/fetched from sameClaim and includes confidence; source refresh
    has distinct sameClaimAt policy. Preserve all metadata separately.
12. **Inclusive matching and half-open derivation coexist in the reference.**
    `temporal.ms:415–433` includes both ends; `triples.ms:1556` onward uses
    half-open support windows with disjoint hull fallback. Do not “resolve”
    this by silently replacing either source or Lisp interval semantics.
13. **File parsing is not full schema enforcement.** `loadFactsAt` parses,
    checks uniqueness and conflicting units; schema field/type validation
    belongs to the wider admission path. Target staging must do all checks.
14. **Equality/CF are not interchangeable engine semantics.** Source binding
    equality calls unifyTerms, and source confidence uses weakest support;
    the Lisp system has comparison equality, signed CF threshold/consensus,
    occur checks and more capable forward negation/aggregates. An adapter
    must make policies visible rather than claim whole-engine equivalence.

Source tests reviewed: knowledge (quotes/numbers/annotations/grouping/refusals),
schema (types/unique/unknown predicates), temporal (short/strict/calendar/span),
relations (family/dedup/constraints), absence (negation), domain (three paths).
Their hashes are frozen; no MiniScript runner was available during the original
Phase 1 review. G4 now has an actual installed C++ runtime and independent
arithmetic vectors (`g4-reference.md`), not execution of all those source suites.
Full service/session/notebook differential corpora remain Phase 7+.
