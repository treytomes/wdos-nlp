# Shared WDOS library extraction audit

Static source scan, 2026-12-22. This inventories reusable code in `lisp-wdos`
and compares it with the sibling WDOS checkout.

**Extraction implemented:** WDOS now owns `utf8`, `file-data`, `grfon`, generic
`dotenv`, `random`, `data-table`, `sha256` and `vector-math`. A bounded data-only
`sexp` loader was also added. The sections below preserve the original audit and
design rationale; the runtime modules are no longer proposals.

Expert, TTS, word-bag and cosine consumers use shared APIs. Existing GRFON,
SHA-256 and table import paths remain compatibility shims. Service-specific
schema/credentials/redaction and Villager's distinct generator stay local.
URI/FNV remain later candidates. See WDOS manual chapter21 for exact new APIs.

Current-runtime regression commands (no personal dotenv or physical app):

```sh
# In the WDOS checkout:
npm run paces -- --module shared-libraries --module audio-synth
# In lisp-wdos:
WDOS_ROOT=/absolute/path/to/wdos node tests/shared/run-tests.mjs
WDOS_ROOT=/absolute/path/to/wdos node tests/tts/run-tts-tests.mjs
WDOS_ROOT=/absolute/path/to/wdos node tests/pet/run-tests.mjs
```

Frozen historical Expert auditors are intentionally not rewritten to accept the
new source hashes. `tests/shared/run-tests.mjs` runs existing GRFON/schema and
provider/credential fixtures against the explicitly selected current runtime.

Shared runtime source should live in WDOS `lib/`, available through optional
`require` imports at virtual `/lib`. Do not introduce another shared copy under
`lisp-wdos/wdos/`, add boot-time I/O, or make WDOS depend on this checkout.
Applications retain their policy, domain data and compatibility adapters.

## Priority candidates

| Priority | Artifact and current source | Proposed WDOS location | Boundary |
| --- | --- | --- | --- |
| 1 | [GRFON reader/writer](../nlp/expert/services/grfon.lisp) | `lib/grfon.lisp` | Data codec only; Expert schema/resolver/provider behavior stays local. |
| 1 | [Binary UTF-8 file reader](../nlp/expert/services/data.lisp), [network decoder](../nlp/expert/services/net-transport.lisp) | `lib/utf8.lisp`, `lib/file-data.lisp` | Separate pure decoding from bounded VFS reads and caller policy. |
| 1 | [Explicit credential-file parser](../nlp/expert/services/credentials.lisp) | `lib/dotenv.lisp` | Generic data parsing, not credential acquisition/export/lookup. |
| 2 | [TTS PRNG](../nlp/tts/core/acoustics.lisp), [render loop](../nlp/tts/render/render.lisp), [sequence loop](../nlp/tts/render/sequence.lisp) | `lib/random.lisp` | Explicit exact state; preserve algorithm, seed mapping and draw order. |
| 2 | [CP437 table printer](../data-table.lisp) | `lib/data-table.lisp` | Already quiet and reusable; retain control-character refusal and output layout. |
| 3 | [Incremental SHA-256](../nlp/delivery/sha256.lisp) | `lib/sha256.lisp` | Pure portable state plus an explicitly scoped accelerator adapter. |
| 3 | [Dense dot product](../nlp/lemma/word-bag-pipeline.lisp), [duplicate](../nlp/word-bag.lisp), [sparse vector math](../nlp/cosine-similarity.lisp) | `lib/vector-math.lisp` | Numeric operations, not tokenization, character bags or demo corpus. |
| Later | [URL-component encoding](../nlp/expert/services/request.lisp), [FNV-1a](../nlp/expert/services/uid.lisp) | Focused URI/hash modules | Preserve exact bytes and identity behavior; no service policy migration. |

No standalone generic `.env` library was found. The existing parser reads only
`GEOCODE_MAPS_API_KEY`. No general public seeded RNG, UTF-8 codec, dot-product or
SHA-256 Lisp library was found in the inspected WDOS `lib/` inventory. WDOS
already has binary ports, a host hash device, private UTF-8 implementations and
a private audio-synthesis PRNG; reuse those foundations rather than duplicating
their transport.

## 1. GRFON: extract the codec, not Expert services

`expert-service-read` and `expert-service-write` are general data operations.
They currently depend on `%svc-number`, `%svc-copy`, `%svc-has`, `%svc-get`,
`%svc-keys` and `%svc-text` from `services/data.lisp`.

The common module should own the minimal codec helpers instead of importing
Expert or moving all service-data utilities wholesale. Proposed public names:
`grfon-read` and `grfon-write`. Keep the existing Expert names as thin adapters
while migrating consumers.

Freeze the existing subset before extraction:

- 65,536-character input/output limits, 32-level/32,768-node bounds.
- String-key maps, vectors, text, finite numeric data and null `()`.
- Comments, escapes, URLs and numeric-prefix interpretation.
- `{one}` versus `{one;}`, empty-map/vector ambiguity, and text booleans.
- Duplicate/mixed-key refusals; empty-text and boolean writer refusals.
- No Lisp reader/evaluation, fragment expansion, filesystem or network effects.

[Existing tests](../tests/expert/test/test-phase11-documents.lisp) cover codec
behavior and pinned provider documents. Pure codec cases belong in WDOS;
Expert schema, fragments and provider fixtures stay in `tests/expert/`.

## 2. Bounded file input and UTF-8: share mechanics, retain policy

`%svc-file-text` reads binary chunks with a 65,536-byte limit, strictly decodes
UTF-8, rejects NUL, and latches a refused close. `%provider-net-utf8` repeats the
decode logic for response bytes.

Other readers are similar but **not interchangeable**:

- [Expert domain input](../nlp/expert/domain/init.lisp) counts text characters.
- [Dataset input](../nlp/delivery/manifest.lisp) requires bounded ASCII.
- [Bayes small replies](../nlp/bayes/hutto-movies.lisp) read bounded text/device replies.
- WDOS `lib/editor-file.lisp` decodes UTF-8, strips an initial BOM, normalizes
  line endings, rejects editor controls and owns a file-I/O refusal latch.
- WDOS `lib/tiled.lisp` also provides strict bounded binary text loading.

Proposed layers:

1. Pure bytevector-to-string and string-to-bytevector UTF-8 operations, with
   explicit byte ranges and limits.
2. Bounded binary VFS input with complete overflow detection and scoped closure.
3. Caller adapters for NUL/control policy, ASCII-only data, BOM/EOL handling,
   path admission, error wording and close-fault ownership.

Do not normalize line endings or strip BOMs in the basic codec. Do not grant
device access just because a generic reader accepts a path. Preserve accepted
path behavior in each adapter rather than silently broadening it.
Close refusal must remain visible; a common global latch must not accidentally
disable unrelated consumers or pretend unsafe retry is possible.

Tests need split multibyte sequences, short reads, exact-limit/one-byte-overflow,
overlong/truncated UTF-8, surrogates, out-of-range scalars and close failures.
Both actual evaluators matter: ordinary compiled text-file input is not a
substitute for strict binary UTF-8 decoding.

## 3. Dotenv: generic syntax, explicit credentials

The existing `expert-provider-env-credentials` selects one key, supports an
optional `export ` prefix and matching quotes, strips an unquoted `" #"` comment,
rejects duplicate selected keys, and validates a nonempty printable ASCII
credential of at most 4,096 characters without `$` or backticks. It returns a
thunk supplying copies, not an automatically printed credential map.

Move syntax handling into a bounded pure `dotenv-read` proposal, with an
explicit-path loader using the shared file-input layer. Define the supported
subset first: duplicate policy, empty values, comments, CRLF/BOM behavior,
quotes/escapes, unknown lines and key grammar.

Keep the credential adapter in Expert:

- Explicit selected path; no ambient `.env` search or OS-environment lookup.
- Only the approved key is returned; preserve the copied-thunk contract.
- Credential validation/redaction stays provider-specific.
- No interpolation, command substitution, shell evaluation, export or logging.

A generic parser must not start rejecting previously ignored unrelated keys in
the Expert adapter without an explicit compatibility decision.
[Current fixture checks](../tests/expert/test/test-phase12-providers.lisp) use
dummy credentials. Migration tests must do the same. The repository's personal
`.env` contents were not read during this scan.

## 4. Randomness: similar constants do not imply identical generators

TTS uses Park–Miller multiplier 48,271 and modulus 2,147,483,647. Its seed
mapping is `1 + (seed modulo 2147483646)` with exact seeds 0..2147483646.
WDOS `lib/audio-synth.lisp` uses the same mapping and transition, privately.

This is a strong common primitive: a validated seed-to-state operation, pure
next-state operation and explicitly specified unit conversion. Avoid a hidden
global stream or clock-based default. State must be ordinary serializable data.
Pet can choose this contract for M1; it has no generator yet.

Compatibility traps:

- [Villager](../games/villager/model.lisp) uses
  `(48271 * state + 17) modulo 2147483647`, accepts any exact integer seed,
  and maps draws through `quotient next 127`. It is **not** plain Park–Miller.
- TTS/audio float normalization is `(state - 1) / 2147483646.0`.
- Draw order includes seemingly unused draws. TTS source generation draws for
  saw as well as white; single-phone silence and sequence silence have different
  loop behavior. Do not unify that application policy.

Preserve Villager's legacy sequence in its adapter or a separately named
algorithm; never switch it silently to the common Park–Miller generator.
Golden state sequences, seeded Villager recipes, TTS samples and audio synthesis
outputs must remain unchanged. Measure hot-loop overhead before migrating
per-sample calls.

## 5. Other reusable artifacts

**Data tables:** `data-table.lisp` already exports `table-string` and `print-table`
and describes installation under `/lib`. Consumers include word-bag examples
and Bayes previews. Promote the existing module, add bounded-work policy before
calling it universally safe, and preserve its non-clipped CP437 layout.
It is not an interactive `console-ui` grid.

**SHA-256:** `nlp/delivery/sha256.lisp` is general incremental hashing for ASCII
and octets, with pure states and explicitly scoped host acceleration. Dataset
manifests, release policy and downloads stay local. WDOS already owns
`/dev/hash/sha256`; move the Lisp API/portable fallback, not the device.
Never reinterpret `sha256-ascii` as UTF-8 hashing. Digest goldens, incremental
chunks, bounds, acquisition failures and no fallback after acquisition matter.

**Vector math:** dense dot products are duplicated. Extract equal-length numeric
vector operations without pulling in word-bag generation/import side effects.
Sparse hash-table cosine is also reusable, but its current nonnegative counts
and clamp to 0..1 are not a general signed-vector cosine contract. Define
zero-vector, finite-number and accumulation-order behavior before generalizing.

**URI/FNV:** byte encoding and FNV-1a are independent primitives; Expert's
approved hosts, request credentials, UID identity normalization and two-salt
composition are not. Exact percent-encoding and UID goldens must survive.

## Do not extract just because names look generic

- Domain schemas, provider declarations, identity policy, dataset layouts,
  perception/action rules and NLP model data belong to their applications.
- Expert claim/session ownership and bounded inference are not utility functions.
- `%svc-copy`, TTS copies, VADER copies and ELIZA trace copies admit different
  graphs and budgets. A universal copy helper would erase important contracts.
- WDOS already has `string-trim`, `string-prefix?`, `string-suffix?` and
  scoped binary-port procedures. Prefer them where semantics match; note that
  `%svc-start` takes string then prefix, while `string-prefix?` takes prefix then
  string. ASCII-only trims may differ from Unicode trimming.
- EDIT already uses WDOS `editor-file` and `console-ui` controls; move no editor
  application/workspace policy into a generic loader.

## Suggested migration sequence

1. Specify and test pure UTF-8 plus bounded file-data primitives in WDOS.
2. Extract GRFON with public adapters and unchanged parser fixtures.
3. Extract the dotenv subset; retain Expert credential selection/redaction.
4. Add explicit-state Park–Miller and migrate TTS/audio only after output parity;
   retain Villager's distinct algorithm. Specify Pet M1's versioned seed contract.
5. Promote data-table; then consider SHA-256 and vector math as separate changes.

For each extraction, establish WDOS as the single source of truth, update
`COG_LIBRARY`, offline shell, host/editor/application bundles as applicable,
documentation and focused paces, and test consumers in `lisp-wdos`.
Keep imports quiet; do not increase VM limits or auto-launch a personal app.
Preserve historical source hashes/archives instead of regenerating old evidence
to conceal a compatibility break. Runtime-changing work needs its own approved
contract and verification; this audit does not claim migration has passed.
