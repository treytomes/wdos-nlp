# Phase11 — reference freeze and qualified UID subset

**Phase11 is not complete.** This checkpoint qualifies only stable entity IDs
and freezes independent reference evidence. GRFON read/write, typed resolution,
schema/discovery, GET preparation, reply mapping and grouped admission remain
unimplemented in the Lisp port. No Phase11 TODO checkbox or parity/catalog
completion status has been changed.

## Exact reference evidence

Reference revision: `274dda965bd1fdadc7274c6241abef9d8d3267a8`.
`dev/nlp/expert/phase11-pins.json` freezes eleven Git blobs, the exact MiniScript
2 executable and two separately hashed vendor data libraries. All eleven
working files were byte-equal to their pinned blobs before capture.

The data-only capture stages only `document`, `declared`, `uid`, `triples`,
`temporal`, GRFON/JSON data libraries, three service declarations and MIT notice.
Reachable top-level imports are checked. No loader, API client, bootstrap,
dotenv file, credentials or transport is staged or called. The maintainer
capture depends on MiniScript; the UID production code and qualification do not.

| Declaration | Exact SHA-256 | Resolved endpoints | Independently authored mapping |
| --- | --- | --- | --- |
| `geocode.grfon` | `0ad4f2980986a8768cb497ca7079d340b237d7236ebf26c55764415edb520543` | 3 | search: 6 facts, 16 named skips; supplied `relation/123` |
| `ipwhois.grfon` | `e70ff3753e709edc36fccfd7d0627eaddffe50029a2f076be52badbf3178e12d` | 1 | lookup: 8 facts, zero skips; `place-f1d6b283a52a28dc` |
| `openmeteo.grfon` | `508774c4359df16e0ce62365c47641587c187ea744fd415ca11b57c1b2c45576` | 24 | forecast: 8 facts, zero skips; caller's place |

All three resolved maps round-trip exactly through the reference document
writer/reader. The capture also holds the complete 13-level reference schema
and seven independently specified UID vectors. Inputs and the 22 expected
facts were authored in `dev/nlp/expert/phase11-corpus.json` before target code.
These are **reference mappings**, not a claim that the Lisp port maps replies.
Core provenance/source stamps have not yet been attached.

Definitive artifact: `/tmp/opencode/expert-phase11-reference-JIuaQS`.

- `capture.json`: SHA-256
  `60dec22d5a1007a8abe07cf37fab349b22d691d3b35fdf35ae728dfd18f18acc`.
- `stdout.txt`: SHA-256
  `b2303e1288aee7cd3c7e2ac1c07cb6965bacf12e33badff4e133025a718e5999`.
- Additional original-binary UID inputs/outputs remain beside this capture:
  `stage/uid-extra-v2.ms` and `uid-extra-v2.stdout` (13 cases, output SHA-256
  `d7f1c3b3c0b025afe4ec7b569f7881b36b28e036bd866508c2f0df4696cebb56`);
  `stage/uid-extreme.ms` and `uid-extreme.stdout` (four cases, output SHA-256
  `ceb306343197b2fc6bfecdeec4b79acc039c15b232904ed1b6995ea028e9b842`).

One supplemental driver initially had invalid multiline MiniScript list
syntax. `stage/uid-extra.ms` and `uid-extra.stdout` preserve that compiler
failure; it is not counted as a pass. A separately named corrected driver was
executed only after the failed process finished. The main three-document
capture did not fail or require a retry.

## Optional UID API and limits

Load `nlp/expert/services/uid.lisp` explicitly. It is not imported by the
expert core, session entry or startup.

- `expert-service-identity parts`: ordered identity text. Accepts a string or
  list of at most 64 parts; ignores non-string/non-number parts. At most 4096
  total input/stringified-number scalars before normalization.
- `expert-service-uid kind parts`: normalized kind plus two independently
  salted 32-bit FNV-1a UTF-8 hashes in lowercase hex. Kind limit: 64 scalars.
  Empty kind or identity returns `""`, matching the reference; a future mapper
  must refuse installation when no subject identity exists.
- `expert-service-generated-uid? term`: bounded shape recognition only, not
  authentication or proof that the term was generated.

Normalization lowers text, squeezes U+0020 runs, drops empty parts and joins
parts with `|`. Tabs are retained. No accent, punctuation, spelling, geographic
or cross-service identity reconciliation is implied. The reference's delimiter
ambiguity is preserved: `("a|b" "c")` and `("a" "b|c")` yield the same identity.
Hashes do not eliminate collisions or prove real-world identity. Supplied OSM
identities remain supplied identities; this API does not replace them.

Numeric identity follows the **observed pinned binary**, not an assumed
MiniScript implementation from another source checkout: integral double text,
six fixed decimal places with reference trailing-zero handling, and shortest
scientific text outside the inclusive `1e-6..1e10` range, with signed exponent
and two-digit minimum. Scientific/subnormal vectors and accented/CJK unsigned
UTF-8 vectors are independently checked. Finite-double conversion is explicit;
nonfinite values refuse. Broader libc rounding/Unicode-version equivalence is
not certified by this finite corpus.

The fixed runtime's ordinary source-file loader is byte-oriented. Unicode
tests construct actual scalar characters using `integer->char`; neither the
runtime nor expected UTF-8 hashes was changed to work around source encoding.
JSON reply decoding will need its own explicit Unicode tests.

## Qualification

All checks use explicit
`WDOS_ROOT=/tmp/opencode/wdos-runtime-fR491a`. Before and after qualification
all **454 runtime/external inputs** match, including the approved manifest
SHA-256 `30d329bbe9cfd822257d7ef615ea90cee35c4a61154b1707f76e04d454080274`.
This is the approved private dirty-origin snapshot, not a clean runtime release.

| Gate | Result | Artifact |
| --- | --- | --- |
| Both actual VMs | 40/40 reference, 40/40 compiled | `/tmp/opencode/expert-phase11-uid-uv3CCy` |
| Real compiled CLI | 6/6 exact stdout/stderr/status; quiet import, scalar Unicode, scientific numeric ID, empty identity, refusal followed by successful continuation | `/tmp/opencode/expert-phase11-uid-cli-DlpAZK` |
| Source-free UID-only stage | 86/86, nine SHA-identical staged files; both validators finished; reference source/interpreter paths explicitly unavailable | `/tmp/opencode/expert-phase11-uid-standalone-J9n396` |

Commands:

```text
WDOS_ROOT=/tmp/opencode/wdos-runtime-fR491a node dev/nlp/expert/capture-phase11-reference.mjs
WDOS_ROOT=/tmp/opencode/wdos-runtime-fR491a node dev/nlp/expert/run-phase11-uid.mjs
WDOS_ROOT=/tmp/opencode/wdos-runtime-fR491a node dev/nlp/expert/check-phase11-uid-cli.mjs
WDOS_ROOT=/tmp/opencode/wdos-runtime-fR491a node dev/nlp/expert/stage-phase11-uid.mjs
```

Earlier target evidence is retained: the first UID run at
`/tmp/opencode/expert-phase11-uid-qBzTNS` failed six checks (scientific
stringification and byte-oriented Unicode source literals). The corrected
36-check intermediate run at `/tmp/opencode/expert-phase11-uid-6eWXfZ` and
six-case CLI at `/tmp/opencode/expert-phase11-uid-cli-7GyB2J` passed. The
40-check definitive run additionally covers extremely small/subnormal inputs.
Inputs were edited only after the preceding frozen processes finished. No
timeouts were treated as passes, no budget was increased, and no automatic
retry or duplicate live job was used.

## Still required before Phase11 completion

Implement and independently qualify the data-only GRFON/schema/resolver surface
against the captured complete resolved maps; freeze/copy exact declarations
with their MIT notice into the eventual runtime fixture inventory. Then add
pure GET preparation with explicit injected dummy keys only, all reply modes,
labels/coordinates/about binding, strict identity/unit/parallel-series
prevalidation, and explicit grouped core admission.

The existing provider admission limit is 32 texts and session capacity is 128
claims/rules. Any larger mapped result needs a deliberately designed single
prevalidated admission group; do not silently widen existing limits. No core
mutation/admission integration was changed here. Core defaults, individual
claim identity, correction/new-evidence distinction, consensus/contributions/
proofs, temporal windows, DISTINCT-BINDING and G1/G3/G4 remain untouched.

The old8626+new unified catalog, complete current source-free stage/capture SHA
audit, and conditional same-runtime benchmarks remain required. This UID-only
stage is not a substitute for those completion gates. No network, credentials,
`.env` reads, downloads, live app/browser/Tauri/editor, original/runtime/compiler
edits, Phase12 work, staging or commit was performed.
