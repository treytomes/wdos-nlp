# Multinomial Naive Bayes

`multinomial-nb.lisp` implements the numerical core of scikit-learn 1.7.2's
`MultinomialNB`: additive smoothing, empirical/uniform/supplied class priors,
weighted counts, stable class probabilities, classification and updates to an
already fitted model. It is a **functional Lisp API**, not a Python estimator
or a pandas/NumPy/SciPy adapter.

## Core API

```scheme
(require "nlp/bayes/multinomial-nb.lisp")
(define rows (list (vector 2 1 0) (vector 0 1 2)
                   (vector 3 0 0) (vector 0 0 3)))
(define nb (multinomial-nb-fit rows '(#f #t #f #t)))
(write (multinomial-nb-classes nb)) (newline) ; #(#f #t)
(write (multinomial-nb-predict-proba nb (list (vector 1 0 0)))) (newline)
(write (multinomial-nb-predict nb (list (vector 1 0 0)))) (newline) ; (#f)
```

### Fit

```scheme
(multinomial-nb-fit rows labels
  [alpha [fit-prior [class-prior [sample-weights [vocabulary [force-alpha]]]]]])
```

Defaults are **`1.0 #t #f #f #f #t`**. `#f` means unspecified for priors,
weights and vocabulary.

- Rows are a nonempty list of **count hash tables** or **dense vectors**.
  Training rows must use one consistent representation. Counts must be finite,
  nonnegative real numbers; fractional features are supported.
- Labels are aligned, homogeneous booleans, exact integers or strings.
  Classes are sorted: false before true, numeric ascending or string lexical.
- `alpha` is nonnegative scalar smoothing or a vector/list aligned with features.
- With `fit-prior` true and no supplied priors, weighted document frequencies
  determine priors. False selects uniform priors.
- Supplied priors align with sorted classes. As in sklearn, they are logged as
  supplied: a non-unit positive sum is allowed and posterior normalization handles
  it. Negative/nonfinite/all-zero priors are rejected.
- Sample weights are an aligned vector/list of finite nonnegative numbers.
- Sparse vocabulary is learned from training keys only, in sorted order.
  An explicit unique string vocabulary preserves its supplied order.
  Dense defaults name columns `"0"`, `"1"`, ... in their original order.
- Unknown sparse terms are projected out against the fixed vocabulary, including
  during prediction. All feature values are still validated.
- `force-alpha` false clamps smoothing below `1e-10`; true keeps it unchanged,
  including zero. This Lisp API does not emit Python-style warnings.

### Predict and inspect

- `(multinomial-nb-predict nb rows)` → list of class labels.
- `(multinomial-nb-predict-proba nb rows)` → list of probability vectors.
- `(multinomial-nb-predict-log-proba nb rows)` → normalized log-probability vectors.
- `(multinomial-nb-predict-joint-log-proba nb rows)` → unnormalized log scores.
- `(multinomial-nb-class-index nb label)` → column index, or an error if absent.
- `multinomial-nb-classes`, `multinomial-nb-vocabulary`,
  `multinomial-nb-class-count`, `multinomial-nb-feature-count`,
  `multinomial-nb-class-log-prior` and `multinomial-nb-feature-log-prob` expose
  copied learned values. Modifying those copies cannot corrupt the model.

Probability columns always correspond to the sorted classes. **Use the positive
class column**, not the whole matrix, for a binary sentiment estimate. Tied
classification scores choose the first sorted class.

`(multinomial-nb-partial-fit nb rows labels [sample-weights])` returns an updated
model without changing `nb`. Classes and vocabulary are fixed; it cannot
initialize an unfitted model or introduce a new class. Unlike sklearn's initial
`partial_fit(classes=...)`, there is no separate class-universe initialization.

## Mathematics

For class `c` and term `t`, with weighted feature count `N[c,t]`:

```text
theta[c,t] = (N[c,t] + alpha[t]) / sum_t(N[c,t] + alpha[t])
joint[c]   = log(prior[c]) + sum_t(count[t] * log(theta[c,t]))
log_p[c]   = joint[c] - logsumexp(joint)
p[c]       = exp(log_p[c])
```

Working in log space avoids multiplying many tiny probabilities. Structural
zero counts are skipped, so zero times negative infinity does not introduce NaN.
The returned model owns its counts/coefficients; training never mutates inputs.

Zero smoothing can give impossible evidence or undefined class feature mass.
Undefined/nonfinite posteriors, zero total weight with empirical priors, and count
overflow raise recoverable errors rather than silently returning NaN.
These are deliberate numerical-safety differences from sklearn.

Practical limits: 65,536 rows/features, 64 classes, 1,048,576 class×feature cells,
and 2,097,152 vocabulary characters. There is no dense document×vocabulary matrix
for sparse input. Host resource limits still apply.

## Movie sentiment helpers

`sentiment-model.lisp` trains this classifier with **`original_sentiment > 0`**.
Zero and negative ratings belong to the nonpositive class. The original float
remains available; it is never replaced by the label.

```scheme
; After running the Bayes app:
(define p (bayes-predict-sentiment *bayes-model*
            "This movie is wonderful and funny."))
(write (list (bayes-prediction-label p)
             (bayes-prediction-positive-probability p)
             (bayes-prediction-endpoint-score p)
             (bayes-prediction-mean-score p)))
(newline)
```

Movie helpers assume the app's default casual-tokenizer preprocessing. For other
feature policies, use the generic core with consistently prepared count rows.

There are **two explicitly different estimates**:

1. **Endpoint estimate:** `8 * P(positive) - 4`. This is the expected value if
   the two classes are represented by endpoints −4 and +4.
2. **Class-mean estimate:** `sum_c P(c|text) * mean(training_rating | c)`.
   This uses actual training-class means rather than arbitrary endpoints.
   It approximates the conditional rating mean by assuming no additional
   within-class intensity information from the text.

Neither is a continuous regression fit, a guarantee of calibrated probabilities,
or an exact reconstruction of human sentiment intensity. Class means tend to
shrink extreme ratings. Their sign need not match the discrete class decision;
use `bayes-prediction-label` for classification.

Predictions retain the source bag, text and original rating for dataset examples.
New-text inference has no invented ID or ground truth. Unknown-only text falls
back to learned priors and, for the class-mean estimate, the training mean.

The prediction viewer prints a column legend, then an independent **VADER**
comparison on the original text. Its value is `4 * compound`, putting VADER's
−1..+1 score on a comparable −4..+4 display scale, not calibrating it to human
ratings. Only displayed records are scored. NB probabilities, predictions,
training, evaluation metrics, and the persisted bags are unaffected.
`bayes-prediction-vader-score` exposes this computed comparison without adding
a new field to the prediction record.

## Evaluation and observed results

The normal app fits and predicts on all bags as an **in-sample demonstration**.
It is explicitly labeled optimistic; it is not a generalization measurement.

`bayes-evaluate` holds out every fifth snippet **within each binary class**.
Vocabulary, classifier and class means are fitted on the remaining records only.
For the pinned dataset this gives **8,485 train / 2,120 test** records.
This is deterministic and stratified, not a random or review-group split.
Snippets from the same original review may occur on both sides because review
IDs are not supplied; this limits the strength of the evaluation.

On the pinned cached inputs, Lisp matched scikit-learn for class counts/priors,
selected coefficients/probabilities, full-data metrics and new-text queries:

| Metric | In-sample | Held-out snippets |
|---|---:|---:|
| Classification accuracy | 0.9345 | 0.7906 |
| Brier score | 0.0497 | 0.1476 |
| Endpoint MAE | 1.8699 | 1.9416 |
| Endpoint RMSE | 2.0748 | 2.3017 |
| Class-mean MAE | 0.7126 | 1.0575 |
| Class-mean RMSE | 0.9535 | 1.4091 |

These results describe this dataset/preprocessing/split, not arbitrary domains.
Word-order effects, sarcasm, domain shift and probability calibration remain
limitations of this bag-of-words classifier.

## Tests and attribution

`wdos --timeout 120000 test-bayes.lisp` runs the existing suites plus:

- **182 core checks**, including 16 frozen scikit-learn 1.7.2 fixtures for boolean,
  integer/string and three-class models, smoothing variants, priors, weighting,
  single-class/zero-weight cases, scores/probabilities and predictions.
- **45 movie-model checks**, including source associations, binary labels,
  unknown/new text, alternate estimates, held-out vocabulary/mean isolation,
  VADER comparisons, table legends and safe presentation reloads.

Tests need no Python or network. `multinomial-nb-sources.json` records fixture
provenance. Numerical comparisons use a relative/absolute tolerance of `1e-10`.
This module does not reproduce sklearn estimator/pipeline utilities, NumPy/SciPy
objects or every validation/coercion behavior.

Adapted from scikit-learn 1.7.2 `sklearn/naive_bayes.py`; BSD-3-Clause.
See `multinomial-nb-LICENSE.txt`. The numerical reference fixtures were generated
with the original package, not with this Lisp implementation.
