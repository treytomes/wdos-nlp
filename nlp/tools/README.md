# Lisp setup tools

Normal fresh-data setup is Lisp-only. From a fresh compiled wdos desktop session
with the project mounted under `/home`:

```lisp
(run-file "nlp/tools/bootstrap.lisp")
(require "nlp/lemma/word-bag-pipeline.lisp")
(bag-auto-annotate "They built houses.")
```

Loading/requiring `bootstrap.lisp` only defines `nlp-bootstrap`. Explicit
`run-file` installs missing or corrupt WordNet/POS datasets; valid existing
installations are fully audited and reused. To force new versions:

```lisp
(load "nlp/tools/bootstrap.lisp")
(nlp-bootstrap #t)
```

The command uses the existing pinned download → SHA → safe ZIP extraction →
conversion → prepared-data validation → append-only activation pipeline.
It does not generate reference answers, deserialize pickle or require Python
or JavaScript NLP tools.

Downloads require desktop `/dev/net`. Already verified installations can be
reused without networking. For previously downloaded ZIPs, use
`dataset-import-archive` from `nlp/delivery/upstream.lisp`.
The limited native batch CLI is not the bulk/network setup target.
Ship the NLP code, NLTK/POS notice files and the tiny POS `data/model.lisp`
metadata file with it. Large bundled WordNet/POS tables are not required for
the download/install path. VADER's separate bundled lexicons are outside this
WordNet/POS bootstrap command.

This is not an atomic two-dataset transaction: if POS fails after WordNet succeeds,
the valid WordNet installation remains, and a retry reuses it. Failures never
print the final ready message. Staging and older versions are retained; no
automatic cleanup or power-loss guarantee is implied.
Load model libraries only after setup, or use a fresh VM to refresh their cached
tables. Setup does not hot-replace already loaded models.

## Files

- `bootstrap.lisp`: explicit setup entrypoint.
- `bootstrap-tests.lisp`: pure Lisp policy tests with no real downloads or dataset
  mutation; run with `run-file` if desired.
- `upstream-profile.lisp`: optional Lisp stage timing.
- `upstream-fixtures.json`: frozen independent ZIP/conversion test data, not code.

The retired Python importers/generators and their implementation-specific unit
tests are removed. Existing NLTK fixtures, model data, source hashes and notices
are unchanged. Their historical generator names record provenance, not current
commands. A future model/version change needs externally generated independent
reference answers; never use the Lisp implementation under test as its own oracle.

Optional VM launch, failure injection and RSS/oracle checks are host infrastructure
in `dev/nlp/`, not part of the user's Lisp pipeline. See `dev/nlp/README.md`.

The bootstrap policy tests pass in both evaluators. A compiled fresh-start
integration also starts without bundled word lists/dictionary/weights, downloads
two independent fixture archives, installs byte-checked outputs, reuses them
without a second download, then loads the NLP libraries and selects the installed
data. This is a headless fixture test, not new native-network certification.
