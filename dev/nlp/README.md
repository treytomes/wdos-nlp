# Optional NLP host validation

User-facing setup is Lisp: `nlp/tools/bootstrap.lisp`. The files here are optional
JavaScript host adapters, retained because launching both VMs, injecting provider
failures and sampling whole-process RSS are host responsibilities, not NLP
application logic. They perform no publishing.

From the repository root:

```sh
node dev/nlp/run-bootstrap-tests.mjs
node dev/nlp/lemma/run-tests.mjs
node dev/nlp/lemma/run-tests.mjs --pos
node dev/nlp/lemma/run-tests.mjs --auto
node dev/nlp/lemma/run-tests.mjs --word-bag
node dev/nlp/lemma/run-tests.mjs --app
node dev/nlp/run-delivery-tests.mjs
node dev/nlp/run-upstream-tests.mjs
node dev/nlp/run-sha256-tests.mjs
node dev/nlp/run-script-tests.mjs
node tests/eliza/run-eliza-tests.mjs
node tests/eliza/run-eliza-comparison.mjs
node tests/eliza/run-eliza-personality-tests.mjs
node tests/eliza/host/personality-checks.mjs
node dev/nlp/run-vader-tests.mjs
node tests/tts/run-tts-tests.mjs
node dev/nlp/run-expert-tests.mjs
node dev/nlp/run-expert-tests.mjs --suite backward-chaining --vm compiled
node dev/nlp/run-expert-tests.mjs --file tests/expert/test/test-domain.lisp
node dev/nlp/expert/benchmark.mjs
node dev/nlp/expert/profile-indexing.mjs
node dev/nlp/expert/validate-indexing.mjs
node dev/nlp/run-expert-tests.mjs --suite indexing
node dev/nlp/expert/stage-g2.mjs
node dev/nlp/expert/stage-check.mjs
node tests/eliza/host/panel-checks.mjs
node tests/eliza/host/chat-checks.mjs
node tests/eliza/host/image-checks.mjs
node tests/eliza/host/serve-author-browser.mjs
node tests/eliza/host/author-checks.mjs
node tests/eliza/host/learning-checks.mjs
```

`--reference`/`--compiled` select a VM where supported. The lemma runner retains
its `--demo`, `--pos-demo`, `--auto-demo`, `--word-bag-demo`, `--pos-benchmark` and
`--app` options. Runtime data and frozen test fixtures remain in `nlp/`; the
adapters seed the real `/home/nlp/...` layout.
The default wdos checkout is adjacent `../wdos`, overridable with `WDOS_ROOT`.
ELIZA's host fixtures and shared recursive source inventory live in `eliza/`,
outside its Lisp runtime package; the main adapter still runs all suites.
The focused comparison runner checks36 mechanism assertions,20 corpus reply/state
checks and85 profile regressions in both wdos evaluators, plus six evidence
schema refusal checks. Default is offline; `--verify-sources` checks eleven pinned
resource hashes read-only. It never executes historical ELIZA.
Source-reviewed comparisons and the unperformed execution protocol are recorded in
`docs/eliza/COMPARISON.md`.
ELIZA image checks restore into a fresh compiled VM; console checks separately
prove explicit retained-model/panel reattachment. These are headless evidence,
not physical/native acceptance. The human card is `docs/eliza/ACCEPTANCE.md`.
Run heavy suites sequentially. The reference evaluator retains its finite
per-datum time budget; a busy host can still interrupt the full main-app run.
These adapters do not relax production VM limits.

The personality runner adds all81 trait-band combinations,finite original
sequence/two-bot studies and VADER/Expert/unsupported-policy ownership checks in
both actual evaluators,plus compiled CLI. Its separate compiled Chat fixture adds
synthetic narrow controls,not physical/human qualification. See
`docs/eliza/PERSONALITY-NEXT-ROUND.md` for observed limitations and joint review.

TTS's Phase1 runner verifies the pinned39-symbol CMUdict/category fixture and
license hashes, executes332 Lisp checks in each actual evaluator and checks
source/filter continuity, independent mathematics, cross-VM samples, pure image
round trips, exact compiled CLI output and injected recording-audition cleanup.
It seeds categorized `nlp/tts` source and root `tests/tts` plus standard libraries
into fresh homes; there is no
physical playback, personal home, dictionary download or historical-engine run.
See [docs/tts/ACOUSTICS.md](../../docs/tts/ACOUSTICS.md) for the deliberately limited stationary probes.
It now also runs720 Phase2 single-phone checks per VM,40-phone cross-VM floats/PCM,
independent nasal-notch coefficients, recording-only phone/pair cleanup and
device-free six-second/CLI rendering. [docs/tts/RENDERER.md](../../docs/tts/RENDERER.md) and the separate
phonetic listening card retain human discrimination as unverified, not inferred
from different samples.
Phase2's final task now has user-approved scoped acceptance. Phase3 adds491 checks
per VM for timed plans, contractive filters, context/diphthong trajectories,
irregular chunks, copied cursors, saved resume and exact silence/boundary targets.
Long/dense synthesis is compiled; reference fixtures retain its normal time budget.
Frame replay, compiled debugger Abort/Continue, one-buffer recording auditions
and caller isolation remain separate from the reusable
[Phase3 listening card](../../docs/tts/PHASE3-ACCEPTANCE.md).
Phase3's final task now has user-approved scoped acceptance. Phase4 adds the
English frontend suite, a pinned215-word core,24-word heldout rule evaluation
(21/24 exact matches, not general accuracy), one binary-shard fixture and optional
`--dictionary DIR` verification. Explicit preparation is
`node dev/nlp/prepare-tts-dictionary.mjs --fetch --full NEW-DIR`, which refuses
existing output and verifies pinned bytes before generating data. Runtime imports
do not fetch a dictionary or access physical audio. Supplied Phase4–6 listening
groups passed; [docs/tts/STATUS.md](../../docs/tts/STATUS.md) records the scope and
remaining limitations. All TTS documentation now lives in root `docs/tts`.

VADER's focused runner preserves the1,145 upstream golden fixtures and adds
independent arithmetic plus exact traced/plain parity. Reference scoring uses the
actual evaluator's UTF-8 source hook, not its legacy byte-per-character Machine
file reader; compiled scoring uses the actual worker/VFS. ELIZA's expanded
fixtures cover stored per-message detail, Ctrl+D/older/newer navigation, copied
CLI queries and images. The new physical card remains open in
`docs/eliza/VADER-ANALYSIS.md`.

Phase11's focused authoring runner covers copied staging, data parsing, detached
real previews, installation/version/stale-reset isolation, compiled CLI, finite
injected workbench routing, stage-only fresh-VM images and actual console controls.
It preserves the evolving standard `console-ui`; chat is not migrated.
Debugger checks target flushed frame boundaries, not partial modal repaints.
The new physical card and the partial-repaint observation are documented in
`docs/eliza/AUTHORING.md`. No export/publishing or personal app/image is used.

Phase12's focused learning runner validates the independently authored Pattern
Lab corpus in both actual evaluators, known CLI dispatch/selected dialogue,
fresh-VM ordinary lesson/chat images and existing compiled-console selection/
trace/VADER/reset/cleanup. It uses no new lesson engine or grading. Historical
PDF study is local-only; source fixtures, manifests and bundles never copy it.
The full ELIZA runner includes the same learning suite and host fixtures.

Expert's unified runner preserves fresh test registration per suite/VM, checks
exact positive summaries, frozen family hashes and all ten historical source
contracts. CLI is compiled-only; console checks are synthetic, not physical
acceptance. Heavy suites and benchmarks run sequentially. Benchmark failures
are retained and exit nonzero; diagnostics are opt-in (`--diagnostics on`).
See `dev/nlp/expert/documentation/archive/phase-6.md` for historical controls and scoped G1/G2 acceptance.
The later `dev/nlp/expert/documentation/archive/indexing-optimization.md` records bounded exact
candidate indexes and targeted structural attribution, not generalized tabling.
`validate-indexing.mjs` freezes package/tool/runtime SHA inputs around one explicit
full run; it never retries a failure. `profile-indexing.mjs` uses fresh actual VMs
and optional immutable port snapshots, never the original source checkout.
`stage-check.mjs` copies only the expert package, its selected host runners and
real peer libraries/data/notices into a new disposable tree; it does not copy
root init, personal images, generators or original source repositories.

Full pinned archive/output checks and profiling remain available:

```sh
node dev/nlp/run-upstream-tests.mjs --compiled --profile --id wordnet \
  --archive /path/to/wordnet.zip --timeout-ms 3600000
node dev/nlp/run-upstream-tests.mjs --compiled --profile --id english-pos \
  --archive /path/to/averaged_perceptron_tagger_eng.zip --timeout-ms 3600000
```

These are isolated maintainer checks, not the user's download command. They keep
independent Node SHA vectors, committed Python-derived outputs and failure/receipt
preservation coverage. The application itself needs none of these adapters.

The obsolete Python generators/importers have been removed, not translated into
self-confirming Lisp oracles. Existing reference fixtures and their historical
provenance headers remain unchanged. Future pins require independent external
reference generation; old generator code remains available in Git history.
