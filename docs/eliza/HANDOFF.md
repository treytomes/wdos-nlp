# ELIZA agent handoff

## Start here

1. Read [handoff issue #31](https://github.com/treytomes/wdos-nlp/issues/31) for the
   exact source commit, latest verification and open blockers. Read the
   [roadmap #20](https://github.com/treytomes/wdos-nlp/issues/20) for phase ordering.
2. Use the review branch `feature/31_eliza_handoff`; verify its commit against #31.
   GitHub `main` is not assumed to contain this handoff until the owner merges it.
3. Obtain the exact runtime below, run the baseline, and preserve its failures.
4. Continue maintenance under #31 only. Before a dialogue/runtime behavior change,
   select and shape one roadmap issue and obtain revision-specific owner acceptance.
   No remaining optional phase is selected by this handoff.

The source snapshot is in [source-snapshot.json](source-snapshot.json), with exact
file hashes and provenance. Original ELIZA implementation is from the local
`lisp-wdos` history; approved relocation work is included. VADER/Expert/support
sources are committed snapshots, not dirty service edits. No personal init/config,
saved images, research PDFs, unrelated apps or private Git history was published.
TTS files already in this repository are preserved, not certified by ELIZA tests.

## Reproduce the environment

Node **24 or newer** is required. CI uses Node24. No external service, personal
home mount, audio device or browser is required for the headless regression.

```sh
git clone --branch feature/31_eliza_handoff https://github.com/treytomes/wdos-nlp.git
git clone https://github.com/treytomes/wdos.git
git -C wdos checkout ada94ca2da7548049b071f3218b218fcb2996ddb
npm --prefix wdos ci
npm --prefix wdos run atlas
cd wdos-nlp
git config core.hooksPath .githooks
mkdir -p /tmp/opencode
WDOS_ROOT="$(realpath ../wdos)" node tests/eliza/run-eliza-tests.mjs
```

Runtime `ada94ca2da7548049b071f3218b218fcb2996ddb` is available on
`treytomes/wdos` branch `feature/31_eliza_handoff_runtime`, based on GitHub main
`4c3387666e2bf28882dce9cfad4292822f2dab78`. It consolidates existing local runtime
commits `01690d0`, `99d5d4a`, `b1df5b0`, `98b3da6`, `50342c2`. Current-main preview
behavior is retained; the conflicting generated shell hash was regenerated.
Do not substitute an arbitrary installed runtime or dirty sibling checkout.
Runtime review: [wdos PR#6](https://github.com/treytomes/wdos/pull/6). It is a draft,
not an approved merge or application deployment.

Focused diagnostics, **not substitutes for the full regression**:

```sh
WDOS_ROOT="$(realpath ../wdos)" node tests/eliza/host/relocation-checks.mjs
WDOS_ROOT="$(realpath ../wdos)" node tests/eliza/run-eliza-personality-tests.mjs
WDOS_ROOT="$(realpath ../wdos)" node tests/eliza/run-eliza-baseline-tests.mjs
WDOS_ROOT="$(realpath ../wdos)" node tests/eliza/host/personality-checks.mjs
```

Run heavy suites serially. The full runner invokes its focused children and fails
nonzero. Do not silently retry until green, widen deadlines/VM budgets, suppress
capability refusals, or count omitted suites as passes. A wrong pace module is a
command error, not a runtime defect; runtime regex gates use `--module wasm --check regex`.
The copied-source hash gate is an intentional freeze for this handoff. Future
authorized edits must update the corresponding manifest entries with reviewed
hashes and provenance; do not bypass the gate or describe changed files as the
original snapshot.

## Code map

| Path | Responsibility |
| --- | --- |
| `nlp/eliza/init.lisp` | Explicit app composition and default selection |
| `nlp/eliza/core/` | Sessions, matching, validation, bounded lowering/data ownership |
| `nlp/eliza/profiles/` | Native policy; inline55 BASELINE/7 Workshop categories |
| `nlp/eliza/integrations/` | Explicit VADER, context, topics, personality/regex adapters |
| `nlp/eliza/app/` | Chat/Author/stream views, actions and input ownership |
| `nlp/eliza/diagnostics/` | Copied single-pass trace collection/presentation |
| `nlp/eliza/authoring/` | Optional copied stages, validation and controlled installation |
| `tests/eliza/` | Lisp assertions, unified/focused runners and isolated fixtures |
| `docs/eliza/` | Contracts, provenance, scoped acceptance and this handoff |
| `nlp/vader`, `nlp/expert`, `tests/expert`, `docs/expert` | Committed support/dependency evidence |

Read [test fixture topology](../../tests/eliza/README.md) before changing paths.
Package-local `/home/nlp/eliza/tests` names are **copied VM aliases**; repository
test files live only in `tests/eliza`. Real root-level imports also have both-VM
and compiled CLI checks. The application manifest is runtime-owned at
`wdos/docs/applications/eliza.app.json`; add new shipping dependencies explicitly.
Do not copy optional test/authoring adapters into it merely to make a fixture pass.

## Preserve these decisions

- BASELINE stays default; ORIGINAL's legacy policy and labeled DOCTOR adaptation
  remain distinct. Do not change preserved strategy/1 witnesses.
- Independent sessions, quiet imports, explicit execution, bounded work, one
  input owner and exactly-once scoring/publication remain mandatory.
- Ctrl+E explains copied evidence; Ctrl+D is separate VADER analysis. Rendering,
  review and UI ticks must not rerun matching/scoring.
- Character emotion, stable traits, reported context and wording evidence stay
  separate. Do not diagnose or infer user emotion from wording.
- Keep natural replies, concise/no-suggestions/no-humor preferences, **Bot emotion**
  display and the removed safety tagline absent from Chat chrome.
- Preserve exactly:

> My favorite Bible verse is Deuteronomy 6:4-5: "Hear, O Israel: YHWH our God, YHWH is one.  Love YHWH your God with all your heart and with all your soul and with all your strength."

- Native AIML-inspired categories are not an AIML interpreter/corpus. Regex remains
  optional and per-profile-revision; detach derived contexts before portable images.
- No home-init changes, personal Tauri launch, OS clipboard/audio access, crawling,
  real dialogue collection, automatic learning or application deployment.

## Verification and blockers

[Verification record](verification.md) and #31 are authoritative for this handoff.
Historical counts and physical acceptance in [STATUS.md](STATUS.md) describe their
recorded scope, not the current snapshot's success.

Before this clean run, two relocation full runs failed:

1. Missing ELIZA `.kb` domain fixture after collector changes; fixed by preserving
   the domains inventory. Focused Expert/Topics verification passed afterward.
2. Compiled personality runner produced only `> `, while subsequent isolated
   personality, BASELINE and root-import/CLI checks passed. Cause is unknown.

The transcript helper's compiled run has a60-second wall deadline. A prompt-only
result does not prove successful execution or establish why the worker stopped
progressing. Historical `input-read-event: busy` and reference form-time failures
also remain unexplained. Record reproduction conditions, exact source/runtime,
stdout/stderr and lifecycle evidence before proposing a fix. Do not label a later
pass root-cause proof.

Line coverage is **UNVERIFIED**: no merged JS/Lisp coverage measurement supports an
80% claim. Before/after coverage and physical/cross-platform qualification are not
part of the current evidence. Propose suitable measurement separately; do not
manufacture coverage from assertion counts.

## Process and delivery gates

Read root `AGENTS.md` and SDD. Existing phase issues are migration drafts, not
accepted behavior contracts. Maintenance #31 covers this source/test/tooling
handoff; the owner selects any further behavior work.

`ELIZA CI` runs on PRs, this review branch and main pushes against the immutable runtime and retains
logs. No branch protection is configured, no merge has been authorized, and no
main push/Pages deployment is inferred from a branch or PR. Use `Refs #31`; never
auto-close. Only after merge, required target-branch checks, delivery evidence and
explicit owner approval may an issue be completed.
