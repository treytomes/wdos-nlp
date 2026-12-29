# Phase 3: word-bag integration

`word-bag-pipeline.lisp` preserves token provenance and builds three
**independent multi-hot models**. The main `../word-bag.lisp` demo now uses
automatic pretrained English POS tags by default. Set `*word-bag-pos-source*`
to `'manual` in the demo to use its retained hand-authored annotations.
See [pos/README.md](pos/README.md) for Phase 4.

## Run

From the project root:

```lisp
(run-file "nlp/word-bag.lisp")
```

The report prints the original sentences, the preprocessing policy, and
separate vocabulary/vector tables for `tokens`, `stems`, and `lemmas`.
Each table is split into 80-column blocks. Shared-feature reports include
the original word forms from both sentences.

A smaller example demonstrates why the models can differ:

```lisp
(run-file "nlp/lemma/examples/word-bag-demo.lisp")
```

For **“They build houses.”** and **“He built a house.”**, with punctuation kept:

| Model | Shared features | Original forms |
|---|---|---|
| tokens | `.` | punctuation only |
| stems | `.`, `hous` | `houses` / `house` |
| lemmas | `.`, `build`, `house` | `build` / `built`; `houses` / `house` |

The original Monticello corpus need not gain additional shared features:
lemmatization changes words such as `began → begin` and `moved → move`, but
that creates overlap only if another sentence has the same resulting lemma.
No synonym or semantic matching is implied.

## Explicit POS and retained evidence

```lisp
(require "nlp/lemma/word-bag-pipeline.lisp")
(define annotations
  (bag-annotate "They build houses." '(#f v n #f)))
```

Supply **one tag per Treebank token**, including punctuation and contraction
fragments. Supported tags are WordNet's `n`, `v`, `a`, `r`, `s` (symbols or
strings); `#f` means unsupported/untagged. A missing, extra or invalid tag
raises an error. `#f` bypasses WordNet morphology and retains the normalized
token; it does not guess a noun tag.

`bag-annotate-tokens` accepts an existing token list instead of tokenizing a
sentence again. Both procedures return a list of read-only `bag-token` records:

`bag-auto-annotate` and `bag-auto-annotate-tokens` take the same policy flags
but no supplied tags. They tag original tokens before preprocessing and map
Penn labels to WordNet POS, bypassing proper nouns and unsupported labels.

| Accessor | Value |
|---|---|
| `bag-token-index` | Zero-based position in the original sentence's token list |
| `bag-token-original` | Exact Treebank token spelling |
| `bag-token-pos` | Supplied or mapped WordNet POS tag, or `#f` |
| `bag-token-tag` | Predicted Penn label, or `#f` for manual annotations |
| `bag-token-normalized` | Token after the chosen case policy |
| `bag-token-lemma` | WordNet result, or normalized untagged token |
| `bag-token-stem` | Snowball English result |
| `bag-token-included?` | Whether the token participates in a model |
| `bag-token-exclusion` | `punctuation`, `stop-word`, or `#f` |

Excluded tokens remain in these annotation lists. Repetition, source
positions and original surface forms are not lost when vocabulary features
collapse.

## Independent preprocessing policies

Both annotation functions accept either no optional arguments or these
**three booleans**, in this order:

```lisp
(bag-annotate sentence tags lowercase? keep-punctuation? remove-stop-words?)
```

Defaults are **`#t #t #f`**:

- **Lowercase on:** all three models share a case-normalized baseline.
  Original spellings remain available for reporting.
- **Punctuation retained:** periods, quote markers and other Treebank
  punctuation participate in vectors. Disabling this excludes tokens that
  contain no letters or digits; numbers such as `3.88` remain.
- **Stop-word removal off:** enabling it excludes case-insensitive matches
  from the NLTK English list, the Treebank fragments of those entries, and
  explicit fragments `ca`, `wo`, `sha`, `n't`, `'s`, `'m`, `'d`, `'ll`, `'re`,
  and `'ve`. These additions are a documented tokenizer-alignment policy,
  not changes to `nlp/english-stop-words.lisp`.

Fragments are never silently rejoined or expanded: `can't` remains `ca`
and `n't`, with a separate record for each. **Stop-word removal can remove
negation**, so it is opt-in. Punctuation and stop-word filtering are
independent and happen before vocabulary construction, using original tokens
rather than stems or lemmas.

Snowball always lowercases internally. If you disable common lowercasing,
the stem model will still lowercase; comparisons then include that difference,
not only morphological changes. Keep the default for a controlled comparison.

## Models and matching

```lisp
(define rows
  (list (bag-annotate "They build houses." '(#f v n #f))
        (bag-annotate "He built a house." '(#f v #f n #f))))
(define model (bag-build rows 'lemmas))
(display (map bag-match-feature (bag-shared model 0 1)))
(newline)
```

This prints `(. build house)`. `bag-build` accepts only the modes `tokens`,
`stems` and `lemmas`. Every model owns:

- `bag-model-mode`
- `bag-model-vocab` — a sorted, deduplicated vocabulary
- `bag-model-vectors` — one presence vector per sentence
- `bag-model-sentences` — the corresponding annotations

`bag-shared` checks sentence indices and returns sorted `bag-match` records.
`bag-match-feature`, `bag-match-left-forms`, and `bag-match-right-forms` expose
the matching key and distinct original forms from both sentences, preserving
their first-occurrence order.

Repeated forms or several inflections of one lemma still contribute **1** to a
presence vector. `bag-dot-product` counts shared features for vectors from the
**same model**. Equal vector lengths do not imply equal vocabulary columns:
never compare a token vector with a stem or lemma vector.

The main demo's legacy `*vocab*` and `*sentence-vectors*` variables now select
the **lemma model**. `*token-model*`, `*stem-model*`, `*lemma-model*`, and
`*annotated-sentences*` retain all views explicitly. `shared-words` remains a
legacy helper for that selected vocabulary; use `bag-shared` for other models.
`*sentence-penn-tags*` retains automatic labels and `*sentence-pos-tags*`
contains mapped WordNet tags. The earlier explicit annotations are retained
as `*manual-sentence-pos-tags*`.

## Tests

```lisp
(run-file "nlp/lemma/tests/word-bag-tests.lisp")
```

Or from the development checkout:

```sh
node dev/nlp/lemma/run-tests.mjs --word-bag
node dev/nlp/lemma/run-tests.mjs --word-bag-demo
node dev/nlp/lemma/run-tests.mjs --app
```

The runner tests both evaluators, checks repeated `require`, verifies the
three-model demo, and checks the main app's tables fit 80 columns.
Unit tests cover annotations, tag alignment, policies and contraction
fragments, provenance, binary presence, shared-feature counts, model separation,
empty/filtered sentences, input preservation, and invalid arguments.
