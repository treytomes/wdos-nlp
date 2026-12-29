# Upstream-import performance review

Correctness is the baseline: both full pinned imports and the independent output
comparisons pass. No verification or activation guarantees have been removed.
This review starts with measurement, not speculative optimization. The first
measured optimization is implemented below.

## Existing whole-test baselines

| Dataset | Complete test time | Peak whole-harness RSS |
| --- | --- | --- |
| WordNet | 1939939 ms (~32 min 20 s) | 756645888 bytes (~722 MiB) |
| English POS | 1598376 ms (~26 min 38 s) | 985305088 bytes (~940 MiB) |

These include fixtures, the real import, post-import `dataset-verify`, and host
byte/numeric oracle comparisons. RSS includes the worker, input/expected buffers
and test harness. Neither number is an isolated importer-time/heap measurement.

Prior extraction-only test runs were roughly 430 seconds for WordNet and
70 seconds for English POS. Although these are not directly comparable isolated
benchmarks, extraction alone cannot explain the complete import times.

## Stage instrumentation

```sh
# Fast instrumentation smoke test, still checks converted data/activation.
node dev/nlp/run-upstream-tests.mjs --compiled --profile

# Full pinned stage measurements and unchanged output-oracle checks.
node dev/nlp/run-upstream-tests.mjs --compiled --profile --id english-pos \
  --archive /path/to/averaged_perceptron_tagger_eng.zip --timeout-ms 3600000
node dev/nlp/run-upstream-tests.mjs --compiled --profile --id wordnet \
  --archive wordnet.zip --timeout-ms 3600000
```

`nlp/tools/upstream-profile.lisp` is **benchmark-only**. It wraps archive/notice hashing,
extraction, conversion, preparation, installation, copy and verify operations.
`UPSTREAM_STAGES` records calls, cumulative inclusive time and maximum call time.
Nested durations overlap: do not add copy/verify time to the enclosing
prepare/install stages. Profiling is not loaded by production importers, and its
post-call clock observation does not alter production's last-I/O commit contract.

One warmed tiny-WordNet smoke run measured:

| Operation | Calls | Inclusive time |
| --- | ---: | ---: |
| `unzip` | 1 | 62 ms |
| `%ui-wordnet` | 1 | 914 ms |
| `dataset-prepare` | 1 | 934 ms |
| `dataset-install-prepared` | 1 | 3099 ms |
| post-import `dataset-verify` | 1 | 932 ms |
| `sha256-file` (archive and notices, nested) | 3 | 1051 ms |
| `%dd-copy` (nested) | 20 | 1853 ms |
| `%dd-verify` (nested) | 3 | 2966 ms |

The smoke run is preliminary evidence, not a full-corpus percentage breakdown.

### Full pinned English POS profile

The full profiled import and unchanged output oracles pass. Whole-test time was
1751066 ms (~29 min 11 s); peak whole-harness RSS was 1113677824 bytes (~1062 MiB).
This is a separate run, not a demonstrated regression versus the unprofiled
baseline; scheduling/GC variance and profiling need repeat-run control.

| Stage | Calls | Inclusive time |
| --- | ---: | ---: |
| Archive `sha256-file` | 1 | 109554 ms (~1 min 50 s) |
| `unzip` | 1 | 79953 ms (~80 s) |
| `%ui-pos` conversion (includes notice hash) | 1 | 61191 ms (~61 s) |
| `dataset-prepare` | 1 | 301413 ms (~5 min 1 s) |
| `dataset-install-prepared` | 1 | 867547 ms (~14 min 28 s) |
| Benchmark's post-import `dataset-verify` | 1 | 296996 ms (~4 min 57 s) |
| `%dd-copy`, nested in prepare/install | 8 | 586646 ms |
| `%dd-verify`, nested in install/post-test verify | 3 | 873729 ms |

The top-level production stages total about 1419658 ms (~23 min 40 s), excluding
the benchmark's final verification and fixture/setup/oracle overhead. Installation
and preparation account for roughly **82%** of that measured production-stage
time. Do not add the nested copy/verify rows again. The other notice-file hash
took 129 ms and is already inside conversion.

The largest copied file, the ~4 MiB weights table, took 293633 ms in a copy/hash
operation—about 14 KiB/s. The 1.5 MiB archive hash shows similar throughput.
Together with the repeated pass count, this strongly prioritizes the portable
SHA/copy/verify path over JSON conversion or Huffman work for the first optimization.
Copy/verify rows also include I/O and structural validation, so this is not a
claim that every millisecond is SHA alone.

Whole-harness RSS still cannot distinguish expected-data buffers, filesystem
snapshots, transient vectors and live codec memory. Allocation/live-memory
attribution remains open; no production heap bound follows from this table.

## Confirmed repeated work and candidate hotspots

1. **Prepared data is hashed repeatedly.** Preparation's copy hashes files;
   installation verifies the source, hashes the copy, and verifies the destination.
   The test then verifies the installed release again. That is five digest passes
   over runtime files, besides archive and notice hashes. Some are production
   safety checks, one is benchmark-only. Do not simply skip them.
2. **Portable SHA-256 is allocation-heavy.** Each compression block builds
   two-limb words/schedule values; each round creates more vectors and vararg lists.
   Native digest acceleration behind the same checked API is a candidate, with
   the portable path retained and unchanged binary/ASCII oracle tests.
3. **WordNet extracts unnecessary data.** The archive expands ~36 MiB, but the
   lemmatizer needs only indexes, exceptions and notices. An importer-only selected
   member path could avoid decoding synset definitions, *after* validating the
   trusted whole-archive pin and retaining required-member CRC/safety checks.
   Generic `unzip` must keep its full-archive contract.
4. **Filesystem growth is quadratic.** Memory/Host providers currently allocate
   an exact larger array and copy existing data whenever a write extends a file.
   Geometric capacity plus a separate logical length is a candidate, but needs
   read/seek/truncate/zero-gap/close regression tests and must not change semantics.
5. **CRC/inflate are per-byte general Lisp calls.** Profile after separating SHA
   and writes; optimize hot loops or supported primitives without bypassing stream,
   history, CRC, size, output ownership or resource checks.

## Implemented: bounded host SHA-256

wdos now exposes `/dev/hash/sha256`, a fixed-buffer JavaScript SHA-256 device
available in Node, browsers and desktop without changing the Wasm ABI.
Sessions belong to one Host and are destroyed when their last handle closes.
Defaults cap sessions at 16, handles at 256 and input at 2147483647 bytes/session;
oversized writes are refused atomically. No whole-input hash buffer is retained.

`call-with-sha256` scopes an incremental state and closes both session/data ports
on return or unwind. `sha256-file`, `sha256-ascii` and `%dd-copy` use that scope,
retaining their limits and every verification pass. `sha256-begin` remains pure
and portable, including states retained in images. Scoped states fall back when
the device is absent; errors after acquisition propagate, not silently fall back.
ASCII is still checked before any update, and binary data remains exact octets.
Discovery reads the advertised `/dev` entries rather than probing `clone`, so
exhausted sessions do not masquerade as absence. `node dev/nlp/run-sha256-tests.mjs`
checks host/portable digests, post-acquisition write refusal and session-cap
refusal in both evaluators.

The independent binary vectors, mixed/chunked updates, sealed/escaped state
errors, session cleanup and complete importer fixtures pass in both evaluators.
The same fixture/network/activation-failure tests also pass with `--portable`.

### First full pinned accelerated POS run

All generated outputs still match the independent Python oracles. This run used
the initial implementation before the later binary-clone acquisition correction
needed for reference compatibility; compiled digest semantics are unchanged.

| Stage | Earlier portable profile | Accelerated profile |
| --- | ---: | ---: |
| Archive hash | 109554 ms | 1629 ms |
| Extraction | 79953 ms | 66586 ms |
| Conversion | 61191 ms | 53038 ms |
| Preparation | 301413 ms | 15105 ms |
| Installation | 867547 ms | 41680 ms |
| Test's final verification | 296996 ms | 15366 ms |
| Whole test/oracles | 1751066 ms | 200826 ms |

Whole-test time fell from ~29m11s to ~3m21s (~8.7x); installation is ~20.8x faster
and preparation ~20.0x. The measured production-stage sum fell from 1419658 ms
to 178038 ms (~8.0x). These are single-run observations, not controlled confidence
intervals; other focused tests ran concurrently during part of the accelerated
run. Extraction/conversion are now larger fractions of the remaining work.
Peak whole-harness RSS was 896286720 bytes (~855 MiB); this is not isolated
importer heap or a proven memory bound.

### First full pinned accelerated WordNet run

All eight generated lexical/exception files match the committed Python outputs.
Whole-test time was 520029 ms (~8m40s), versus the earlier unprofiled whole-test
baseline of 1939939 ms (~32m20s), about 3.7x faster. These differently instrumented
single runs are not a controlled speedup estimate.

| Stage | Accelerated profile |
| --- | ---: |
| Archive hash | 12003 ms |
| Extraction | 455506 ms (~7m36s) |
| Conversion (includes notice hashes) | 10102 ms |
| Preparation | 7055 ms |
| Installation | 20503 ms |
| Test's final verification | 7338 ms |

Extraction accounts for about 90% of the top-level production-stage sum
(505169 ms). Peak whole-harness RSS was 761917440 bytes (~727 MiB), not isolated
importer heap. This run includes the binary-clone acquisition correction; later
changes only refine discovery/error tests and separate the portable finish helper.

No filesystem, conversion, extraction or receipt-commit shortcut was applied.

## Implemented: extraction improvements

All three follow-up improvements are implemented:

1. **Bounded host DEFLATE/CRC:** `/dev/inflate` uses an incremental JavaScript
   decoder, with 32KiB history, at most 64KiB queued input, bounded Huffman tables
   and owned 4KiB output chunks. It checks exact compressed consumption, stream
   validity, output size/limit and CRC. Lisp retains archive/path/attribute/
   descriptor/fresh-tree/marker policy and reassembles short VM reads into the
   same 4KiB sink contract. Failed sessions latch errors; scopes close ports.
2. **Geometric byte storage:** Memory and whole-file Host providers reuse backing
   capacity while preserving their logical `data` lengths. Reads/seek/bridge
   commits cannot see spare capacity; gaps are zeroed and truncate discards it.
   Growing a file by small writes no longer copies the entire prefix every time.
   This does not change the Host bridge's whole-file commit-on-close behavior.
3. **Pinned WordNet selection:** after checking the entire archive SHA-256,
   production imports materialize only ten required files, 6402770 of 36353991
   expanded bytes (17.6%). Complete inventory/tree/attribute/extent/descriptor
   checks still cover every entry. Selected files retain stream/size/CRC checks.
   Unused payloads are skipped, **not separately inflated/CRC-audited**. This is a
   narrower pinned-import contract, not generic full-unzip certification.

The archive must remain unchanged between passes; selection does not create a
snapshot or hostile-concurrency guarantee. Missing/duplicate/directory selections
fail before raw-root creation. Unsafe unused entries still reject the full tree.
Ordinary `unzip` defaults to full extraction and CRC verification of every member.

### First combined measurements

Both complete pinned imports still pass unchanged Python-derived output oracles.
WordNet's eight files are byte-identical; POS classes/dictionary are byte-identical
and weights numerically identical.

| Dataset/stage | SHA-only acceleration | All extraction improvements |
| --- | ---: | ---: |
| WordNet extraction | 455506 ms | 20061 ms |
| WordNet whole test/oracles | 520029 ms | 80311 ms |
| POS extraction (no selection) | 66586 ms | 18141 ms |
| POS whole test/oracles | 200826 ms | 151323 ms |

WordNet's extraction is about 22.7x faster (~7m36s → ~20s), and the whole test
about 6.5x faster (~8m40s → ~1m20s) relative to the SHA-only run. Work reduction
is intentional, so this is not a same-work codec speedup. POS extraction is about
3.7x faster and its whole test about 1.3x; it still extracts all members.
These are single-run observations with other focused checks active during parts
of the runs, not controlled confidence intervals.

A separate `--full-extraction` WordNet run passes all importer oracles while
decoding/CRC-auditing every member. Its extraction stage took **104079 ms**
(~1m44s), versus 455506 ms (~7m36s) with the earlier portable codec/exact-growing
storage: about 4.4x faster for full-member extraction. Selection reduces that
to 20061 ms (~20s), a further ~5.2x work-reduction benefit. The full-member whole
test took 171668 ms (~2m52s). These comparisons still include scheduling variance
and some concurrent regression/oracle work, not isolated codec benchmarks.

Whole-harness peak RSS was 655257600 bytes (~625 MiB) for WordNet and 863444992
bytes (~823 MiB) for POS. These include the worker, fixtures, source/output/oracle
buffers and snapshots; they are not isolated importer memory measurements.

### Regression and comparison commands

```sh
node ../wdos/tools/zip/run-tests.mjs                 # host codec, both VMs
node ../wdos/tools/zip/run-tests.mjs --portable      # portable codec, both VMs
node ../wdos/tools/zip/run-filesystem-tests.mjs      # includes scoped Node disk/replay
node ../wdos/tools/zip/run-interruption-tests.mjs    # compiled continue/abort with ports
node dev/nlp/run-upstream-tests.mjs

# Same importer, but full WordNet member extraction for comparison.
node dev/nlp/run-upstream-tests.mjs --compiled --profile --full-extraction \
  --id wordnet --archive wordnet.zip --timeout-ms 3600000
# Optional portable-codec comparison, retaining fast SHA and geometric storage.
node dev/nlp/run-upstream-tests.mjs --compiled --profile --full-extraction \
  --portable-inflate --id wordnet --archive wordnet.zip --timeout-ms 3600000

# Independent full-archive byte comparisons, not selected-member imports.
node ../wdos/tools/zip/release-check.mjs --run --wordnet wordnet.zip \
  --pos /path/to/averaged_perceptron_tagger_eng.zip --report /path/to/new-report.json
```

Native and portable ZIP contracts/inventory/payload/extraction fixtures pass in
both evaluators. Storage/observed-alias/progress, delayed-open replay, scoped Node
disk, compiled continue/abort and importer activation-failure gates also pass.
The full-member profile and fingerprinted full-archive byte comparisons pass.
The report is `/tmp/opencode/extraction-three-improvements-20261215.json`:
all five regression groups pass, both complete archives match independent byte
oracles, source/runtime/compiler/host fingerprints remain unchanged, and the
automated gate reports `releaseReady: true` (no publishing occurred).
The fixture-plus-archive extraction runs took 126435 ms for WordNet and 20037 ms
for POS, with whole-harness peak RSS 629080064 and 426766336 bytes respectively.
These are separate full-archive runs, not importer-stage timings.
The prior full wdos regression run passed all 48 registered modules. After the
ownership move, focused ZIP/ZIP-library/PWA/example checks, typecheck and site
build pass; the now-expanded full registry has not been rerun end-to-end.
Native Tauri UI certification is not implied by headless results.

## Roadmap review

The native-hash and performance-review roadmap tasks are complete, not merely
proposals. The automated ZIP release gate passes. Its proven runtime is now
owned authoritatively in wdos and exposed through optional
`(require 'zip)`, with cold/cached, safety and native/portable checks in both VMs.
The former lisp-wdos ZIP runtime, tests, examples and tooling have moved to wdos;
the importer here requires its standard library rather than keeping a copy.
After removal, both full pinned importer/output oracles still pass: WordNet
87022 ms (~1m27s), POS 155403 ms (~2m35s), including fixtures/final audits/oracles.
These concurrent validation runs are migration proof, not new benchmark claims.
The canonical wdos full-archive gate also passes with no lisp-wdos ZIP sources:
`/tmp/opencode/wdos-authoritative-zip-20261215.json`, all five regression groups,
all 19 WordNet and four POS members byte-compared, stable fingerprints and
`releaseReady: true`. The runtime and release tooling no longer depend on a
sibling checkout; the archives are explicit local inputs, not bundled data.
The remaining roadmap checkboxes concern licensed reproducible training research,
larger independent held-out evaluation, and an explicitly configured/published
static dataset endpoint. None is claimed complete by importer/codec benchmarks.

## NLP folder relocation

The libraries and tooling now live under `nlp/`; imports and test seeds use the
actual `/home/nlp/...` layout. Both full pinned imports and unchanged output
oracles pass after relocation: WordNet 81012 ms, POS 146364 ms for the complete
fixture/import/final-audit/oracle runs. Extraction stages were 20119 ms and
15368 ms respectively. These parallel validation runs confirm path correctness,
not a new speedup; algorithms, archive pins and installed dataset storage were
not changed.

## Review order

- [x] Prove complete imports and record honest whole-harness baselines.
- [x] Add and smoke-test stage instrumentation without production API changes.
- [x] Finish full POS stage profile and separate post-test verification cost.
- [x] Obtain a full accelerated WordNet stage profile.
- [ ] Repeat the POS/WordNet profiles if controlled estimates are needed.
- [ ] Repeat runs and measure allocation/live-memory sources.
- [x] Select the first target: accelerate SHA-256 behind the same checked API,
  retaining portable fallback and all archive/file/activation integrity checks.
- [x] Implement bounded scoped host SHA-256 with portable fallback.
- [x] Pass the full pinned accelerated POS output-oracle test.
- [x] Pass the full pinned accelerated WordNet output-oracle test.
- [x] Re-run binary SHA, conversion and failure/commit checks, with both full pinned
  oracle tests passing.
- [x] Finish the complete wdos regression suite (47 modules, zero failures),
  typecheck and site build.
