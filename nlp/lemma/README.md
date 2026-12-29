# Explicit-POS WordNet lemmatizer

A standalone **wdos Lisp** library matching **NLTK 3.9.2's
`WordNetLemmatizer` with WordNet 3.0**. Data preparation is now Lisp-only;
independent expected results were originally generated externally with Python.
The library and example run offline without
Python, NLTK, regexes, Snowball, or a trained POS model.

This folder contains runtime Lisp, data and documentation only. Fresh setup is
[../tools/bootstrap.lisp](../tools/bootstrap.lisp); optional JavaScript VM/oracle
adapters live in [../../dev/nlp/](../../dev/nlp/README.md), outside user tooling.
The obsolete Python importers/generators are removed.

## Layout

- Root: reusable WordNet/word-bag libraries, documentation and licenses.
- `examples/`: isolated WordNet, word-bag and automatic-lemmatization demos.
- `tests/`: Lisp test entry points and their fixtures.
- `data/`: plain WordNet records and provenance metadata; no generated descriptors.
- `pos/`: POS libraries, with their own `data/`, `examples/` and `tests/`.

## Use

From the `lisp-wdos` project root:

```lisp
(require "nlp/lemma/wordnet-lemma.lisp")
(display (lemmatize "dogs"))
(newline)
(display (lemmatize "went" 'v))
(newline)
(display (lemma-candidates "saw" 'v))
(newline)
```

Output:

```text
dog
go
(saw see)
```

Run the isolated example:

```lisp
(run-file "nlp/lemma/examples/lemma-demo.lisp")
```

### API

| Procedure | Behavior |
|---|---|
| `(lemmatize word [pos])` | Shortest valid lemma, or the original input if none exists |
| `(lemma-candidates word [pos])` | Ordered, distinct valid candidates; empty list if none exists |
| `(lemmatize-list words [pos])` | New list of lemmas, retaining input order |

POS defaults to **noun**, not automatic detection. Accepted tags are symbols
`'n`, `'v`, `'a`, `'r`, `'s`, or strings `"n"`, `"v"`, `"a"`, `"r"`, `"s"`:
noun, verb, adjective, adverb, satellite adjective. Unsupported tags, extra
arguments, non-string tokens and invalid batch inputs raise errors.

**Input case is preserved.** `"Dogs"` remains `"Dogs"`, as it does in NLTK.
Lowercase explicitly if desired. Punctuation, spaces and Treebank contraction
fragments are not normalized. Empty strings/lists are supported. Caller
strings and lists are never changed.

## Algorithm and ambiguity

1. Select the lexical index, exception map and suffix rules for the supplied POS.
2. If an exception exists, use its candidate list instead of suffix rules.
3. Otherwise apply each matching suffix substitution **once to the original
   token**, in NLTK's specified order. Never recursively strip new candidates.
4. Check the original token first, followed by the generated candidates.
5. Keep only candidates present in the POS-specific dictionary and deduplicate
   them without reordering.
6. Pick the shortest valid candidate. Equal-length ties preserve the first.
   If there are no candidates, return the original string.

This reproduces some surprising results:

- `us/n` has candidates `("us" "u")`, so the chosen lemma is `"u"`.
- `saw/v` has candidates `("saw" "see")`; both have length three, so `"saw"`
  wins. The earlier proposed `saw/v → see` example was not NLTK-compatible.
- `better/a` has candidates `("better" "good" "well")`, so `"good"` wins.

The `s` path shares adjective rules, exceptions and morphology membership,
matching NLTK 3.9.2's `_morphy` behavior. Its reader installs an `s` key for
every adjective entry, even if that entry has no satellite offsets; `_morphy`
checks key presence. This is not an API for selecting satellite synsets.

The library does **not** infer grammatical context or choose the intended
sense. Automatic sentence-level POS tagging is a later project.

## Data, loading and memory

The committed extraction contains:

| POS | Lemma keys | Exception keys |
|---|---:|---:|
| noun | 117,798 | 2,050 |
| verb | 11,529 | 2,401 |
| adjective | 21,479 | 1,489 |
| adverb | 4,481 | 7 |

Only lexical keys and morphology exceptions are retained. Definitions,
synsets, offsets, semantic relationships and frequency counts are omitted.
Duplicate exception keys follow NLTK's **last line wins** policy; candidate
order within the retained line is unchanged.

Trusted local Lisp code loads sorted `.words` and `.exceptions` files through
`data-reader.lisp`, using bundled counts or validated installed-release metadata.
There are no generated WordNet Lisp descriptors; only plain records, their
provenance manifest and accompanying licenses are retained.
The loader streams into pre-sized vectors, checks the
declared record count and rejects empty/malformed records. Binary search
avoids an additional hash-table index. All four POS datasets are eagerly
loaded on the first `require`; subsequent requires reuse them.

Compiling a huge literal dictionary was measured and rejected: it inflated
compiled-evaluator process memory above 2 GiB. The streamed form reduced a
demo run to roughly **0.5 seconds / 251 MiB process RSS** in the reference
evaluator and **1.5 seconds / 256 MiB process RSS** in the compiled evaluator.
These are whole-process measurements, including boot, test filesystem and
runtime, not the dictionary's isolated memory size. They vary by machine.

## Tests

From a running wdos REPL:

```lisp
(run-file "nlp/lemma/tests/lemma-tests.lisp")
```

The tests exercise the public API, all morphology exception keys, suffix
rules, dictionary boundaries, candidate ordering, shortest/tie selection,
case, punctuation, empty input, invalid arguments, batch behavior, input
preservation, and the streaming loader's success/error cases.

From the project root on a development machine:

```sh
node dev/nlp/lemma/run-tests.mjs
node dev/nlp/lemma/run-tests.mjs --demo
```

This optional host adapter uses `run-file` in the adjacent `../wdos` checkout and tests both evaluators.
Set `WDOS_ROOT` to use another checkout. `--reference` or `--compiled` selects
one evaluator. The runner also checks repeated `require` behavior.

`tests/nltk-fixtures.lisp` contains **7,600 independently generated fixtures**,
each asserting both the candidate list and selected lemma. Expected results
come from the actual pinned Python `_morphy` and `lemmatize` methods, not from
the Lisp code. Runtime tests do not require Python or internet access.

The current suite passes **15,243 Lisp checks in each evaluator**. The retired
Python importer/generator had 22 passing unit checks; it is not a runtime dependency.

## Prepare fresh data

```lisp
(run-file "nlp/tools/bootstrap.lisp")
```

The Lisp importer downloads pinned sources, checks archive/license hashes,
converts to the runtime formats, validates and installs a new version.
For a local original ZIP, use `dataset-import-archive`. It does not overwrite
the bundled reference tables; installations use the versioned dataset store.
See [../tools/README.md](../tools/README.md).

Independent NLTK fixtures and source hashes are retained unchanged. Their
generator names are historical provenance, not available commands. Future
model/version changes require independently generated external reference results,
not expected values derived from this Lisp implementation.

## Word-bag integration

Phase 3's reusable pipeline, explicit-POS examples, preprocessing policies and
source-form reports are documented in [WORD-BAG.md](WORD-BAG.md). Run the smaller
example with `(run-file "nlp/lemma/examples/word-bag-demo.lisp")`, or the full three-model table
with `(run-file "nlp/word-bag.lisp")`.

```sh
node dev/nlp/lemma/run-tests.mjs --word-bag
node dev/nlp/lemma/run-tests.mjs --word-bag-demo
node dev/nlp/lemma/run-tests.mjs --app
```

## Automatic POS tagging

Phase 4's standalone pretrained tagger is documented in
[pos/README.md](pos/README.md). It tags original tokens before normalization,
maps Penn labels to WordNet POS, and retains both in word-bag provenance.
The main demo uses automatic tagging by default; explicit-POS APIs remain.

```lisp
(run-file "nlp/lemma/examples/auto-lemma-demo.lisp")
```

```sh
node dev/nlp/lemma/run-tests.mjs --pos
node dev/nlp/lemma/run-tests.mjs --auto
```

## Prepared dataset delivery

The WordNet and POS loaders now prefer valid installed releases from
`/home/.wdos-datasets` (or the `'dataset-root` setting in `*env*`) and otherwise
use bundled files. Start a fresh VM after updating; loaded tables remain stable.
The trusted local WordNet reader uses record counts directly rather than
executing downloaded descriptors.

See [../delivery/README.md](../delivery/README.md) for Lisp preparation,
network installation, append-only activation, integrity checks and limitations.

## Sources and licensing

- [NLTK lemmatizer, tag 3.9.2](https://github.com/nltk/nltk/blob/3.9.2/nltk/stem/wordnet.py)
- [NLTK corpus reader, tag 3.9.2](https://github.com/nltk/nltk/blob/3.9.2/nltk/corpus/reader/wordnet.py)
- [WordNet 3.0 archive, pinned NLTK data commit](https://raw.githubusercontent.com/nltk/nltk_data/96f9b3252457a2b97e52aec64c3dfceeb5c312d5/packages/corpora/wordnet.zip)

`data/manifest.json` records archive, input and generated-file SHA-256 values.
NLTK code is copyright 2001–2025 NLTK Project, under the Apache 2.0 license in
`NLTK-LICENSE.txt`. The adapted source is identified in the library header.
Credits include Steven Bethard, Steven Bird, Edward Loper, Nitin Madnani,
Nasruddin A’aidil Shari, Sim Wei Ying Geraldine, Soe Lynn, Francis Bond and
Eric Kafe.

WordNet data is copyright 2006 Princeton University. Its full license is in
`WORDNET-LICENSE.txt`, whose archive origin and SHA-256 are recorded in the
provenance manifest. Raw record files are distributed alongside that license.
