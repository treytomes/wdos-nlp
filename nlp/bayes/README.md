# Bayes movie and product sentiment

This module **downloads/previews data, builds cached word bags, and trains a
Multinomial Naive Bayes sentiment classifier**. Its movie dataset corresponds to:

```python
from nlpia.data.loaders import get_data
movies = get_data('hutto_movies')
```

`nlpia` maps that alias to `movieReviewSnippets_GroundTruth.csv.gz`. We use the
same pinned repository's plain UTF-8 TSV version, avoiding a gzip dependency.
The IDs and texts match the compressed CSV exactly; some CSV ratings have
floating-point serialization roundoff (observed maximum difference below
`9×10⁻¹⁶`). We preserve the original TSV ratings rather than rescale them.
It contains **10,605 snippets**, with a header and these fields:

| Field | Meaning |
|---|---|
| `id` | Consecutive snippet ID, starting at 1 |
| `sentiment` | Mean human sentiment rating, on a **−4 to +4** scale |
| `text` | Movie-review snippet |

These are not star ratings, VADER compound scores, or binary class labels.
The source describes snippets derived from Pang & Lee's 2,000 movie reviews,
with sentiment ratings added by Hutto and Gilbert. The separate classifier
stage uses binary labels; the loader preserves the continuous source ratings.

## Download and view in Tauri

With this repository mounted as `/home`:

```scheme
(require "nlp/bayes/hutto-movies.lisp") ; quiet; no download
(hutto-movies-download hutto-movies-default-path)
(hutto-movies-view hutto-movies-default-path 5)
```

Or explicitly run the directory:

```scheme
(run-file "nlp/bayes")
```

That uses **`~/nlp/bayes/data/hutto-movies.tsv`** (virtual
`/home/nlp/bayes/data/hutto-movies.tsv`), independently of the current directory,
and prints five records plus the full-dataset sentiment summary. It then builds
word bags for **all 10,605 snippets**, retaining them as `*bayes-word-bags*`, and
shows a bounded bag summary. It then fits a classifier and displays predictions
with the original ratings and explicitly in-sample metrics. The `data/` directory is created for a new download
and ignored by Git.

If the file already exists, downloading is skipped and the script continues
using the cache. Existing files still undergo hash, byte-count and row validation
before display; cache reuse needs no network capability. An existing directory
at the file path is an error.

A partial or corrupt cached file is reported without overwriting or redownloading
it. Move such a file aside or remove it explicitly before retrying. Downloads at
the previous location are not moved or deleted automatically. There is no
overwrite, automatic cleanup, or concurrent-writer guarantee.

Downloads use `net-download` (the implementation of `wget`) and require Tauri's
`/dev/net`. New downloads do not work in the browser/PWA or the current headless
CLI; already cached data can be used offline.
Loading library/entry files is quiet; only explicit execution/calls do work.

### Table presentation

The viewer uses the repository's shared `data-table.lisp`, not a copied printer.
It displays a CP437-bordered **ID / Sentiment / Text** table, 79 cells wide.
Snippets wrap into 58-character text cells, preferably at word boundaries;
continuation rows leave ID and rating blank. Long words hard-wrap.

Ratings are rounded to two decimal places and right-aligned **only in the table**,
so decimal points line up for positive and negative numbers. Returned
records retain full precision and original text. Controls and outside whitespace
are cleaned only for display. The table needs roughly an 80-column console;
narrower consoles may wrap it. Ordinary terminal programs may display the CP437
glyph-index characters differently from wdos.

After the preview, a second table has one `sentiment` data column with rows for
`count`, `mean`, `min`, and `max`. These statistics cover **all 10,605 records**,
even with a zero-row preview. They are accumulated during the same validation
scan, using unrounded ratings; only mean/min/max display is rounded to two
decimal places. Count displays as an integer.

## View an already downloaded file offline

Place the pinned TSV in `nlp/bayes/data/hutto-movies.tsv`, then run:

```sh
wdos bayes.lisp --view nlp/bayes/data/hutto-movies.tsv 5
# Or:
node ../wdos/bin/wdos.mjs bayes.lisp --view nlp/bayes/data/hutto-movies.tsv 5
```

The root-level `bayes.lisp` entry mounts the repository at virtual `/home`, keeping
`data-table.lisp` and `nlp/bayes/` in the same allowed tree. Use this entry rather
than running `nlp/bayes/init.lisp` directly through the CLI: that would mount only
the smaller folder and hide the shared printer. No arbitrary host paths are
exposed. Preview limits are integers from 0 through 100, default 5.
With the default cache present, `wdos --timeout 300000 bayes.lisp` also works
without network access, including the cached word-bag step. For the first CLI
build, add `--writable-home` so the app can create its cache file. `--view` stays a quick
data-only preview; `--download PATH` downloads only when that file is missing and
then previews the data. Custom
destination parents must already exist.
All 10,605 rows are validated, but only the requested head is retained.
Binary SHA-256 and the exact byte count are checked before parsing or printing.
Hash sessions close on errors and success. No downloaded content is executed.

`(hutto-movies-head path [limit])` returns records with `hutto-movie?`,
`hutto-movie-id`, `hutto-movie-sentiment`, and `hutto-movie-text` accessors.
The original text and continuous ratings are preserved.

## Casual-tokenized word bags

`word-bags.lisp` uses `casual-tokenize`, not the Treebank tokenizer or the
POS/stemming/lemmatization pipeline in `word-bag.lisp`. Its default options are
NLTK's **`#t #f #f #t`**: preserve case, no optional length reduction, no handle
stripping, match phone numbers. Punctuation and stop words remain features.

Each `<bayes-word-bag>` retains the **original `<hutto-movie>` record** plus its
own sparse token-frequency hash table. This keeps ID, original text and
full-precision sentiment together; no parallel arrays or invented row IDs are
needed. Frequencies count repetitions, unlike the binary presence vectors in
the older word-bag examples. No dense vocabulary matrix is allocated.

After a normal directory run, inspect the completed list:

```scheme
(define first-bag (car *bayes-word-bags*))
(display (bayes-word-bag-id first-bag)) (newline)        ; 1
(display (bayes-word-bag-sentiment first-bag)) (newline) ; 2.26666666667
(display (bayes-word-bag-text first-bag)) (newline)      ; full original snippet
(display (bayes-word-bag-count first-bag "to")) (newline) ; 2
(write (bayes-word-bag-terms first-bag)) (newline)       ; sorted token keys
```

Reusable APIs:

- `(hutto-movies-read path)` verifies and returns every original movie record.
- `(bayes-build-word-bags movies [up to four casual-tokenizer booleans])` returns a
  list in the same order as the input. It produces no output. Options can be
  supplied positionally just as for `casual-tokenize`; e.g. one `#f` explicitly
  selects lowercased features while preserving original source text.
- `bayes-word-bag?`, `bayes-word-bag-movie`, `bayes-word-bag-id`,
  `bayes-word-bag-text`, and `bayes-word-bag-sentiment` expose the association.
- `bayes-word-bag-counts` returns the bag's own mutable hash table;
  `(bayes-word-bag-count bag token)` returns zero for a missing token.
- `(bayes-word-bag-total bag)` counts occurrences; `(bayes-word-bag-terms bag)`
  returns distinct keys in sorted order.
- `(bayes-word-bags-view bags [limit])` prints IDs, displayed sentiments, total
  tokens and distinct-term counts for up to 100 bags.
- `(bayes-word-bags-step path [limit])` builds the complete corpus, publishes
  `*bayes-word-bags*` only after successful completion, and prints progress and
  a bounded summary. It loads a valid disk cache instead of rebuilding. Failure
  leaves the previous completed list untouched.

To build just this stage from an existing cache:

```sh
wdos --writable-home --timeout 300000 bayes.lisp --bags nlp/bayes/data/hutto-movies.tsv 5
```

The preview limit controls **display only**, not corpus size. A full build is
CPU-intensive: one compiled run took about **145 seconds**. CLI users should
raise the ordinary 30-second deadline and allow cache writes for the first build
as above; no VM heap or replay limits are changed. Subsequent runs load the disk
cache. These are measurements, not an interactive latency guarantee.

The pinned corpus produced **226,418 token occurrences** and **206,378 summed
per-document unique terms**, matching an independent NLTK run. The latter is
not a global vocabulary size. Twenty detailed bags were additionally compared
against NLTK with their IDs, original text and sentiments retained.

The word-bag stage does not change ratings, filter stop words or stem tokens.
The separate classifier stage converts ratings to binary labels and fits its
own vocabulary from the supplied training bags.

## MultinomialNB sentiment inference

The new numerical core follows scikit-learn 1.7.2's `MultinomialNB`. Movie labels
are **`sentiment > 0`**; zero belongs to the nonpositive class. Original text,
IDs and float ratings remain attached to predictions.

The output compares the original rating with `P(positive)` and two scores:
`8p−4`, as in the Python example, and a posterior-weighted **training-class mean**
rating. The latter avoids treating all confident classifications as ±4 and
performed better on the held-out snippet comparison. Neither is a calibrated
intensity/regression guarantee.

A short legend immediately before the prediction table explains every column.
The additional **VADER** column runs the independent rule-based VADER library on
each displayed row's original text. It shows **4 × VADER compound** so its
−1..+1 output is displayed on a comparable −4..+4 scale. This is a visual
comparison, not calibration to human ratings. VADER is calculated only for
displayed records; it does not train/change NB, alter its metrics, or invalidate
the word-bag cache.

```sh
# Fit/predict on the whole cached corpus; explicitly optimistic in-sample report:
wdos --timeout 120000 bayes.lisp --model nlp/bayes/data/hutto-movies.tsv 5

# Separate held-out snippet evaluation (8,485 train / 2,120 test):
wdos --timeout 120000 bayes.lisp --evaluate nlp/bayes/data/hutto-movies.tsv 5

# Train on cached bags and infer on new text:
wdos --timeout 120000 bayes.lisp --infer "This movie is wonderful and funny."
```

If the bag cache is missing, allow writes and a longer first-build timeout as
described above. Classifier training does not invalidate or rebuild valid bags.
The learned model is held in memory, not written to a new model cache.

At the console, after a normal run:

```scheme
(define prediction (bayes-predict-sentiment *bayes-model*
                     "This movie is awful and boring."))
(display (bayes-prediction-positive-probability prediction)) (newline)
(display (bayes-prediction-mean-score prediction)) (newline)
```

`*bayes-model*` is a sentiment-model wrapper; `bayes-sentiment-classifier` returns
its generic MultinomialNB model. `*bayes-predictions*` holds linked prediction
records. `--evaluate` also publishes `*bayes-evaluation*` and its training-only
model. New-text predictions have no invented ID or ground-truth rating.

See [multinomial-nb.md](multinomial-nb.md) for the generic fit/predict APIs,
mathematics, supported options, partial-fit limits, metric definitions, evaluation
caveats and independently checked results.

## Products: prepare once, evaluate the movie-trained model

`hutto_products` corresponds to nlpia's `amazonReviewSnippets_GroundTruth.csv.gz`.
The loader uses the pinned repository's plain TSV: **3,708 snippets from 309
reviews of five products**, with original text and mean human ratings (−4..+4).
IDs are original **review_snippet strings**, such as `1_1` and `309_8`, not
invented numeric row IDs. See `products-sources.json` for the pins and attribution.

With this repository mounted at `/home` in Tauri:

```scheme
(require "nlp/bayes/products.lisp")
(bayes-products-step 5) ; download/verify, tokenize once and save a separate cache
(bayes-products-evaluate *bayes-model* 5) ; use your existing trained NB model
```

The second call requires a trained `*bayes-model*`; run the movie app first if
needed. It does **not** retrain or alter that model. Products never contribute
to its vocabulary, priors, coefficients or class-mean ratings.

Native terminal commands, from the repository root:

```sh
# Prepare only; missing data needs a Tauri download first:
wdos --writable-home --timeout 300000 bayes.lisp --products-prepare 5

# Train on all verified movie bags, then evaluate all products:
wdos --timeout 120000 bayes.lisp --products 5
```

The CLI has no network backend. Both commands reuse existing files offline.
If bags are missing, allow writes and a longer deadline for their first build.
Here “prepared” means a reusable **frequency-bag data cache**, not executable
Wasm or a fitted product model:

- `nlp/bayes/data/hutto-products.tsv`: 373,176 bytes; verified SHA-256 and all rows.
- `nlp/bayes/data/product-word-bags.bags`: 965,828 bytes in the measured build;
  source-bound, checksum-protected, and ignored by Git.
- Movie data and `word-bags.bags` are untouched. Existing movie cache format
  remains readable; the cache accepts bounded textual IDs as well as integers.

The first compiled product preparation took about **46 seconds**. Subsequent
runs load the cache without tokenizing. Invalid or incomplete files are reported,
never silently overwritten or rebuilt. Preview limits (0..100) affect only
display, not preparation or evaluation size.

Results for default NB trained on **all 10,605 movies** and evaluated on products,
without product fitting:

| Metric | Result |
|---|---:|
| Accuracy | 0.557983 |
| Majority-class baseline | 0.573894 |
| Brier score | 0.332827 |
| `8p−4` RMSE | 3.164141 |
| Class-mean RMSE | 1.969738 |
| Unseen token occurrences | 7,236 / 68,801 (10.52%) |

Products contain 2,128 positive and 1,580 nonpositive snippets (`rating > 0`).
The transferred classifier is **worse than always predicting positive** here:
the movie-domain result does not generalize well to these products. The product
labels are untouched; the model is not calibrated to their rating intensities.
All 3,708 IDs, ratings, class predictions, probabilities and both estimates,
plus aggregate metrics, were independently compared with scikit-learn 1.7.2
on the same sparse cached inputs (numeric tolerance `1e-10`).
VADER remains a display-only comparison, not part of the reported NB metrics.

Loader APIs: `hutto-products-download`, `hutto-products-read`,
`hutto-products-head path [limit]`, and `hutto-products-view path [limit]`.
Products use the existing Hutto snippet record as a compatibility adapter;
`hutto-product?`, `hutto-product-id/text/sentiment`, and
`hutto-product-review-id/snippet-id` expose their data without redefining
movie/bag/model types. `*bayes-products-word-bags*` and
`*bayes-products-evaluation*` publish completed product work separately.
The evaluation record exposes its model, predictions, metrics, class counts
and unknown/total token counts through `bayes-products-evaluation-*` accessors.

## Unigram versus bigram comparison demo

With both pinned TSVs already downloaded and this repository mounted at `/home`:

```scheme
(run-file "nlp/bayes/demo-ngrams.lisp")
```

Native terminal, from the repository root:

```sh
wdos --writable-home --timeout 600000 demo-bayes-ngrams.lisp
```

The first run builds separate `movie-ngram-bags-N.bags` and
`product-ngram-bags-N.bags` in `nlp/bayes/data/`; allow several minutes and cache
writes. Subsequent runs load them. The demo does not download data, overwrite
existing caches, or replace your app/model globals.

Both default NB models train on the **same 10,605 movie snippets**, with product
labels excluded from fitting. “Uni” uses the existing single-token features;
“Bi” uses **unigrams plus adjacent token bigrams**, not bigrams alone.
For example, `not good` becomes an additional feature while `not` and `good`
remain features. Pair order matters; pairs never cross a snippet boundary.
Case, punctuation, stop words and tokenization defaults are unchanged.
Pairs can include punctuation; this is not a full linguistic negation parser.
Length-prefixed keys separate single tokens and pairs without ambiguous joins.
The full movie corpus has 115,028 distinct bigrams, exceeding the numerical
core's 65,536-feature bound. The demo therefore retains **all 20,756 unigrams
and the 23,848 bigrams present in at least two movie training snippets**:
44,604 features. This selection uses training data only, never product text or
ratings, and does not mutate cached counts. It is a practical feature-selection
choice, not a change to the NB core's limits.

The shared `data-table.lisp` table shows **ID / Actual / Uni p+ / Bi p+ /
Uni mean / Bi mean / VADER**. A legend explains the probabilities and posterior-weighted
training class-mean sentiment estimates (−4..+4, two-decimal aligned display).
A second table compares all three methods on **all products**, regardless of
preview size. VADER uses original-text **compound ×4**, not an NB probability.
Accuracy uses rating/score >0, with neutral counted as nonpositive for the same
binary task. `score-rmse` compares NB class means and scaled VADER against human
ratings. NB Brier and endpoint RMSE remain available; VADER shows `-` for those
because it supplies neither a probability nor an NB endpoint estimate.
VADER never trains or changes either NB model or their caches.
Finally, four unlabeled
“good / not good / bad / not bad” inputs illustrate negation side by side.
No ground truth or snippet ID is invented for these inputs.
Full VADER evaluation adds work even when the preview limit is zero.

To choose the preview size without reloading record types:

```scheme
(require "nlp/bayes/demo-ngrams.lisp")
(demo-bayes-ngrams 5) ; 0..100, display limit only
```

If an already-loaded session reports `file not found: nlp/bayes/ngrams.lisp`,
refresh the fixed source-path definitions without redefining model records:

```scheme
(load "/home/nlp/bayes/word-bags-cache.lisp")
(load "/home/nlp/bayes/demo-ngrams.lisp")
(demo-bayes-ngrams 10)
```

Source fingerprint paths are captured as absolute paths, so runtime-relative
loads and later directory changes do not resolve them against another file.
Healthy caches need no rebuild.

`bayes-build-ngram-bags` builds quiet linked unigram+bigram bags.
`bayes-ngram-comparison-view` compares aligned prediction lists.
`bayes-ngram-texts-view` accepts a unigram model, a unigram+bigram model and
up to 100 new strings; each model must have been trained with its matching
feature constructor.

Bigram caches are bound to the source dataset and `ngrams.lisp` fingerprint,
so feature-constructor changes refuse stale caches. Each numbered shard holds
up to 2,000 snippets, retaining the existing 4 MiB per-file limit and shared
record/checksum/completion validation. A failed shard can leave an incomplete
file, which must be explicitly moved aside before retrying; completed shards
are reused. No VM heap, host-file or replay budgets are changed.
Adding bigrams may help negation but
does not guarantee better cross-domain accuracy.

The prepared compiled demo produced:

| Product metric | Unigram | Unigram + bigram | VADER |
|---|---:|---:|---:|
| Accuracy | 0.557983 | 0.572276 | 0.697950 |
| Brier score | 0.332827 | 0.346693 | — |
| `8p−4` RMSE | 3.164141 | 3.359823 | — |
| Score RMSE (NB mean / VADER ×4) | 1.969738 | 2.004411 | 1.500411 |

Accuracy improves slightly but remains below the 0.573894 majority baseline;
probability and intensity errors worsen. Bigrams alone do not solve the product
domain shift. These displayed metrics and the four negation-example scores
match an independent NLTK 3.9.2 / scikit-learn 1.7.2 calculation using the same
training-only feature selection (NB columns). The VADER column was evaluated
on all 3,708 original product texts in the compiled Lisp demo.
The numbered caches have been prepared locally
and are ignored by Git.

### Improving the Bayesian model

The current experiment shows a small accuracy improvement, not a general
solution to the movie-to-product domain shift. Useful controlled next steps:

1. **Lowercase features** while retaining original text for display and VADER.
   The current tokenizer preserves case, splitting evidence between `Good` and
   `good`. Use new cache names/settings, never overwrite healthy existing bags.
2. **Explicit negation features**, such as `not_good`, or a bounded negation
   scope ending at punctuation. Ordinary bigrams miss `not very good` and can
   add large numbers of irrelevant pairs. Test contraction handling too.
3. **Tune smoothing and feature selection**: compare alpha values, minimum
   document frequencies and binary occurrence versus frequency counts.
   The current alpha=1 and bigram minimum=2 are defaults, not validated optima.
4. **Use labeled product-domain training data** if available. This changes the
   experiment from transfer without refitting to domain adaptation; reserve
   separate product reviews for testing and report that distinction explicitly.

Choose preprocessing and hyperparameters on a **review-disjoint movie
validation split**, grouping snippets from the same review, before the final
product comparison. Do not repeatedly select settings on the product test
labels and then call their accuracy an untouched test result. The present
movie snippet IDs do not encode review groups; obtaining verified group metadata
is necessary for a genuinely review-disjoint movie split.
Optimize classification accuracy and rating RMSE separately: the NB class-mean
estimate is not a calibrated regression model. VADER's rule-based comparison is
also not an untouched external benchmark: these Hutto corpora accompany its
original development/evaluation, so interpret a VADER advantage with that context.

### Controlled improvement experiments

The implemented experiment is separate from the original model/demo:

```scheme
(run-file "nlp/bayes/demo-improvements.lisp")
```

Native terminal, from the repository root:

```sh
wdos --writable-home --timeout 1200000 demo-bayes-improvements.lisp
```

The first run prepares separate numbered `movie-experiment-bags-N.bags` and
`product-experiment-bags-N.bags` under `nlp/bayes/data/`. These store a lowercase
feature superset once; subsequent changes to smoothing, frequency thresholds or
binary projection do not retokenize. Healthy original unigram/bigram caches are
reused, never overwritten. No downloads are attempted. Allow several minutes
for first preparation and the full experiment.

Implemented families:

- **Lower uni:** original frequency counts with case folding.
- **Lower uni+bi:** lowercase unigrams and adjacent bigrams.
- **Lower negation:** lowercase unigrams plus `n:` features for the next three
  alphabetic tokens following `not`, `no`, `never`, `neither`, `nor`, `cannot`,
  or an `n't` contraction. Comma/period/semicolon/colon/question/exclamation
  punctuation ends the scope. This covers `not very good`, but is deliberately
  not a full syntax parser; double negation and curly-apostrophe variants remain
  limitations.
- **Binary negation:** the preceding feature set with each present feature
  counted once per snippet, reducing the influence of repeated words.

The search uses alpha **0.1, 0.5, 1.0** and minimum extra-feature document
frequency **1 or 2**. All unigrams are retained. Full minDF=1 bigrams exceed the
existing core bound and are explicitly skipped, leaving **18 admissible
configurations**. No runtime/core limits are widened.

Settings are selected solely on **8,485 training / 2,120 validation movie
snippets**, by accuracy with Brier score breaking ties. Vocabulary, document
frequencies, class priors and rating means use training snippets only.
This is the existing stratified snippet split, **not review-disjoint**; movie
review-group metadata is unavailable. The winner's validation accuracy is
selection-biased and must not be presented as a new untouched test result.
The search retains only each candidate's config/metrics, not all fitted matrices
or validation predictions, keeping the existing worker memory budget unchanged.

Each family's selected settings are then frozen, refitted on all movies and
evaluated on **all 3,708 products**, alongside original NB and VADER. The demo
prints the complete validation search, per-family transfer metrics, and
original-versus-selected prediction scores.

The second experiment uses the **same movie-selected settings**, without
retuning on product labels: fit to **2,948 product training snippets**, then
score **760 held-out product snippets**. Reviews whose original review ID is
divisible by five are entirely held out (61 test / 248 training reviews).
It compares movie transfer, product-trained NB and VADER on the **same test
rows**. This is review-disjoint, not product-disjoint, and is explicitly a
different supervised/domain-adaptation task from zero-product-training transfer.
Original texts, ratings and IDs remain linked and untouched.

The completed result vector is available as `*bayes-improvement-results*`:
selection, original baseline, per-family transfer results, selected transfer,
product-trained result, held-review transfer, all-product VADER and held-review
VADER metrics. Existing `*bayes-model*` and prior app results are not replaced.
Reload only `demo-improvements.lisp` to refresh presentation; the library/model
record types remain cached.
`bayes-improved-train feature-bags config` returns a reusable sentiment model;
`bayes-improved-predict model config text` handles a new string with the same
feature configuration, preserving its original text and leaving ID/rating
unknown. Do not use ordinary unigram inference on these feature-prefixed models.
After a completed run, `(bayes-improvement-results-view 10)` redisplays the
stored comparison tables without rerunning the search, retraining models,
reloading bags or rescoring all product texts.

Measured results: the movie-selected winner is **binary lowercase unigrams
plus bounded negation**, alpha=1, with negation features present in at least two
training snippets. Stronger alpha=2 and 5 were additionally checked on movie
validation with the independent oracle and did not beat alpha=1 for accuracy.

| Movie-trained transfer, all 3,708 products | Accuracy | Rating RMSE |
|---|---:|---:|
| Original unigram | 55.80% | 1.969738 |
| Lowercase unigram | 57.04% | 1.912460 |
| Lowercase unigram + bigram | 57.23% | 1.985618 |
| Lowercase negation | 58.09% | 1.901251 |
| Binary lowercase negation | **58.31%** | **1.879571** |
| VADER | **69.80%** | **1.500411** |

Feature engineering adds **2.51 percentage points** over the original NB and
improves rating error, but does not close the transfer gap to VADER. The
movie-validation winner scored 81.27%; that is validation used for selection,
not an untouched movie test score.

| Same 760 held-out product snippets (61 whole reviews) | Accuracy | Rating RMSE |
|---|---:|---:|
| Selected NB, trained on movies | 56.58% | 1.862048 |
| Selected NB, trained on product training reviews | **75.53%** | **1.278345** |
| VADER | 70.53% | 1.433744 |

Product-domain training is the larger improvement: it beats VADER here by five
percentage points, using the same movie-selected settings and no held-out product
labels for tuning. This is one deterministic review split within five products,
not proof of unseen-product/general-domain performance. Report it separately
from the zero-product-training transfer task.
All 29 full-data regression checks match the independent NLTK/scikit-learn
NB metrics/configuration/source associations; VADER figures come from the
actual compiled Lisp evaluation. The run succeeds under the unchanged worker
and per-file limits.

### Disk cache and serialization

The app automatically uses **`~/nlp/bayes/data/word-bags.bags`**, ignored by Git.
It stores IDs, full-precision sentiments, original text and frequency counts,
plus format version, effective tokenizer options, source dataset digest and
implementation fingerprints. A completion footer includes a SHA-256 checksum
of the header and records. A cache hit does **not** call the tokenizer.

Cache data is a stream of ASCII-encoded vectors, not program definitions.
The reader uses `read` and validates the resulting data; it never calls `load`
or `eval` on a cache. Unicode text is escaped and restored without losing it.
Counts are flat token/count vectors on disk and owned hash tables after loading.
Limits are 4 MiB per cache, 16 KiB per record and 10,605 documents.
The validated full-corpus cache is about **3.44 MB**. In local compiled checks,
writing an already-built list took about **18 seconds**, standalone reload about
**12 seconds**, and a complete cached app run (including dataset preview and
verification) about **24 seconds**, versus roughly 145 seconds to build bags.
These are measurements, not performance guarantees.

On reuse, the app verifies the original TSV, the cache checksum/completion,
tokenizer options and source-code fingerprints. It compares every cached ID,
text and sentiment with the verified source records and relinks to those
records before publishing the list. Missing caches are built and saved once.
Invalid/stale/incomplete caches are reported, **not overwritten or silently
rebuilt**. Checksum protection detects corruption, not malicious forgery.

The new destination is opened before expensive generation, so read-only output
fails promptly. Failed writes/builds may leave incomplete files. There is no
atomic rename, concurrent-writer protection or power-loss/durability guarantee.
To retry an incomplete/stale automatic cache, remove it **explicitly**:

```scheme
(delete-file bayes-word-bags-cache-path)
```

This deletes only the selected bag cache, not the original TSV. Do not do it for
a healthy cache. Updating tokenizer or word-bag implementation files can
invalidate the conservative fingerprints; reload the app after code changes.

Standalone serialization is also available:

```scheme
(require "nlp/bayes/word-bags-cache.lisp")
(bayes-word-bags-save *bayes-word-bags* "/home/my-bags.bags")
(define restored (bayes-word-bags-load "/home/my-bags.bags"))
(display (bayes-word-bag-id (car restored))) (newline)
```

Both APIs accept optional casual-tokenizer booleans after the path, matching
generation settings. Standalone exports are not bound to a particular dataset;
the automatic app cache is source-bound. Export to a fresh filename rather than
the reserved automatic cache path. Existing files are never replaced.
Cross-file reconstruction preserves logical ID/text/sentiment associations, not
pointer identity. Each restored document has its own mutable count table.

### Progress meter

Building, saving and loading use an optional wget-style console status line:
percentage, bounded bar, completed/total documents, rate and ETA. Updates are
throttled to 100 ms and use live console geometry. Colors are unchanged, narrow
views are clipped, and completion/failure advances to a fresh line. Saving reaches
100% only after file closure; loading reaches it after checksum and dataset checks.

Headless CLI hosts without console drawing remain quiet apart from stage
announcements and final tables. Disable the meter explicitly with:

```scheme
(parameterize ((bayes-progress #f))
  (bayes-word-bags-step hutto-movies-default-path 5))
```

Progress/presentation errors disable only the view, never hide generation or
file errors. Meter logic is covered by simulated clocks/paint callbacks; physical
Tauri rendering remains separate.

## Tests

For an inference smoke test directly in the **wdos console**, with the repository
mounted at `/home` and both caches already created:

```scheme
(run-file "nlp/bayes/test-inference.lisp")
```

It trains a local model from verified cached bags, prints positive/negative/
unknown-word examples with NB and VADER comparisons, and runs 28 assertions.
It performs no downloads or bag
generation, writes no files, and leaves existing model globals alone.
Expect cache loading/training to take tens of seconds. From a native terminal:

```sh
wdos --timeout 120000 test-bayes-inference.lisp
```

If the app is already loaded in wdos, refresh only the presentation definitions
without redefining model/record types, then rerun the smoke test:

```scheme
(load "nlp/bayes/prediction-view.lisp")
(run-file "nlp/bayes/test-inference.lisp")
```

```sh
wdos test-bayes.lisp
# Or: node ../wdos/bin/wdos.mjs test-bayes.lisp
```

Tests use small synthetic TSVs and simulated downloads, so no dataset or network
is needed. **118 dataset checks** cover records, CRLF/no-final-newline parsing, malformed
rows, limits, quiet loading, pinned metadata, hashing, and download failure paths.
They also check shared table borders, width, wrapping, continuation cells,
control sanitization, display rounding, and unchanged source records.
Summary checks cover full-dataset aggregation, zero previews, single/empty
synthetic datasets, row labels, widths and numeric alignment.
Cache checks cover reuse without another fetch, verification of existing files,
default location, directory creation/reuse, and refusal of invalid cached data.
The root-level test entry likewise includes the shared printer inside CLI `/home`.
The real pinned corpus was also downloaded separately and previewed through the
compiled CLI, validating all 10,605 rows. Real Tauri network acceptance is separate.

The same test entry also runs **54 word-bag checks** for repeated counts, sparse
tables, source-record identity, ID order, unchanged text/ratings, normalization
options, empty corpora/documents, independent dictionaries, bounded display,
validation and previous-list preservation on failure.

It additionally runs **69 cache/progress checks**, including Unicode and empty
round trips, file/session cleanup, checksums, truncation, malformed/duplicate
counts, settings/fingerprint mismatches, data-only parsing, early write refusal,
automatic reuse without a builder call, dataset relinking and meter throttling.

It also runs **182 MultinomialNB checks** (16 original scikit-learn fixtures) and
**45 sentiment-model checks**, covering classification/probabilities, source links,
both estimates, held-out vocabulary/class-mean isolation, column descriptions,
VADER scaling and display-only reloads. All are Lisp tests
with no Python runtime dependency.

The same suite includes **57 offline product checks** for composite IDs,
bounded previews, full scan validation, download URL/reuse/refusal, separate
cache round trips, source relinking and no-refit cross-domain scoring.
It also includes **49 ngram checks** for frequency counts, pair order/boundaries,
collision-free keys, source preservation, learned negation contrasts, aligned
tables, empty/bounded previews, distinct cache profiles, shard order and reuse
without tokenizing, plus training-only pair selection without cache mutation,
VADER columns/scaling/RMSE and refusal of invented probability metrics.
`wdos test-bayes-ngram-paths.lisp` separately checks dynamic relative loading
and fingerprint stability after changing cwd.
The fast entry includes **34 improvement checks**, covering lowercasing,
negation/contraction/punctuation/scope behavior, binary projection, source
preservation, smoothing, training-only vocabulary/means, stable selection and
whole-review product splits. These pass in both actual evaluators.

An optional full experiment regression compares **29 checks** against independent
NLTK 3.9.2 / scikit-learn 1.7.2 results:

```sh
wdos --timeout 1200000 test-bayes-improvements.lisp
```

It needs both datasets and prepared experiment/original caches. The regression
reruns the movie-only selection and both product comparisons; all tests and
runtime feature construction are Lisp, with no Python runtime dependency.

With both real datasets and bag caches prepared, run the read-only regression:

```scheme
(run-file "nlp/bayes/test-products.lisp")
```

Or `wdos --timeout 120000 test-bayes-products.lisp`. It checks 14 independently
verified product metrics/counts/source associations, prints an NB/VADER preview,
and never downloads, rebuilds bags, writes files or replaces existing app globals.

An optional slow regression needs the already downloaded pinned corpus:

```sh
wdos --writable-home --timeout 300000 test-bayes-data.lisp
```

It never downloads and checks all source IDs, independently captured NLTK corpus
totals, and selected bag counts. A first run builds/saves the cache; later runs
reuse it. Neither fast nor full-data Lisp tests need Python.

## Provenance

`sources.json` records the pinned `nlpia` revision, download/hash/size/row count,
the corresponding compressed CSV, and the upstream README. Consult that README
for dataset details and citation requirements; the package's code license does
not establish a blanket license for the underlying review texts.

Cite: Hutto, C.J. & Gilbert, E.E. (2014). *VADER: A Parsimonious Rule-based Model
for Sentiment Analysis of Social Media Text.* ICWSM-14. Also retain attribution
to Pang & Lee (2004) for the original movie reviews.
For products, retain Hu & Liu (2004) attribution for the original reviews and
Hutto & Gilbert (2014) for segmentation and human sentiment ratings.
