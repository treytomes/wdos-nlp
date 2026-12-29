# Automatic English POS tagging

A **wdos Lisp inference port of NLTK 3.9.2's `PerceptronTagger`**, using
its pretrained English averaged-perceptron model. It is independent of
WordNet and Snowball. There is no Python, pickle, JSON, NumPy, network,
training or GPU dependency at runtime.

## Run

From the project root:

```lisp
(run-file "nlp/lemma/pos/examples/pos-demo.lisp")
(run-file "nlp/lemma/examples/auto-lemma-demo.lisp")
```

The first demo shows Penn tags and WordNet mapping. The second performs
automatic tagging and lemmatization, then compares sentence vectors.
`(run-file "nlp/word-bag.lisp")` now uses automatic tags by default.

```lisp
(require "nlp/lemma/pos/english-pos.lisp")
(display (english-pos-tag '("I" "saw" "a" "dog" ".")))
(newline)
(display (english-pos-tags '("The" "saw" "is" "sharp" ".")))
(newline)
```

The first `saw` is `VBD`; the second is `NN`. **POS is not sense selection:**
WordNet still chooses `"saw"` from its equal-length `("saw" "see")` candidates.

Start a fresh VM if an earlier pipeline version is already required:
`require` caches libraries, and the tagger caches its model.

## API

| Procedure | Result |
|---|---|
| `(english-pos-tag tokens [use-tagdict?])` | `(original-token Penn-tag)` pairs |
| `(english-pos-tags tokens [use-tagdict?])` | Penn tag strings only |
| `(penn-to-wordnet tag)` | WordNet POS symbol or `#f` |
| `(pos-normalize word)` | Internal feature normalization |
| `(pos-features tokens index prev prev2)` | Fourteen ordered feature strings |
| `(pos-predict features)` | Pretrained prediction from unit-valued features |

Input must be a list of token strings. No tokenization or mutation occurs.
Returned tag strings are copied so callers cannot alter cached model labels.
Empty lists and empty token strings are supported. The optional dictionary
flag is boolean and defaults to `#t`; `#f` runs full inference for every token.
Automatic word-bag annotation uses the default.

Tag one already-segmented sentence per call. Previous-tag state resets each
time; sentence segmentation remains the caller's responsibility.

## Algorithm

1. Check the original token in a case-sensitive high-confidence tag dictionary.
2. Normalize surrounding words: internal hyphens become `!HYPHEN`, four-digit
   words `!YEAR`, digit-leading words `!DIGITS`, and other words lowercase.
3. Extract NLTK's fourteen features: original suffix/prefix, normalized word,
   neighboring normalized words/suffixes, the previous two predicted tags, and
   combinations of previous tags with each other and the current word.
4. Sum sparse feature weights into each label's score.
5. Choose the highest score; **exact ties choose the lexically largest label**.
6. Feed the predicted tag into the next token's context.

This is greedy averaged-perceptron inference, not a neural network or global
sequence decoder. Mistakes can propagate. Dictionary entries can override
context; no hand-written repair layer hides model errors.

Float weights and feature accumulation order are preserved instead of rounded
to integers. English/ASCII normalization matches NLTK. Non-ASCII digits/casing
use wdos Unicode primitives and may differ from a Python release; universal
Unicode parity is not claimed. Confidence and training APIs are not implemented.

## WordNet mapping policy

| Penn tags | WordNet |
|---|---|
| `NN`, `NNS` | `n` |
| `VB`, `VBD`, `VBG`, `VBN`, `VBP`, `VBZ` | `v` |
| `JJ`, `JJR`, `JJS` | `a` |
| `RB`, `RBR`, `RBS` | `r` |
| All other tags, including proper nouns and punctuation | `#f` |

`NNP` and `NNPS` deliberately bypass WordNet morphology, not the separate case
policy. Pronouns, modals and numbers also bypass morphology. Thus `us/PRP`
remains `us`, avoiding an inappropriate noun interpretation `us/n → u`.

`bag-auto-annotate` and `bag-auto-annotate-tokens` tag **original Treebank tokens
before lowercasing/filtering**. `bag-token-tag` preserves the Penn label and
`bag-token-pos` the mapped WordNet POS. Original spelling, index, lemma, stem
and exclusion metadata remain available. Manual annotation APIs remain;
their `bag-token-tag` is `#f`.

## Model data and performance

The model has **45 classes, 1,549 dictionary entries, 75,447 feature rows and
271,206 weights**. Plain text data occupies about **3.9 MiB**.

Sorted keys support binary search. Each feature has an alternating
class-index/float sparse vector; a `-` payload denotes no weights. The
streamed loader validates record counts, class IDs, sorted keys and weights.

Data loads **lazily once** on first nonempty tagging/prediction. Normalization,
feature inspection and empty tagging do not load it. File paths are captured
from the installed library rather than a later caller's working directory.
No file handles are retained after loading.

The loader prefers a validated installed `english-pos` release in the dataset
store and otherwise uses bundled files. Updates do not mutate an already-loaded
model; see [../../delivery/README.md](../../delivery/README.md).

Warm inference of **1,000 tokens with dictionary lookup disabled** took roughly
**0.5 seconds** in both evaluators. A cold isolated demo, including boot and
loading, took about **1.7 seconds** in the reference evaluator and **7.2 seconds**
in the compiled evaluator, at roughly **360 MiB whole-process RSS**.
These are machine-specific process measurements, not isolated model memory.

```lisp
(run-file "nlp/lemma/pos/examples/pos-benchmark.lisp")
```

The benchmark warms the model before timing and checks prediction stability
across sentence resets. Timing has the VM clock's sampling resolution.

## Tests and accuracy

```lisp
(run-file "nlp/lemma/pos/tests/pos-tests.lisp")
(run-file "nlp/lemma/tests/auto-lemma-tests.lisp")
```

Optional host validation commands (not used by Lisp setup):

```sh
node dev/nlp/lemma/run-tests.mjs --pos
node dev/nlp/lemma/run-tests.mjs --auto
node dev/nlp/lemma/run-tests.mjs --auto-demo
node dev/nlp/lemma/run-tests.mjs --pos-benchmark
node dev/nlp/lemma/run-tests.mjs --app
```

Parity tests compare **89 sentences**, with dictionary lookup on and off, to
the actual NLTK 3.9.2 classes. Other checks cover tokenizer alignment, opaque
token lists, exact features and normalization, scores/ties, sparse/empty rows,
loader errors, mapping, input preservation and automatic lemma/bag integration.
Expected labels do not come from the Lisp implementation.

**Parity is not accuracy.** `tests/gold.json` contains separate hand-authored
labels for 33 sentences / 164 tokens. The model scores **159/164 (97.0%)**, with
five uncorrected errors. This is a small curated regression set, not an
unbiased held-out benchmark or a production accuracy claim.

## Provenance and licensing

- [Pinned NLTK inference source](https://github.com/nltk/nltk/blob/3.9.2/nltk/tag/perceptron.py)
- [Pinned JSON model](https://raw.githubusercontent.com/nltk/nltk_data/304a3c5432dd2fe08ae8b436dc6eec54c3593445/packages/taggers/averaged_perceptron_tagger_eng.zip)
- [Pinned legacy model](https://raw.githubusercontent.com/nltk/nltk_data/304a3c5432dd2fe08ae8b436dc6eec54c3593445/packages/taggers/averaged_perceptron_tagger.zip)
- [Legacy MIT license metadata](https://raw.githubusercontent.com/nltk/nltk_data/304a3c5432dd2fe08ae8b436dc6eec54c3593445/packages/taggers/averaged_perceptron_tagger.xml)
- [Original TextBlob-APTagger](https://github.com/sloria/textblob-aptagger)

Matthew Honnibal created the implementation; Long Duong ported it to NLTK.
`MODEL-LICENSE.txt` contains the MIT attribution and license. The JSON
package's XML omits a license field. The retired maintainer importer verified its
weights, dictionary and classes were **identical** to the legacy package explicitly
labelled MIT. Both archive hashes and generated hashes remain recorded in
`data/manifest.json`.

The upstream archives do **not** record the exact training revision or split.
This gap is documented, not replaced by a guessed corpus version. We deploy
pretrained parameters, not reproduce training. No third-party training-corpus
text is redistributed; retraining would require separately identifying
appropriately licensed data.

```lisp
(run-file "nlp/tools/bootstrap.lisp")
```

Fresh setup uses only the pinned modern JSON archive and checked bundled MIT
notice. The obsolete Python importer and restricted legacy-pickle reader are
removed; no pickle is read by the Lisp pipeline. Existing independent fixtures
and provenance are retained. A future pin change requires new external,
independent reference generation rather than using the model under test as an oracle.
