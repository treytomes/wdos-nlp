# Prepared dataset delivery in Lisp

This implements download, validation, versioned storage and activation for
the prepared **WordNet** and **English POS** data used by this project.
This prepared-delivery protocol itself does not extract upstream ZIP archives.
The separate [upstream importer](UPSTREAM.md) now downloads/verifies/extracts the
pinned originals, converts them to these formats, and installs through the same
validation/append-only activation store.

**No publishing endpoint is configured or contacted automatically.** A trusted
maintainer must prepare and host a release directory first. Integration tests
exercise the actual `/dev/net` provider with a simulated HTTP transport.

## Download a prepared release

Use the **compiled desktop wdos evaluator**, with `/dev/net` mounted:

```lisp
(require "nlp/delivery/dataset-delivery.lisp")
(define installed
  (dataset-refresh "https://YOUR-TRUSTED-HOST/releases/wordnet/v1/manifest.json"))
(display (dataset-release-version installed))
(newline)
```

The URL above is a placeholder, not a working server. An interactive example is:

```lisp
(load "nlp/delivery/refresh-demo.lisp")
```

The default store is `/home/.wdos-datasets`. A custom absolute store root can be
passed as the second argument. Native live downloads currently require the
compiled evaluator: the reference evaluator rejects these network body ports.
The protocol is tested there with injected input streams instead.

Only HTTPS is accepted for remote URLs. Plain HTTP is permitted for loopback
development hosts. URLs with credentials, queries, fragments or `..` segments
are rejected. Requests must return HTTP 200.

## Application integration

`nlp/lemma/wordnet-lemma.lisp` selects an installed `wordnet` release on its first
require. `nlp/lemma/pos/english-pos.lisp` selects an installed `english-pos` release
when it first loads its model. If no valid activation exists, each uses its
bundled data.

**Already-loaded dictionaries/models are not changed in place.** Start a fresh
VM after updating. Both libraries retain their own loaded snapshot even when
a newer receipt is activated.

For a custom store, set this in user initialization before requiring the
application libraries:

```lisp
(hash-table-set! *env* 'dataset-root "/home/my-datasets")
```

The updater's default and application lookup use the same setting.
`/.wdos-datasets/` is ignored by Git in the native project folder.

## Prepare and publish

Preparation is also Lisp-only:

```lisp
(require "nlp/delivery/dataset-delivery.lisp")
(dataset-prepare "/home/nlp/lemma" "/home/prepared-wordnet-v1"
  "wordnet" "wordnet-3.0-v1"
  '#("https://raw.githubusercontent.com/nltk/nltk_data/96f9b3252457a2b97e52aec64c3dfceeb5c312d5/packages/corpora/wordnet.zip"))
```

For POS, use source `/home/nlp/lemma/pos`, dataset `"english-pos"`, and a new
destination. Source and destination must be absolute, safe paths; the
destination **must not already exist**. The preparer copies runtime records and
license files, validates them, computes hashes, and writes `manifest.json`
**last**. An interrupted preparation leaves an incomplete, unpublished directory.

`nlp/delivery/prepare-demo.lisp` is an editable example. No tool uploads, pushes,
starts a server or publishes content. Host the completed destination over
HTTPS, keeping each published version immutable. A loopback HTTP server is
appropriate for local development.

Fresh upstream conversion is also Lisp-only: run `nlp/tools/bootstrap.lisp`
in the compiled desktop, or call the pinned importer in `upstream.lisp`.
Python is not needed to download, prepare, install or use these releases.
Independent NLTK fixtures are retained as frozen reference data; the former
Python generators are retired, and future reference generation is external.

## Manifest schema 1

The generated manifest contains:

- `schema`: exact integer `1`
- `dataset`: `"wordnet"` or `"english-pos"`
- `version`: bounded safe ASCII name
- `format`: `"wordnet-morphology-v1"` or `"nltk-perceptron-eng-v1"`
- `sources`: nonempty array of upstream HTTPS provenance URLs
- `files`: entries with `name`, `kind`, exact byte count and lowercase SHA-256;
  record files also have an exact `records` count

File URLs are derived from the manifest's directory. Entries cannot supply
arbitrary URLs or paths. The schema admits **only** these flat layouts:

| Dataset | Required files |
|---|---|
| WordNet | Eight `wordnet-{noun,verb,adj,adv}.{words,exceptions}` files, `WORDNET-LICENSE.txt`, `NLTK-LICENSE.txt` |
| English POS | `classes.txt`, `tagdict.tsv`, `weights.tsv`, `MODEL-LICENSE.txt` |

No downloaded `.lisp`, WebAssembly, pickle or other executable file is admitted.
Application code and trusted format readers stay local.

Limits:

- Manifest: **64 KiB**, at most 16 levels of JSON nesting, bounded numeric tokens.
- File: **4 MiB**, matching the network device's current body limit.
- Package: **16 MiB**.
- Records: at most 500,000 per file; POS class count is 1–256.
- Data is **ASCII text only**. Hashes cover exact bytes; whitespace and line
  endings are not normalized. Record files use LF, not CRLF.

The current model weights fit below 4 MiB. Larger future models need a new
chunked format or a changed device limit; they are rejected by this schema.
UTF-8 datasets containing non-ASCII characters need a future byte-oriented
delivery format, not silent transcoding.

## Validation and activation

1. Fetch and validate the bounded manifest before creating storage paths.
2. Reserve a new numbered activation directory and a fresh version directory.
3. Download each file while checking ASCII, size limits and SHA-256.
4. Validate record counts, key ordering/uniqueness, exception shape, class IDs,
   finite/bounded weights and weight class ordering.
5. Save the validated manifest snapshot in the version directory.
6. Write a new complete JSON activation receipt.

Version directories and receipts are new paths. Existing data and receipts
are **never overwritten by the updater**. Readers select the newest complete
receipt whose manifest hash, identity and required file existence checks pass.
Partial/corrupt receipts are ignored, allowing an older activation to remain.
Numbered directory reservations prevent two writers from sharing a staging
directory; concurrent reservation collisions may fail safely and be retried.

This is append-only activation because wdos does not currently expose an atomic
rename operation. It protects against request/validation/write failures and
logical interruption, but does **not** promise OS-level power-loss durability
without an fsync contract. Failed attempts may retain inactive staging
directories. Cleanup is deliberately not automatic.

Startup checks metadata and file existence, not every byte of large datasets.
Installed version directories must remain immutable. To audit later changes:

```lisp
(dataset-verify installed)
```

That rechecks every file's size, hash and structure. SHA-256 provides integrity,
not a publisher signature: the manifest origin itself must be trusted.

## Portable SHA-256

`sha256.lisp` is an incremental implementation of FIPS 180-4 SHA-256,
tested against independent Node crypto hashes. It uses two 16-bit limbs per
word and a lazy XOR table without requiring native bitwise operations. The
ASCII API remains strict; `sha256-update-bytes!` and `sha256-file` now hash octets
for upstream archive verification without text decoding.

```lisp
(require "nlp/delivery/sha256.lisp")
(display (sha256-ascii "abc"))
(newline)
```

Bulk hashing is CPU-intensive in Lisp and large releases can take minutes.
The compiled evaluator is the production path; the reference kernel can hit
its per-datum time budget on larger hashes. Native hash acceleration is a
possible later optimization. No checksum checks are skipped.

## Tests

```sh
node dev/nlp/run-delivery-tests.mjs
```

All assertions are in `nlp/delivery/tests.lisp`. The JavaScript launcher supplies
an isolated filesystem and HTTP fixture transport: the compiled evaluator
uses real `/dev/net`, while the reference evaluator injects readable streams.

Tests cover SHA padding/chunking/errors, manifest/schema/path/size limits,
downloads, checksum failures, truncation, malformed records, HTTP failure,
old-version preservation, partial receipts, explicit tamper audits, publication
without overwrite, actual application consumption of installed data, and
retention of already-loaded model snapshots after a later activation.

Fixtures are synthetic and no external endpoint is required.
The reference integration harness allows 30 seconds for the CPU-heavy loaded
test datum. This is a finite test-only setting; normal VM time budgets and
production validation are unchanged.
