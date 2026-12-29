# Pinned upstream dataset import

The importer implements the complete local pipeline in Lisp: **download → binary
SHA-256 → ZIP extraction → conversion → prepared-data validation → activation**.
It uses the existing WordNet/POS loaders and append-only delivery store.
No import or network operation runs on `require`.

ZIP is now supplied by wdos's authoritative `(require 'zip)` standard library.
There is no `lisp-wdos/zip/` copy. Use an updated wdos build; library sources,
examples, tests and release tooling live in that repository. The dataset importer
and its conversion/oracle tests remain here.

```lisp
(run-file "nlp/tools/bootstrap.lisp") ; audit/reuse or install both datasets

;; Or call individual imports explicitly:
(require "/home/nlp/delivery/upstream.lisp")
(dataset-import-upstream "wordnet")
(dataset-import-upstream "english-pos")

;; Already downloaded original archive; the same pinned hash is mandatory.
(dataset-import-archive "wordnet" "/home/wordnet.zip")
(dataset-import-archive "english-pos" "/home/averaged_perceptron_tagger_eng.zip"
                        "/home/.wdos-datasets")
```

The only supported IDs are `"wordnet"` and `"english-pos"`. Remote imports use the
pinned URLs/hashes from `nlp/lemma/data/manifest.json` and
`nlp/lemma/pos/data/manifest.json`; callers cannot supply arbitrary remote model URLs
or turn off archive verification through the public API. Local archives must be
absolute ordinary files, not devices/URLs. The optional store root defaults to
`dataset-store-root` (`/home/.wdos-datasets` unless configured).

## What gets imported

- **WordNet 3.0 / NLTK 3.9.2:** verify archive SHA-256, the version notice and exact
  WordNet/NLTK license hashes. Validate index syntax, POS, counts and offsets;
  sort unique lexical lemmas; preserve exception candidate order with NLTK's
  last-duplicate-key-wins policy. Produce the existing eight
  `wordnet-*.{words,exceptions}` files plus license notices.
- **English averaged-perceptron JSON model:** verify the pinned archive and the
  bundled MIT provenance notice. Read only its classes, dictionary and weights
  JSON; validate object types, keys, unique classes, labels and finite bounded
  numbers. Sort classes/keys, map labels to IDs and produce `classes.txt`,
  `tagdict.tsv`, `weights.tsv`, and `MODEL-LICENSE.txt`. Float spelling may differ
  from Python's repr, but numeric values/inference must match.

There is **no pickle deserialization or execution**, training, arbitrary model
support, or NLTK oracle generation. Extracted `.lisp`/pickle files are never loaded.
The runtime prepared formats remain ASCII-only. ZIP safety/limits still apply.

### Extraction acceleration and selected WordNet members

When wdos advertises `/dev/inflate`, payload decoding/CRC runs in a bounded host
session; the portable Lisp decoder remains the device-absent fallback. Generic
`unzip` still decodes and CRC-checks **every** member. All archive/path/attribute,
size-limit, fresh-tree and descriptor checks remain in Lisp.

The **production-pinned WordNet importer only** extracts its four indexes, four
exception files, README and LICENSE (6402770 of 36353991 expanded bytes).
It first checks the SHA-256 of the **entire** archive. Every entry, including
unused ones, still passes complete inventory/tree/attribute/extent/descriptor
validation before/while extraction. Selected members retain stream/size/CRC
checks; unused payloads are skipped, not individually inflated/CRC-audited.
This is an explicitly narrower importer operation, not generic unzip success.
Missing selected files fail before raw-root creation.

This relies on the pinned source remaining unchanged during the multi-pass import,
as does the existing importer; it is not a hostile-concurrency or snapshot
guarantee. All eight generated runtime files are still independently compared.

## Staging, validation and commit

Imports reserve new numbered work directories under `<store>/imports/<id>/`,
retaining source/extracted/converted/prepared artifacts for inspection.
`.import-incomplete` marks conversion work until a complete prepared manifest is
written. It is removed **before** installation: absence is not evidence of
activation. Failure reports the retained work path; no recursive cleanup occurs.

`dataset-install-prepared` validates the local manifest, file hashes and record
structure, copies to a new version directory, validates again and writes the
snapshot manifest. Only then does it append a new activation receipt. The receipt
is the commit point; no readback or cleanup I/O follows it inside that operation.
Pre-commit failures leave older activations valid. Already-loaded application
tables are not replaced; use a fresh VM to pick up an import.

There is no fsync/atomic-rename guarantee. A lost acknowledgement or interruption
at/after the final receipt write can leave commit status uncertain; inspect
`dataset-current` rather than claiming rollback of an already valid receipt.
Absence of an import/ZIP marker or mere directory existence never proves success.

## Binary SHA-256

The existing portable SHA-256 library now also provides:

```lisp
(require "/home/nlp/delivery/sha256.lisp")
(sha256-file "/home/wordnet.zip") ; default input cap 64 MiB
(define state (sha256-begin))
(sha256-update-bytes! state (bytevector 0 128 255))
(sha256-finish! state)
```

Octets are hashed without UTF-8 decoding. The old ASCII API and checks remain
unchanged. Digests, prepared sizes/counts and every structured runtime file are
checked before activation.

## Tests and current evidence

```sh
node dev/nlp/run-bootstrap-tests.mjs
node dev/nlp/run-upstream-tests.mjs
node dev/nlp/run-delivery-tests.mjs

# Production pins and committed Python conversion oracles; intentionally long.
node dev/nlp/run-upstream-tests.mjs --compiled --id wordnet \
  --archive wordnet.zip --timeout-ms 3600000
node dev/nlp/run-upstream-tests.mjs --compiled --id english-pos \
  --archive /path/to/averaged_perceptron_tagger_eng.zip --timeout-ms 3600000
```

These are optional maintainer host checks, not required by user setup. The
Python fixture generator is retired; frozen independent archives and expected
outputs are retained unchanged. Routine tests use independent tiny ZIPs and
previously generated Python conversion oracles, not public
services. Both evaluators pass binary digest vectors, local conversion/activation,
bad hashes/missing/malformed model refusals, late version-copy/receipt failures,
and loader selection. Separate datums exercise actual `/dev/net` with a simulated
transport for both dataset IDs, keeping reference replay bounded.

The complete fixture pipeline and full pinned English POS import are proven.
The POS archive was hash-checked, extracted, converted, validated and activated;
classes/dictionary match the committed Python outputs exactly and weights match
numerically. Its complete test run took 1598376 ms (about 26 min 38 s), with
985305088 bytes (about 940 MiB) peak whole-harness RSS—not importer-only heap.
The full pinned WordNet import also passes archive verification, extraction,
conversion, validation and activation. All eight generated lexical/exception
files match the committed Python-derived outputs exactly. Its complete test run
took 1939939 ms (about 32 min 20 s), with 756645888 bytes (about 722 MiB) peak
whole-harness RSS.
The compiled desktop evaluator is the production target. Portable hashing,
extraction and conversion can be slow; performance review was deferred until
these full correctness checks finished. These initial timings include the
fixture suite and output verification, not just an isolated import.

The measurement-first review and stage-profile commands are in
[`PERFORMANCE.md`](PERFORMANCE.md). Profiling is benchmark-only; production pins,
validation and activation ordering are unchanged.
