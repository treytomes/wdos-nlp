# Phase11 — offline service documents and declared replies

## Complete — fixed-runtime offline qualification

The implementation passes **225 checks per actual VM** (53 documents,35 request
preparation,50 replies,47 admission,40 unchanged UID), and the ten exact compiled
CLI preparation/mapping/admission cases. Three shipped declarations resolve and
round-trip to complete independent original maps (3/1/24 endpoints); canned
replies match all **22 original facts** and exact named skipped fields.

The current **9092/9092,113-run unified catalog** and
**2068/2068 +36 differential +18 capture** source-free stage both passed.
Final results and exact artifact hashes are recorded in `phase-11-signoff.md`. The
unchanged `phase-11-progress.md` is a historical checkpoint, not current API status.

## Optional APIs

Explicitly require `services/init.lisp`; this does not scan files, register a
service, read credentials, run inference or send a request.

| API | Result / policy |
| --- | --- |
| `expert-service-read text` | Actual GRFON data: string-key hash maps, vectors, finite numbers, strings, null `()` |
| `expert-service-write value` | GRFON text; schema normalizes empty collection ambiguity |
| `expert-service-resolve document` | Copied typed declaration; groups disappear after bounded expansion |
| `expert-service-schema` / `expert-service-describe` | Fresh machine-readable schema / Markdown from one13-level table |
| `expert-service-discover folder` | Explicit sorted vector of `{file,declaration}`; any bad file refuses the whole catalog; no registry |
| `expert-service-prepare decl endpoint options credentials` | `{ok,error,method,url,request}`; GET data only |
| `expert-service-map decl endpoint json asked held about` | `{ok,error,subject,subjects,identities,labels,coordinates,facts,skipped}` |
| `expert-service-admit! session decl endpoint json asked about stamp` | Explicit existing32-fact provider group; require `services/admission.lisp` |

`json` may be a strict JSON string or copied JSON data. `asked` is an explicit
map; `held` a vector of raw six-slot facts. `about` is `#f` or a `?binding` whose
nonempty canonical subject is explicitly supplied in `asked`. Original supplied
IDs remain in `identities` when `about` rebinds facts to the caller's subject.
With no `about`, geocode's `relation/123` is preserved unchanged. No provider
capability matching, request filling or acquisition is performed.

Raw facts are `#(subject predicate object at confidence-percent source)`;
unrestricted `at` and unknown `source` are JSON null `()`. Admission converts to
the existing core `(triple written-at cf source)` representation, using a caller
supplied calendar stamp and data source `service/endpoint`. Sources/IDs are not
authenticated services or proof of real-world identity.

## GRFON and resolution

Semicolons/newlines separate values, braces collect them, colons make pairs,
and `//` comments are skipped except inside `://` URLs. Backslash escapes
structure/control characters and suppresses numeric-prefix interpretation.
Bare `true`/`false` are text; flags are1/0. `{x}` is a singleton value,
`{x;}` a singleton vector, and `{}` an empty map; schema list positions
normalize empty maps to empty vectors. Empty text is unrepresentable and the
writer refuses it; callers must not silently invent another string.

`@group`, typed fragments, nested no-argument groups, `use` wholesale local
override, stable name-keyed parameter merging, and `takes` substitutions are
implemented. Whole `<name>` placeholders preserve argument types; embedded
placeholders produce text. Cycles, missing/wrong-kind groups, unknown keys,
wrong arity, unfilled/nested argument references and expansion overflow refuse.
No Lisp reader or evaluator touches declarations.

File reads are explicit bounded binary UTF8 reads, strict against invalid/
overlong/truncated sequences, surrogate scalars and NUL; ports close on unwind.
A refused close latches service file I/O off until a fresh Host, not a retry.
The parser keeps one scalar vector because the fixed reference VM materializes
scalar arrays on string indexing; no VM budget was changed.

## GET preparation and keys

Canonical parameter names match case-insensitively without underscores/dashes;
duplicate aliases refuse. Text/int/number/enum/bool/coordinates/csv/date/datetime
are validated; defaults, bounds and required fields apply. Dates are real
Gregorian dates (stronger than the original shape-only check).
Unknown scalar/list options pass through, with UTF8 percent encoding and sorted
deterministic query order. Numeric `nan` is never created: only declarations
with `allowNan:1` accept the textual `"nan"` request token.

Keys come only from explicit `apiKey` aliases in options or named entries of the
explicit `credentials` map. `keyEnv` is a lookup label, never an environment read.
The public `url` is redacted. **`request` intentionally contains explicit secret
request data; do not log/serialize it as a diagnostic.** No backend or HTTP
transmission exists. Host/path validation permits the declarations' HTTPS
hosts and literal paths, not file URLs, shell commands or dynamic code.

## Reply and admission policies

Required identities, refusal packets, generated/joined subjects, request/about
bindings, typed/indexed paths/fallbacks, `each`/`eachMode`, `once`, parallel
series, labels/coordinates and annotations are implemented. Missing fields are
named in `skipped`. Every declared fallback path is checked before accumulation.
Unequal present parallel/indexed arrays and conflicting requested/held/reply
units refuse the **whole** result with zero returned facts. Unknown unit symbols
such as WMO codes produce no unit conversion or invented unit fact.

Hour/minutely spans end at the next supplied instant; the final row is an
instant, not an invented duration. Daily/week/month strings retain their supplied
calendar moment. No Unix/zone conversion is inferred; unsupported timestamp
forms refuse. Explicit confidence is0..100, missing confidence defaults100;
precipitation probability produces the independently expected40/60% facts.

Admission reparses canonical fact text through unchanged existing provider
group policy. All schema/units/identity/history/state checks precede commit.
Each new evidence claim remains individual; altered confidence does not become
an implicit correction. Same-identity nonolder source refresh, no-op/older
refusal, one group undo, session lease/asking refusal and retained-mode behavior
are covered. No automatic inference or reconciliation occurs. Arbitrary commit
hook failure retains the existing fault-not-rollback contract.

## Limits and evidence

GRFON/file text65536 scalars/bytes, data32768 nodes/depth32 and262144 total copied
scalars; groups128, group depth32, expansion8192, endpoints32, parameters128;
URL65536, each value4096; paths512; reply128 rows/facts and512 skips.
Admission remains32 facts and the existing128-claim/rule and64-history caps.
Larger replies may be mapped but not silently split into multiple history groups.

Pins and complete original data are in `dev/nlp/expert/phase11-pins.json`,
`phase11-corpus.json`, `phase11-oracles.json`; three byte-identical declarations
are in `services/documents/`, with the unchanged MIT notice in `services/LICENSE`.
Original22-fact/UID expectations and all ten checkpoint hashes are immutable.
Earlier failed probes are retained as failures, not retries or timeout passes.

All qualification uses `/tmp/opencode/wdos-runtime-fR491a`, approved manifest
SHA-256 `30d329bbe9cfd822257d7ef615ea90cee35c4a61154b1707f76e04d454080274`;
all454 runtime/external inputs are checked. No core/runtime/compiler changes,
credentials/environment reads, network, downloads, native app/editor/browser,
Phase12 work, additional agents, Git staging or commits are involved.

`catalog-phase11.mjs` combines the unchanged old8626 catalog with466 new checks;
it does not rewrite historical manifests/runners. The new exact SHA layer
`phase11-delta.json` records only new service inputs and current documentation/
audit-chain changes. All twelve historical decisions/source ownership remain.
