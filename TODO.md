# Lemmatizer roadmap

Runtime libraries and their tooling are now grouped under `nlp/`; see
[`nlp/README.md`](nlp/README.md). NLP scripts, including `nlp/word-bag.lisp`, live
there too; the general table helper and versioned word-bag scripts remain at
the root. Installed dataset storage is unchanged.

## Agreed direction

Build a standalone English WordNet lemmatizer in wdos Lisp, targeting
**NLTK 3.9.2's `WordNetLemmatizer`**. The initial version accepted explicit
part-of-speech tags; automatic sentence-level POS tagging is now implemented
separately in Phase 4.
Keep the existing Snowball stemmer in `nlp/snowball/` as an alternative, not an
automatic postprocessing step.

Sources:
- [NLTK WordNetLemmatizer API](https://www.nltk.org/api/nltk.stem.wordnet.html)
- [Pinned lemmatizer source](https://github.com/nltk/nltk/blob/3.9.2/nltk/stem/wordnet.py)
- [Pinned WordNet corpus reader](https://github.com/nltk/nltk/blob/3.9.2/nltk/corpus/reader/wordnet.py)

## Phase 1 — Explicit-POS lemmatizer

- [x] Specify the public library API: `(lemmatize word [pos])`,
  `(lemma-candidates word [pos])` and `(lemmatize-list words [pos])`.
  - Support WordNet POS categories: `n` noun, `v` verb, `a` adjective,
    `r` adverb, and `s` satellite adjective.
  - Match NLTK's noun default when POS is omitted.
  - Document input casing, unknown-word fallback and invalid-argument behavior.
- [x] Obtain and pin WordNet 3.0 from the NLTK data repository.
  Record source version, URLs, checksums, attribution and redistribution license.
- [x] Extract the required lexical indexes and exception lists into
  Lisp-friendly data files; do not import unrelated definitions or synset data.
- [x] Choose a loading/indexing strategy and measure startup time and memory.
  Sorted vectors are streamed from plain record files. Giant quoted/packed
  dictionary literals were rejected after measuring compiled memory costs.
  See `nlp/lemma/README.md` for timings and whole-process memory measurements.
- [x] Implement WordNet candidate generation:
  - Exception lookup.
  - POS-specific suffix substitutions.
  - Dictionary validation and stable candidate deduplication/order.
  - Correct handling of satellite adjectives.
- [x] Implement NLTK's selection policy: shortest valid candidate, preserving
  candidate order for ties; return the original token when no candidate exists.
- [x] Expose candidate enumeration separately from single-lemma
  selection so ambiguity remains inspectable.
- [x] Add an isolated example with explicit POS tags, including:
  `saw/n → saw`, `saw/v → saw` (candidates `saw`, `see`), `went/v → go`,
  plurals and unknown words. The original proposed `saw/v → see` example was
  corrected against NLTK: equal-length candidates preserve original-first order.
- [x] Document the library's pinned sources, algorithm, data requirements,
  licensing and limitations. Explain that POS is supplied, not inferred.

## Phase 2 — Validation

- [x] Generate 7,600 expected-result fixtures from the pinned NLTK implementation.
- [x] Test regular inflections, irregular exceptions, unchanged base forms,
  unknown words, casing, empty input, invalid POS and invalid argument types.
- [x] Test multiple candidates, shortest-candidate selection and tie ordering.
  Include surprising compatibility behavior such as `us/n → u`.
- [x] Verify input strings/lists are not mutated and repeated `require` is safe.
- [x] Run fixtures and the isolated example in both reference and compiled wdos.
- [x] Check that the library runs offline without Python or NLTK installed.

Phase 1 lives in `nlp/lemma/`. Its tests are Lisp; optional host validation is
`node dev/nlp/lemma/run-tests.mjs` for both evaluators. The obsolete Python
import/generation tools are retired; independent fixtures are frozen.
Word-bag integration and automatic tagging are
described below.

## Phase 3 — Word-bag integration

- [x] Preserve original Treebank tokens alongside POS tags and lemmas.
- [x] Demonstrate explicit-POS lemmatization before building the shared vocabulary.
- [x] Decide and document case normalization, punctuation and stop-word policies
  independently; handle Treebank contraction fragments explicitly.
- [x] Update shared-token reports to show which original forms matched a lemma.
- [x] Compare token-only (no morphology), stemmed and lemmatized vectors as
  separate models under the same configurable preprocessing policy.

Phase 3 lives in `nlp/lemma/word-bag-pipeline.lisp`, with the main `nlp/word-bag.lisp`
report and a smaller `nlp/lemma/examples/word-bag-demo.lisp`. Manual tags are validated
against Treebank tokens; Phase 4 adds the default automatic path. Policies and
provenance are documented in
`nlp/lemma/WORD-BAG.md`; run `node dev/nlp/lemma/run-tests.mjs --word-bag`, `--word-bag-demo`,
or `--app` to test both evaluators.

## Phase 4 — Automatic POS tagging

- [x] Select NLTK 3.9.2's English averaged-perceptron tagger and pin the model
  archives, source, hashes and MIT licensing provenance; measure size and timing.
  The artifact's exact training revision/split is not recorded upstream; this
  limitation is documented rather than inventing a training-data version.
- [x] Implement and test inference separately from lemmatization.
- [x] Map the tagger's labels to WordNet POS categories, with an explicit policy
  for punctuation, proper nouns and unsupported tags.
- [x] Validate tokenizer/tagger alignment and context-sensitive examples such as
  noun versus verb uses of `saw`.
- [x] Add an end-to-end sentence example and accuracy/performance checks.

Phase 4 lives in `nlp/lemma/pos/`, with the automatic integration in
`nlp/lemma/word-bag-pipeline.lisp`. `nlp/word-bag.lisp` defaults to automatic tags and
retains a manual option. See `nlp/lemma/pos/README.md`; use runner options `--pos`,
`--auto`, `--auto-demo`, `--pos-benchmark` and `--app`. The independent curated
gold set scores 159/164; it is not a general accuracy benchmark.

### Follow-up research

- [ ] Identify an appropriately licensed training corpus and exact training
  protocol if retraining or a reproducible training comparison is required.
- [ ] Evaluate a larger, independently labelled held-out corpus before making
  general accuracy claims or changing the default model.

## Dataset delivery — current direction

Use prepared, versioned datasets as the installed format. A Lisp updater can fetch manifests
and runtime data files over the desktop `/dev/net` device, validate them in a
staging directory, and activate a complete version without damaging the
existing dataset on failure. The pinned-source Lisp importer can now also
download/convert the original archives into that same format. NLTK reference
fixture generation remains optional maintainer tooling.

- [x] Implement Lisp SHA-256, bounded manifests and fixed data-only layouts.
- [x] Implement prepared release creation without overwriting destinations.
- [x] Download over desktop `/dev/net`, stage and validate complete versions.
- [x] Activate using append-only receipts; preserve older valid activations.
- [x] Connect WordNet/POS loaders to installed data with bundled fallback and
  stable already-loaded snapshots.
- [x] Test protocol logic in both evaluators, and real `/dev/net` in the
  compiled evaluator. Binary network fixtures now also pass in the reference
  evaluator; live reference streaming-text networking remains limited.
- [ ] Configure and publish a trusted static release endpoint; nothing is
  uploaded or published automatically.
- [x] Consider and implement host SHA-256 acceleration for bulk Lisp hashing.
  Bounded `/dev/hash/sha256` sessions back scoped digest/copy operations, with
  device-absent portable fallback and unchanged integrity/activation checks.
  Both evaluators and full pinned import output comparisons pass.

Implementation and limits are in `nlp/delivery/README.md`. Run
`node dev/nlp/run-delivery-tests.mjs` for optional host checks. User setup is
`(run-file "nlp/tools/bootstrap.lisp")`, with no Python/JavaScript NLP tooling.
Version storage defaults to
`/home/.wdos-datasets`; large updates can take time, and a fresh VM is needed
to switch application tables already loaded in memory.

## Standalone tools and upstream importing

### Standalone ZIP extraction tool — implemented, automated release gate passed

**wdos now owns this library.** Runtime sources, tests, examples and tooling have
moved out of lisp-wdos: `../wdos/lib/zip/`, `../wdos/tests/zip/`,
`../wdos/docs/examples/zip-*.lisp` and `../wdos/tools/zip/`. The importer uses
`(require 'zip)`. The following is the historical implementation record, not a
second source tree; run its ZIP commands from the wdos checkout. Authoritative
guides are `../wdos/docs/zip.md` and `../wdos/docs/zip-release.md`.
The post-move gate passes in `/tmp/opencode/wdos-authoritative-zip-20261215.json`,
and both full pinned dataset imports still match their independent outputs.

Build `(unzip source-path [destination-folder])` as a reusable, data-only ZIP
extractor. This is separate from converting WordNet/POS data into runtime
formats and from activating a dataset version.

#### 1. Public contract and placement

- [x] Binary-safe file I/O is available in wdos: binary ports, bytevectors,
  `read-u8`, `read-bytevector` and `write-bytevector`. `wget` can download the
  original ZIP without UTF-8 conversion, with a configurable `net-limit`.
- [x] Specify `(unzip source-path [destination-folder])`:
  - Source is an existing local binary file, not a URL; download with `wget`
    separately. Resolve relative paths against the current directory.
  - Omitted destination is a fresh folder in the current directory: remove the
    final `.zip` suffix case-insensitively, preserving the stem's case.
    Extensionless names gain `-extracted`; `.zip`/`.ZIP` alone uses
    `archive-extracted`. Relative arguments use cwd, not the active script's path.
  - Require a new destination with an existing parent under writable storage;
    refuse existing files/folders, never overwrite or merge, and prevent the
    source from becoming an output target. Validate paths before normalization.
  - Document future success/error/partial-output semantics. Current `unzip`
    validates arguments, paths, binary readability and the whole inventory before
    reserving a fresh root. Public extraction now invokes the codecs, closes
    ports and removes its incomplete marker before returning the absolute target.
- [x] Place the portable library, examples and Lisp tests in dedicated directories.
  Initially `zip/` here; now owned by wdos under `lib/zip/`, `tests/zip/`,
  `docs/examples/` and `tools/zip/`. See `../wdos/docs/zip.md`.
- [x] Test the public contract in both evaluators: default/explicit destinations,
  normalization and home expansion, source/refusal cases, no path/string/cwd
  mutation, source byte preservation, port closure and cached `require`.
- [x] Add a thin standard-library wdos entry point **after actual extraction
  passes**, not merely after contract scaffolding tests.
  `(require 'zip)` loads `wdos/lib/zip.lisp` and its authoritative runtime
  in `wdos/lib/zip/`. It is seeded into browser/desktop/CLI hosts and precached
  offline, but never loaded/extracted automatically at boot. ZIP source copies
  and vendor sync have been removed from lisp-wdos; release fingerprints are
  taken directly from wdos. Both user examples are guarded and documented.
  In wdos, `npm run paces -- --module zip-library --module cli` verifies
  cold/cached require, docs, binary extraction, safety, host/portable paths in
  both evaluators and actual native script-runner availability.
- [x] Document planned v1 support: ordinary single-volume ZIP, stored entries (method 0)
  and raw DEFLATE (method 8), files and directories. Reject encryption,
  AES/encrypted variants, ZIP64, split archives and all other methods explicitly.
  Do not execute extracted files or interpret pickle/model data.

#### 2. Binary reader and archive inventory

- [x] Implement bounded exact-read/skip helpers over short binary reads, with
  byte offsets, little-endian integers, truncation errors and overflow checks.
- [x] Choose a strategy compatible with the current public file API: it has
  binary reads but no public seek operation. Prototype bounded multi-pass
  reading/reopening instead of loading the whole archive into Lisp memory.
  A possible sequence is: find the end record with a rolling tail buffer,
  reopen to read the central directory, then reopen to extract entries in
  increasing local-header-offset order. Implemented three forward passes with
  a bounded rolling tail; the pinned WordNet inventory reads 32326800 bytes.
  Fixture-plus-real-archive compiled test runs took roughly 4–6 seconds.
- [x] Find and validate the end-of-central-directory record, including its
  bounded comment. Do not mistake signature bytes inside a comment for a
  valid record. Verify disk numbers, entry counts, directory extent and EOF;
  detect ZIP64 sentinels/records and reject unsupported layouts.
- [x] Parse a bounded central-directory inventory: names, flags, methods,
  compressed/uncompressed sizes, CRC-32, local offsets and attributes.
  Bound and validate extra fields/comments rather than trusting their lengths.
- [x] Cross-check local headers against the inventory; validate payload extents
  and reject overlaps, duplicate offsets, inconsistent metadata and truncated
  headers/data. v1 refuses prepended/self-extracting data, gaps, extra signature
  layouts and unexplained trailing bytes; records must be contiguous.
- [x] Support ordinary data descriptors (general-purpose bit 3), with and
  without their optional signature. Use central-directory sizes to delimit
  data; never scan compressed bytes for a descriptor signature. Verify the
  descriptor's CRC/sizes against directory metadata and its physical compressed
  extent. Actual payload CRC and inflated-size verification belong to the
  phase 3 codec, not the inventory pass.

Implementation is wdos's `lib/zip/reader.lisp` and `lib/zip/inventory.lisp`. Routine offline
tests use independent generated ZIPs and metadata oracles, including maximum
comments, plausible false end records and descriptor-signature/CRC ambiguity.
Inventory names are deliberately ASCII-only for now. No destination is created;
safe output paths and Unicode/CP437 decoding remain phase 4.

#### 3. Stored data, raw DEFLATE and CRC-32

- [x] Stream stored entries directly to binary output in bounded chunks.
  Validate their sizes and CRC just as strictly as compressed entries.
- [x] Implement a bounded bit reader for **raw DEFLATE**, not a gzip/zlib
  wrapper. Support stored, fixed-Huffman and dynamic-Huffman blocks.
- [x] Build/validate canonical Huffman tables, including code-length repeats,
  end-of-block symbols, reserved symbols and invalid/oversubscribed trees.
  Handle valid degenerate trees deliberately, not through accidental fallback.
- [x] Implement length/distance copying with a 32 KiB sliding window,
  overlapping matches and checks against invalid distances or unavailable
  history. Flush bounded bytevector chunks instead of retaining whole entries.
- [x] Add incremental ZIP CRC-32, including known vectors, empty files and
  unsigned 32-bit comparison. Keep its octet input distinct from the current
  ASCII-only SHA-256 interface; CRC detects corruption, not trusted provenance.
- [x] Require a complete DEFLATE stream within its declared compressed extent;
  check actual compressed/uncompressed counts and CRC before accepting an entry.
  Reject premature EOF, invalid blocks and unexplained excess payload bytes.

Implementation is wdos's `lib/zip/crc32.lisp`, `lib/zip/inflate.lisp` and `lib/zip/payload.lisp`.
`%zip-read-payloads` makes one additional forward pass after inventory, rechecking
local headers/descriptors and streaming through caller-owned sinks. Chunks are
fresh bytevectors of at most 4096 bytes; only the whole pipeline's return signals
success. Swallowed callback errors cannot masquerade as completed decoding.
Public path mapping is now provided by the phase 4 safe-tree implementation.

The offline suite passes 108 native / 107 portable payload checks in each evaluator, with independent
zlib/zipfile fixtures and byte-for-byte output checks, forced short writes,
ownership checks, all repeat/block types and corrupt-stream refusals.
The unchanged compressed `wordnet/index.adv` member also passes compiled decoding,
CRC and byte comparison. Early full WordNet runs exceeded 120 seconds; corrected
phase 5 extraction now passes all 19 entries. Bounded host decoding/CRC and
geometric backing buffers also pass the fingerprinted full-archive release gate.

#### 4. Safe paths, resource limits and failure semantics

- [x] Preflight the entire inventory before creating output:
  - Decode names explicitly: strict UTF-8 when flagged and CP437 otherwise,
    or document a deliberately narrower v1 policy. v1 deliberately accepts
    printable ASCII header names only; Unicode overrides are not applied.
  - Reject NUL/control characters, absolute paths, drive/UNC paths,
    backslashes, `.`/`..` components and paths outside the destination.
    Preserve case; detect duplicate paths, case-only aliases and file/directory
    conflicts. Also reject portable Windows device/trailing-dot/space aliases.
  - Reject archive symlinks and special-file attributes; do not restore
    executable permissions, ownership or other host-sensitive metadata.
- [x] Verify that mounted storage also prevents symlink/alias escapes.
  Lexical path checks alone are insufficient. Refuse unsupported unsafe
  providers rather than promising containment the host cannot enforce.
  wdos now exposes read-only `filesystem-safe-extraction?`: host attestation,
  writable namespace and no nested mounts. Native dangling-link resolution and
  empty Host output commits were fixed/tested. No concurrent tree writers or
  hostile-host guarantees are promised.
- [x] Set finite, configurable limits for archive size, inventory memory,
  entries, filename bytes/depth, each output and total expanded bytes.
  Candidate dataset defaults: 64 MiB archive, 64 MiB per entry, 256 MiB total,
  4096 entries and depth 32. Public `unzip-*` parameters also bound path/name
  bytes, serialized directory bytes and logical tree-plan bytes/node counts.
  Enforce actual output counts during inflation, not just claimed ZIP sizes;
  compression-ratio limits are supplementary, not a ZIP-bomb defense by themselves.
- [x] Reserve a fresh destination, create validated parent directories and
  recheck each target before opening output. Document the lack of atomic
  rename/exclusive file-create guarantees and the policy for competing writers.
  Only newly created exact-spelling directories are reused; unexpected existing
  descendants/aliases refuse. A reserved root contains `.wdos-unzip-incomplete`
  until the whole operation succeeds; failures retain it, without recursive cleanup.
- [x] Close every input/output port on supported errors or compiled Ctrl+C abort. A suspended
  compiled debugger scope must remain resumable without duplicate output.
  Retain/report a clearly incomplete destination on failure; do not recursively
  delete user paths or claim transactional/power-loss-safe extraction.
  Compiled continue/abort during a suspended binary read passes byte/handle tests.
  Reference ordinary-file-wait Ctrl+C is not supported by its kernel; this
  limitation remains explicit rather than inventing resumable reference behavior.
- [x] Add console progress using the same principles as `wget`: current entry,
  validated bytes/entry counts, throttled repaint, unknown-total handling,
  quiet mode and a final success/failure line. Preserve console style and
  leave the prompt on a fresh line.

Implementation is wdos's `lib/zip/safe.lisp`, `lib/zip/progress.lisp` and public `unzip` in
`lib/zip/zip.lisp`. From wdos run `node tools/zip/run-tests.mjs --extract` (266 native / 265 portable Lisp checks per
evaluator), `node tools/zip/run-filesystem-tests.mjs` (storage/alias/native/progress),
and `node tools/zip/run-interruption-tests.mjs` (compiled continue/abort).
The automated release gate and thin standard-library entry now pass. Unicode
filename support remains deliberately outside v1; native UI certification is
separate from these automated checks.

#### 5. Fixtures, integration and release gate

- [x] Generate small independent supported-v1 fixtures using host tooling, not the extractor
  under test. Cover empty ZIP/files, directories, nested paths, binary octets,
  all DEFLATE block types, overlapping backreferences, comments, descriptors
  and supported filename encodings (ASCII/unflagged and ASCII/UTF-8 flagged).
  Include signature-like bytes in payloads. Unicode/CP437 names remain outside v1.
- [x] Test corruption and refusal: bad CRC/size, malformed Huffman codes,
  bad offsets/overlaps, truncated records, unsupported flags/methods, encryption,
  ZIP64, multi-volume layouts, path traversal, symlinks, collisions and bombs.
  Assert both the error and which output paths were or were not created.
- [x] Test supported short reads/writes, unwinding, interruption/replay, quiet/progress
  output, limits and existing-destination preservation in both evaluators.
  Compare extracted **bytes** with an independent ZIP implementation.
  Delayed opens now exercise both evaluators; compiled paused reads cover continue
  and abort. Unsupported reference file-wait Ctrl+C/native UI are not certified.
- [x] Run compiled integration against the pinned WordNet 3.0 and English POS archives
  recorded in `nlp/lemma/data/manifest.json` and `nlp/lemma/pos/data/manifest.json`.
  Verify archive SHA-256 separately, required members and license notices;
  do not deserialize the legacy POS pickle.
  - [x] Verify both pinned archive SHA-256, required members, exact WordNet
    license bytes, bundled NLTK hash and POS MIT notice/provenance.
  - [x] Full English POS extraction/byte comparison passes (about 111 s,
    501 MiB peak whole-harness RSS under forced-short-write stress).
  - [x] Complete corrected normal-write WordNet/POS correctness/measurement runs.
    A ten-minute WordNet run did not complete; its forced-write path matching
    was wrong and has been fixed.
    Corrected POS passes in about 70 s with 393 MiB peak whole-harness RSS;
    Corrected WordNet now passes all 19 entries / 36353991 expanded bytes,
    in about 7 min 10 s with 730 MiB peak whole-harness RSS.
- [x] Measure automated extraction time, sampled peak RSS and cancellation responsiveness.
  Document reference-evaluator time/replay limits honestly; the compiled desktop
  evaluator is the immediate dataset-download/extraction target.
  `--measure` records elapsed time, sampled whole-harness RSS and worker cleanup;
  interruption tests record debugger/finish latency. These are not codec-only
    heap or physical UI measurements. Both corrected full-archive checks and
    the optimized fingerprinted gate pass; native UI certification remains open.
- [x] Add a runnable desktop example for `wget` followed by `unzip`, plus offline tests
  using local fixtures. Public services must not be required for routine tests.
  Document unsupported ZIP features and the partial-output policy before release.
  `zip/examples/download-unzip.lisp` is tested with a simulated server; reference
  tests preload dependencies outside the pending datum. Fresh-reference startup
  is not certified because cached project require can alter replay chronology.

Phase 5 is tracked in `../wdos/docs/zip-release.md`. wdos's `tools/zip/release-check.mjs` performs
explicit pin/member/license checks, optional POS fetch, offline regressions and
full compiled extraction with artifact fingerprints. A new JSON report can
record passes/failures without publishing. The optimized automated release gate
passes in `/tmp/opencode/extraction-three-improvements-20261215.json`, including
full byte comparisons for both archives and stable runtime/compiler/host/source
fingerprints. The standard-library entry is now shipped, explicitly required
rather than loaded at boot. This is not native Tauri/UI certification.

### Upstream dataset import — still separate

- [x] Implement the full pinned-source Lisp downloader/importer pipeline.
  - Depend on the completed ZIP extractor and byte-oriented cryptographic
    checksum support; binary I/O is now available.
  - Fetch original upstream archives, retain pinned sources and license notices,
    and convert supported datasets into wdos runtime formats.
  - Stage and validate imports before activation; preserve the current version
    on errors or cancellation.
  - Keep upstream NLTK oracle/parity generation distinct from dataset importing.
  - Scope supported packages explicitly; do not imply support for arbitrary
    Python models or unsafe pickle execution.

`nlp/delivery/upstream.lisp` provides `dataset-import-upstream` and
`dataset-import-archive`. Binary SHA-256, safe extraction, WordNet index/exception
conversion and modern POS JSON conversion feed `dataset-install-prepared`.
That local installer validates before a new receipt commit and does no I/O
after commit. No pickle is loaded and existing loader snapshots stay stable.
See `nlp/delivery/UPSTREAM.md`; `node dev/nlp/run-upstream-tests.mjs` passes in both
evaluators, including simulated real-device downloads and late write failures.

- [x] Finish full pinned WordNet/POS production-import correctness checks against
  the committed Python-derived output files.
  - [x] Full English POS import passes archive pin, conversion, validation and
    activation; classes/dictionary match exactly and weights match numerically.
    Complete test run: about 26 min 38 s, 940 MiB peak whole-harness RSS.
   - [x] Full WordNet import passes archive pin, extraction, conversion, validation
     and activation; all eight generated lexical/exception files match the
     committed Python outputs exactly. Complete test run: about 32 min 20 s,
     722 MiB peak whole-harness RSS.
- [x] Review import/hash/conversion performance only after those checks pass.
   Both complete pinned import processes and failure/activation protocol are now
    proven. The review and first optimizations are complete; measurements describe
   the whole test harness, not importer-only heap or isolated import time.
   Started in `nlp/delivery/PERFORMANCE.md`: benchmark-only stage instrumentation
   (`nlp/tools/upstream-profile.lisp`, runner `--profile`) has a passing smoke test.
   Full POS profiling passes: prepare/install consume about 82% of measured
   production-stage time; post-test verification alone adds about 5 minutes.
   SHA/copy/verify is the first optimization target, not weakened validation.
   Implemented bounded host SHA-256 via scoped `call-with-sha256`; ordinary
   incremental states remain portable. Accelerated and device-absent fixtures
   pass in both evaluators with unchanged activation-failure checks. Full POS
   oracles pass (~3m21s versus ~29m11s prior profiled run; single-run evidence).
   Full WordNet oracles also pass (~8m40s versus ~32m20s earlier whole-test baseline);
   extraction then consumed ~90% of its measured production-stage time.
   Implemented all three extraction follow-ups: bounded host DEFLATE/CRC,
   geometric Memory/Host backing buffers and production-pin-only WordNet member
   selection. Both pinned output oracles pass: WordNet extraction ~20s and whole
   test ~1m20s; POS extraction ~18s and whole test ~2m31s (single-run observations).
   Native/portable ZIP fixtures, selected-member safety, storage/replay/progress,
   scoped Node disk and compiled continue/abort checks pass. Full-member WordNet
   extraction also passes (~1m44s versus ~7m36s), independently of member skipping.
   Fingerprinted full-archive gates pass for both archives, including independent
   byte comparisons of every member; the automated report is
   `/tmp/opencode/extraction-three-improvements-20261215.json`. The prior wdos
   full regressions passed 48 modules. After promotion, focused ZIP,
   standard-library, PWA and example checks plus typecheck/site build pass; the
   expanded full registry has not been rerun. Allocation attribution and
   controlled repeat profiles remain open.

## Completed preparation

- [x] Implemented Treebank-style tokenization with NLTK comparison fixtures.
- [x] Added NLTK English stop-word data; filtering remains a separate decision.
- [x] Implemented and documented the standalone Snowball English stemmer.
- [x] Moved Snowball code, examples, tests and data into `nlp/snowball/`.
- [x] Chose explicit-POS WordNet lemmatization before automatic POS tagging.
- [x] Keep runtime separate from maintenance tooling. The earlier Python
  importers/generators/unit tests are now retired and their caches removed.
  Necessary host validation lives in `dev/nlp/`; user-facing `nlp/tools/`
  contains Lisp bootstrap/policy tests/profiling and frozen fixture data.
  Existing independent fixtures, model data and notices are unchanged.
- [x] Organize Lisp scripts under `nlp/lemma/examples/`, `nlp/lemma/tests/`,
  `nlp/lemma/pos/examples/` and `nlp/lemma/pos/tests/`, with updated relative paths.
  Use `run-file` for example/test entry and `require` for libraries.
- [x] Remove the four unused generated WordNet descriptors, stop generating
  them, and update provenance/tests while preserving raw data and licenses.
