# VADER for wdos Lisp

An offline cog-lisp/Scheme implementation of **Valence Aware Dictionary and
sEntiment Reasoner**, adapted from C.J. Hutto's Python implementation. It works
with both wdos's reference evaluator and its compiled WebAssembly REPL.

## Use

From the `lisp-wdos` project root (mounted as `/home` in wdos):

```scheme
(require "nlp/vader/vader.lisp")
(write (vader-polarity-scores "The book was very GOOD!!!"))
(newline)
; ((neg . 0.0) (neu . 0.454) (pos . 0.546) (compound . 0.7005))

(display (vader-sentiment "The book was not good."))
(newline)
; negative
```

Run the demo:

```scheme
(run-file "nlp/vader/demo.lisp")
```

Keep the whole `nlp/vader/` folder together. The library loads the two bundled
lexicon files relative to its own source file during `require`; subsequent
calls use in-memory hash tables. No network connection, Python installation,
training, or additional Lisp library is needed.

### API

- **`(vader-polarity-scores text)`** returns an association list with symbol keys
  `neg`, `neu`, `pos`, and `compound`. Read a score with
  `(cdr (assq 'compound scores))`. Proportions are rounded to three decimal
  places; compound is rounded to four and ranges from −1 to +1.
- **`(vader-sentiment text)`** returns `'positive` for compound ≥ 0.05,
  `'negative` for compound ≤ −0.05, and `'neutral` otherwise.
- **`(vader-polarity-scores/trace text)`** returns version-1 plain data with
  `scores` (the exact ordinary alist), `classification`, original/expanded text,
  scalar-span provenance, chronological operations, sentence arithmetic and
  explicit truncation metadata. It observes the **same scoring pass**, never
  rescoring or inferring causes from the final result.
- **`(vader-trace-copy trace)`** independently copies scorer-produced plain data.
- **`(vader-trace-lines trace)`** returns copied textual explanation for CLI/
  console adapters, without consulting the scorer or lexicons.
- **`(vader-trace-summary-rows trace)`** returns concise `(role text)` rows for
  sectioned presentation. It highlights the result, retained lexical hits/
  adjustments and sentence arithmetic, omitting routine raw-token coordinates.
  Roles are `title`, `heading`, `positive`, `negative`, `neutral`, `text`, `muted`
  and `warning`; clients choose colors and wrapping. Missing/truncated detail is
  explicit, and original evidence/arithmetic remains unchanged in the audit APIs.

Both procedures require a string and do not mutate it. Every call returns a fresh
list and fresh score pairs: modifying one result cannot affect another call.
Empty or whitespace-only
input returns four zeroes, matching upstream. Nonempty text without sentiment
usually has `neu` equal to 1. These scores are not confidence probabilities.

### Optional scoring evidence

```lisp
(define evidence (vader-polarity-scores/trace "very GOOD!!!"))
(for-each (lambda (line) (display line) (newline)) (vader-trace-lines evidence))
```

This is **VADER wording analysis**, not intended sentiment, psychological
diagnosis or an explanation of ELIZA's reply. The ordinary return shape/numeric
semantics are unchanged. Evidence pins scorer `wdos-vader/1`, upstream revision
and both lexicon SHA-256 values from `sources.json`. Hashes identify packaged
data, not runtime recalculation or a hash of this modified scorer. Private table
mutation is unsupported outside fixtures.

Version1 fields are `version`, `scorer`, `revision`, `lexicon-sha256`,
`emoji-sha256`, `scores`, `classification`, `thresholds`, `rounding`,
`original`, `original-length`, `expanded`, `expanded-length`, `capital-contrast`,
`sentence`, `events`, `event-count`, `omitted-events`, `truncated?`,
`retention-omitted?`, `provenance-omitted?`, `detail-scalars`, `detail-nodes`.
Every event is `(kind data)`; indices/spans use zero-based Unicode scalars:

| Kind | Positional data |
| --- | --- |
| `token` | index, actual token, stripped expanded start/end, raw expanded start/end, original origins |
| `emoji` | original start/end, expanded start/end, actual description |
| `lexicon` | index, lowercased token, base valence or `#f` (no evidence) |
| `zero` | index, modifier/kind-of/no-lexicon-evidence reason |
| `capital-contrast` | uppercase count, token count, applied? |
| `capitalization`, `no-before-lexicon`, `no-negation`, `least` | index, before, after (no-negation also carries original base) |
| `capitalization-excluded`, `least-excluded` | index, exclusion, current valence |
| `booster` | target, prior, distance, before, after, scalar including capitals, distance weight |
| `negation`, `never-so`, `never-so-precedence` | target, prior, distance, before, after, factor |
| `without-doubt` | target, prior, distance, before, unchanged after |
| `lexicon-prior` | target, prior, distance, prior word, current valence; window path excluded |
| `idiom`, `phrase-booster` | target, actual phrase, before, after (phrase booster also carries increment) |
| `valence`, `final-valence` | index, valence before/after contrast weighting |
| `but` | loop index, actual first-equal destination, but index, before, after, factor |
| `tallies` | raw sum, positive tally (valence+1), negative tally (valence−1), zero-token count |
| `punctuation` | exclamation count, question count, capped emphasis |
| `normalization` | adjusted sum/positive/negative/neutral, total, alpha, unrounded compound/neg/neu/pos |

Original origins are `(original-start original-end kind expanded-start
expanded-end)` intersections. End is exclusive. Literal ranges translate
offsets exactly; emoji description/inserted-space ranges point to the single
original emoji. Joined emoji/literal tokens can have multiple origins.
`unavailable` explicitly marks incomplete correspondence; no approximate literal
span is invented. All inherited quirks below remain unchanged.

Bounds:128 retained token identities,256 events,8192 detail string scalars,
8192 detail nodes, depth12,4096-scalar input/expanded prefixes, and256 transient
source segments. Copy-bound events are omitted **whole**, preserving valid
shapes. Counts/prefix lengths/provenance flags report incomplete detail.
Final scores/classification, sentence arithmetic and fixed provenance survive
truncation; all tokens still score. Copying checks plain data within20000 scalars/
12000 nodes, not arbitrary untrusted input. Textual lines over8000 scalars are
visibly display-abbreviated.

Neg/neu/pos use adjusted tallies; compound uses `sum/sqrt(sum*sum+15)`.
They are not additive token percentages, emotion probabilities or confidence.
Classification uses the **rounded** compound at ±0.05. No rule was corrected
to simplify explanations. Explanatory wording is independently written; no
additional upstream code or data was imported.

## Compatibility

Includes the complete bundled sentiment and emoji lexicons, negation,
three-word modifier windows, capitalization, punctuation emphasis, contrastive
“but,” “least,” and upstream's special-case idioms.

The target is upstream revision
[`44fc044cd877310ee8278a0eadf34bcd50d41d06`](https://github.com/cjhutto/vaderSentiment/tree/44fc044cd877310ee8278a0eadf34bcd50d41d06).
This is **not** a new interpretation of the paper: it deliberately retains
upstream's sometimes surprising behavior, including:

- Short tokens retain punctuation when stripping leaves ≤ 2 characters.
- “But” weighting searches for the first equal score in a mutating score list,
  rather than always weighting the current token's index.
- The three-word negation rule preserves Python's operator precedence.
- Special idioms run only in the contexts where upstream checks them.
- Emoji expansion is per Unicode code point, not per grapheme or joined sequence.

Lisp's Unicode casing follows the wdos runtime. Obscure Unicode casing and
underlying floating-point calculations can differ from a particular Python version.
Decimal rounding uses the exact binary input value, preserving Python's
ties-to-even behavior without introducing a tie through float multiplication.
Arbitrary Python object-to-string coercion is not supported.

VADER is primarily for English, especially informal short texts. Sarcasm,
domain-specific vocabulary, and sentiment about multiple separate subjects
remain limitations. Analyze sentences separately when appropriate; no sentence
segmentation or stop-word removal is performed here.

## Tests

In wdos, from the project root:

```scheme
(load "nlp/vader/tests.lisp")
```

Or run the Lisp test file directly on the host with the installed `wdos` CLI:

```sh
wdos nlp/vader/tests.lisp
```

From a sibling `wdos` checkout instead of an installed CLI:

```sh
node ../wdos/bin/wdos.mjs nlp/vader/tests.lisp
```

The CLI runs the **compiled** evaluator and returns a nonzero status on an
unhandled test failure; no project-specific JavaScript runner is needed.
The same test file can still be loaded in the experimental reference prompt.
The former automated two-engine runner was removed; a new maintainer runner
validates retained fixtures and optional trace:

```sh
node dev/nlp/run-vader-tests.mjs
```

It runs4,703 original checks plus the trace suite in each actual evaluator.
The reference fixture uses its UTF-8 source hook (the reference Machine's legacy
file reader is byte-per-character); the compiled fixture uses the actual worker/
VFS. These are not native input/renderer acceptance.

The offline suite runs **4,703 checks per engine**, including:

- All four scores for **1,145 upstream-scored texts**: the published examples,
  all 84 boosters, 59 negations, and 10 special idioms in selected contexts,
  plus 256 random cases generated with seed `20261215`.
- Twenty decimal-rounding examples and public +/-0.05 classification boundaries.
- Invalid input, input immutability, and independence of returned mutable lists.
- Malformed lexicon rows, CRLF, extra columns, and last-duplicate-wins behavior.
- Intermediate “but” scores compared with an independent mutating-list oracle,
  plus long repeated-score, neutral, positive, and emoji inputs.
- Quiet loading of the guarded demo.

The Lisp suite checks fixture counts against `sources.json`. Byte-level integrity
verification and maintenance-tool tests are separate, optional offline commands:

```sh
wdos nlp/vader/refresh-data.lisp --verify-offline
wdos nlp/vader/maintenance-tests.lisp
```

For a sibling checkout, replace `wdos` with `node ../wdos/bin/wdos.mjs`.
Verification and maintenance tests require no Python or Internet access.
The tests write only to a fresh `/tmp/vader-maintenance-tests`; in a persistent
console session, repeat runs refuse that existing directory rather than deleting it.
The direct CLI gives each invocation fresh ephemeral `/tmp`.

### Performance

Tokenization walks Unicode characters rather than repeatedly indexing the full
string. Emoji expansion retains non-emoji runs rather than one string fragment
per character. Contrast weighting uses per-score index min-heaps with lazy stale
entry removal, preserving upstream's mutating first-equal-score behavior with
O(n log n) heap work and O(n) storage.

Run finite, informational Lisp benchmarks through the compiled CLI:

```sh
wdos nlp/vader/benchmarks.lisp
# Or: node ../wdos/bin/wdos.mjs nlp/vader/benchmarks.lisp
```

They report median timings after warm-up, separately for tokenization, emoji
expansion, contrast weighting, and full scoring at 256, 512, and 1,024 words.
Samples average ten operations using the VM's millisecond clock; mutating-score
setup is outside the timed intervals. Sub-millisecond work may quantize to zero.
There are no machine-speed pass/fail thresholds. In one local before/after run,
full scoring at 1,024 words fell from about **265 ms to 39 ms**; these are
historical reference-engine measurements, not timings from the new compiled
benchmark and not browser or desktop latency guarantees.

## Data maintenance and attribution

`sources.json` records the pinned upstream revision, SHA-256 hashes for upstream
and generated artifacts, and fixture coverage.
`constants.lisp`, `fixtures.lisp`, and `sources.json` are **retained golden data**,
originally generated against pinned Python VADER. The old generator has been
retired; the comment naming `refresh-data.py` in `constants.lisp` records its
historical origin. Do not regenerate expected scores with this implementation.

### Offline verification

`refresh-data.lisp` verifies the pinned revision, exact hash-field names, digest
syntax, retained coverage metadata, binary SHA-256 of all five bundled artifacts,
and both fixture counts. It parses fixture forms as data without evaluating them.
The upstream Python-source hash remains provenance metadata; that source is not
bundled or executed.

```sh
wdos nlp/vader/refresh-data.lisp
wdos nlp/vader/refresh-data.lisp --verify-offline
# An optional root is an absolute directory in the VM filesystem:
wdos nlp/vader/refresh-data.lisp --verify-offline /home
```

The CLI mounts the script's folder at virtual `/home`. At a wdos prompt:

```scheme
(require "nlp/vader/refresh-data.lisp")
(vader-verify) ; default root is the maintenance file's folder
```

Requiring or loading the maintenance file is quiet and performs no verification,
downloads or output writes. Explicit execution defaults to offline verification.
Hashing uses scoped `/dev/hash/sha256` sessions and a 2 MiB per-file limit;
missing/refused devices and I/O errors propagate, never silently bypass checks.

### Asset refresh: desktop only

With the repository mounted in Tauri, choose a **fresh absolute** staging path
whose parent exists:

```scheme
(require "nlp/vader/refresh-data.lisp")
(vader-refresh "/home/vader-refreshed")
```

Refresh verifies local golden data first, downloads the pinned license and two
lexicons through `net-download` (the implementation of `wget`), checks each
download's binary hash, then copies constants, fixtures and the manifest unchanged.
It verifies the completed staging directory and returns its path only on success.
Raw downloads need no ZIP extraction. No source is executed.

Existing staging directories are refused. Failure leaves partial staging for
inspection; no recursive cleanup, original-file replacement, or transactional
commit is performed. A directory's existence does not certify successful refresh.
Use a fresh path on retry, and review staged files before any manual promotion.
No protection against competing external writers or power loss is promised.

Downloads require Tauri's `/dev/net`, not the browser/PWA or headless CLI. Network
activity happens only on an explicit `vader-refresh` call (or `--refresh PATH`
execution in a host that provides `/dev/net`). The CLI's offline commands remain
fully usable; `--refresh` refuses missing network capability before creating output.

### What is deliberately not reproduced

There is no Python execution, Python AST parsing, or regeneration of the seeded
corpus or its expected scores. The original 1,145 texts and 20 rounding cases
remain byte-for-byte retained, preserving their independence from Lisp scoring.
Future upstream revisions or new golden cases need separately obtained reference
results and deliberate pin/coverage review; the refresh tool cannot certify them
by scoring itself.

`maintenance-tests.lisp` covers binary hashing, bounded I/O, scoped-handle cleanup,
corrupt artifacts/manifests, data-only fixture parsing, successful simulated
downloads, invalid sources, existing destinations, and retained failure output.
Simulated downloads prove orchestration, not native network acceptance.

Original implementation and data: C.J. Hutto,
<https://github.com/cjhutto/vaderSentiment>. See `LICENSE.txt`.

Citation: Hutto, C.J. & Gilbert, E.E. (2014). *VADER: A Parsimonious Rule-based
Model for Sentiment Analysis of Social Media Text.* Eighth International
Conference on Weblogs and Social Media (ICWSM-14).
