# NLP libraries and tooling

For project-aware editing, named runs and explicit VS Code validation tasks,
see [the wdos extension workflow](../EXTENSION.md).

The project's NLP-related folders are grouped here:

| Folder | Purpose |
| --- | --- |
| `delivery/` | Prepared datasets, pinned upstream importing and scoped SHA-256 |
| `lemma/` | WordNet lemmatization, English POS tagging, word-bag pipeline and data |
| `snowball/` | Standalone English Snowball stemmer, examples and fixtures |
| `tools/` | Lisp fresh-data bootstrap, policy tests and stage profiling |
| `vader/` | VADER sentiment analysis and bundled lexicons |
| `eliza/` | Standalone ELIZA-inspired keyword/decomposition chatbot; no models or downloads |
| `expert/` | Optional offline singleton-KB backward/explicit-forward inference, `.kb` domains, proofs and bounded text reports/application |
| `tts/` | Rule-based speech, English pronunciation/normalization, CMUdict core/optional shards, finite phone/sequence rendering and explicit text auditions |

TTS documentation is maintained in [root-level docs/tts](../docs/tts/README.md);
source and licensing data remain in `nlp/tts`; tests and fixtures live in `tests/tts`.

The NLP-specific scripts also live here: `chatbot.lisp`, `cosine-similarity.lisp`,
`english-stop-words.lisp`, `regex-demo.lisp`, `treebank-tokenizer.lisp`,
`typo-correction.lisp` and `word-bag.lisp`.

Run these commands from the **lisp-wdos repository root**:

For a fresh compiled desktop session, prepare data before loading model libraries:

```lisp
(run-file "nlp/tools/bootstrap.lisp")
```

Setup audits/reuses existing valid installations and downloads missing data.
It is Lisp-only; see [tools/README.md](tools/README.md). Explicit refresh is
`(nlp-bootstrap #t)` after loading the tool. No model tables are hot-replaced.

```lisp
(require "nlp/lemma/wordnet-lemma.lisp")
(lemmatize "dogs")
(require "nlp/vader/vader.lisp")
(vader-polarity-scores "This is good!")
(load "nlp/word-bag.lisp")
```

The independent conversational toy needs no dataset bootstrap:

```lisp
(run-file "nlp/eliza")              ; interactive; bye or EOF returns
(run-file "nlp/eliza/example.lisp") ; finite scripted conversation
```

See [eliza/README.md](eliza/README.md) for the session API, rules and limitations.

```sh
node dev/nlp/run-bootstrap-tests.mjs
node dev/nlp/lemma/run-tests.mjs
node dev/nlp/lemma/run-tests.mjs --pos
node dev/nlp/lemma/run-tests.mjs --word-bag
node dev/nlp/lemma/run-tests.mjs --auto
node dev/nlp/lemma/run-tests.mjs --app
node ../wdos/bin/wdos.mjs nlp/vader/tests.lisp
node dev/nlp/run-delivery-tests.mjs
node dev/nlp/run-upstream-tests.mjs
node dev/nlp/run-sha256-tests.mjs
node dev/nlp/run-script-tests.mjs
node tests/eliza/run-eliza-tests.mjs
node dev/nlp/run-expert-tests.mjs
node tests/tts/run.mjs
```

Sibling-library relative imports remain local to `nlp/`. The general-purpose
`data-table.lisp` and versioned `word-bag-v*` scripts stay at the repository root.
Mount the whole repository when using `nlp/word-bag.lisp`: it reads the shared
table helper through `../data-table.lisp`. The word-bag test runner seeds that
full layout, rather than pretending its parent dependency is inside `nlp/`.
These optional maintainer adapters in `dev/nlp/` are not bootstrap dependencies.
They seed the real `/home/nlp/...` layout and locate the adjacent
wdos checkout from the repository root; `WDOS_ROOT` can override that checkout.
ZIP remains the authoritative wdos standard library, loaded with `(require 'zip)`.

Dataset contents, pins, notices and fixtures were preserved during relocation.
Installed datasets still use `/home/.wdos-datasets`; no activation or stored-data
move is performed by this source reorganization. Existing saved images or
precompiled programs are not rewritten; reload/rebuild them separately if they
retain old source paths.

## Relocation validation

WordNet, POS, word-bag, automatic lemmatization, the main word-bag application,
VADER, Snowball, delivery and upstream fixtures pass in both evaluators.
The historical Python importer/oracle unit suites passed before retirement
(22 WordNet and 16 POS checks); those obsolete implementations are now removed.
All 42 checked data/fixture/manifest/license files remain byte-identical.

Both full pinned imports pass using `/home/nlp/...`: WordNet's eight generated
files match the independent outputs byte-for-byte; POS classes/dictionary match
exactly and weights match numerically. Whole-test times were 81012 ms for WordNet
and 146364 ms for POS. These concurrent relocation checks are correctness proof,
not controlled performance measurements.

`node dev/nlp/run-script-tests.mjs` checks the relocated stand-alone scripts
with finite file-backed input in both evaluators; it does not change their
interactive behavior. The word-bag runner's `--app` option checks the moved
application and its shared helper separately.
