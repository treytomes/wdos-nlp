# Phase 15 — differential/release implementation candidate

Committed as part of `4b93d75`. See [current status](status.md) and
[remaining acceptance work](../TODO.md); completed implementation checklists are
preserved in [migration history](migration-history.md).

The complete corrected automated candidate plan passed **16/16 gates**, including
regressions, differentials, benchmarks, tours, package integrity and actual compiled
delivered execution. See [validation results](phase-14-validation.md) and
`/tmp/opencode/expert-phase15-0RI6mp/manifest.json`.
The owner accepted the editor for now and selected MIT for its owner-authored
code on2026-12-21. Scoped Ubuntu/Tauri native acceptance is complete7/7.
Expert remains an in-repository sub-app/library; full parity and clean-runtime
release are outside this milestone. See [final reconciliation](in-repo-qualification.md).
No installation, publication or push occurred.

## Additive current matrix

`phase-15-matrix.json` inherits all55 pinned Phase7 capabilities and explicitly
updates provider, notebook and editor implementation surfaces. Historical
`parity-matrix.json`, capture/oracle/delta files and Phase11 runtime pins are
unchanged. `release-matrix.mjs --json` expands the current view without rewriting
historical evidence. “Implemented candidate” is not passed acceptance.

The Phase13 isolated native factory/page walkthrough passed with owner sign-off.
The editor has interim acceptance of its documented mixed physical/automated
coverage; stale-diagnostic timing and dark-theme readability remain limitations.
The automated differential/regression matrix does not independently certify
physical behavior. Delegated framework internals and future roadmap features
remain outside the defined scope, not silently claimed as migrated.

## Reproducible gate runner

`run-phase15.mjs` prints its plan by default. Only explicit `--run` executes tests.
It copies the selected Expert/peer/tooling inputs into an isolated stage, keeps
historical/current runtime pins separate, saves every status/stdout/stderr/refusal,
and verifies unchanged source/runtime inputs. Failures do not become retries,
timeouts do not become passes, and totals are not semantic equivalence.

The plan includes the historical11921 catalog, current1122 notebook gate, Phase14
candidate adapters, Phase7/8/9 independent answer/metadata contracts,20 existing
family/scaling workloads, finite retained updates/diagram/series workloads and
offline tours. No reference fixture refresh or live service access is part of it.

```sh
node dev/nlp/expert/run-phase15.mjs
# When final testing is explicitly started:
WDOS_ROOT=/absolute/historical/frozen/wdos \
WDOS_PHASE12_ROOT=/absolute/current/frozen/wdos \
  node dev/nlp/expert/run-phase15.mjs --run
# Focused post-fix validation (not full-plan acceptance):
WDOS_ROOT=/absolute/historical/frozen/wdos \
WDOS_PHASE12_ROOT=/absolute/current/frozen/wdos \
  node dev/nlp/expert/run-phase15.mjs --run --gate editor --gate offline-tours
```

Repeated `--gate ID` selects existing named gates; unknown/duplicate IDs refuse.
The manifest names selected gates and explicitly distinguishes a subset pass
from all-plan acceptance. Phase7's release gate now audits frozen independent
captures and runs fresh target VMs via `differential-phase15.mjs`; it does not
re-execute MiniScript or require an original sibling checkout.

The historical catalog was qualified on its isolated committed core, not every
subsequent owned-context/editor change. Any current-tree failure is real evidence
to reconcile, not permission to rewrite old pins/expectations. The final record
always leaves physical gates separate; it never self-certifies full parity.

## Workloads and tours

`benchmark-phase15.mjs` uses fresh actual evaluators, fixed recorded as-of data,
VM-local monotonic timing, retained unchanged/add/retract/hold/rule replacement,
actual diagram construction and frozen JSON series mapping with metadata-bearing
expected facts. The original family8/16/24 scaling benchmark stays unchanged.
These are finite host/evaluator measurements, not proof of general performance,
RSS, real-time behavior or “faster than MiniScript.”

`tours/` supplies family, guided asks, unique correction/Undo, forward reasons,
conflicts, diagrams and notebooks. Batch unanswered asks deliberately decline;
the editor supplies answers. No offline tour writes/fetches. Live tours remain
explicit native cards describing selected destinations/keys/location data.

## Self-contained delivery tool

```sh
node dev/nlp/expert/package-phase15.mjs \
  --runtime /absolute/current/frozen/wdos --out /absolute/new-delivery
```

The tool prepares a **new** directory only: Lisp/domain/service/test/provenance
files, independent extension/resources, explicit copied coexistence dependencies,
deferred validators, notices and a verified frozen runtime. Every copied file
gets byte/SHA metadata. Dotfiles, personal images, symlinks, user init/environment
and credentials are refused or excluded. No sibling checkout is a delivered
runtime dependency. Existing user files are never replaced.
The delivery includes both the `vscode-ext/expert` source-layout modules used by maintainer
validators and the independent extension/resources tree. `check-phase15-package.mjs`
checks exact hashes/runtime/refusal contracts; `check-phase15-delivery.mjs` executes
the actual compiled editor adapter and offline tours from delivered inputs.

The runtime is a pinned private dirty capture, not a clean wdos release. The
copy preserves its exact manifest inventory and read-only files/directories.
Pinned external Node/Python identities remain explicit host prerequisites, not
bundled executables or a promise of portable clean-release certification. The
extension uses the owner-selected MIT license and remains a private package to
prevent accidental publication; retain all existing
domain/service/peer/runtime notices. Preparing a delivery does not grant permission
to install, create/upload a VSIX, redistribute or publish.

## End-stage acceptance checklist

1. Run pure/parser/configuration and actual compiled adapter checks.
2. Run the final frozen-input regressions/differential contracts and finite workloads.
3. Reconcile every failure/deviation against the matrix without erasing evidence.
4. Verify a fresh delivered package without source/ambient dependency access.
5. Obtain separate consent for isolated native and editor cards; record scoped results.
6. Only then decide whether the narrow milestone or full feature-parity release is
   justified. Required deferred capabilities block full parity.
