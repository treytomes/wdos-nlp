# Phase14 physical editor acceptance — interim acceptance and follow-ups

See the [user manual](../../../docs/expert/08-vscode.md) for current usage and
[remaining work](remaining-work.md) for consolidated follow-ups. The observations
below retain their original snapshot/timing scope; native acceptance subsequently
closed independently and is recorded in the maintainer archive.

Date:2026-12-21. User-operated VS Code Extension Development Host on Linux,
launched through `/snap/bin/code` with disposable user-data/extensions/workspace:
`/home/trey/projects/expert-editor-acceptance-ah3Tdv`.
VS Code version not yet recorded. Source/runtime copied from the passed delivery
at `/tmp/opencode/expert-delivery-execution-ruOmkq/delivery`.
Explicit Node executable: `/home/trey/.nvm/versions/node/v25.8.2/bin/node`.
No personal extension installation, credentials or network testing is authorized.

## Observations

- The optional notebook editor initially showed raw JSON; selecting **Reopen
  Editor With → wdos Expert Notebook (offline)** opened a proper notebook.
- No initial trust prompt appeared. The user confirmed the workspace was trusted;
  the first cell ran in17seconds and printed “added fact” and “added rule”.
  This was successful trusted execution, not an untrusted-refusal test.
- After explicitly changing the workspace to untrusted, the user could not
  execute the cell without re-enabling trust. **Untrusted execution gate passed
  as observed through VS Code.** This does not independently establish extension
  activation or VM process state in Restricted Mode.
- After trust was restored and the notebook restarted, the query displayed an
  Answer/Skip prompt for missing `is-parent-of("bob", ?c)`. The user answered
  `carol`; output showed “prerequisite added” and
  `is-grandparent-of("alice","carol")`, with a completed green-check cell.
  **Guided Answer passed.** Displayed elapsed time included the interactive wait;
  it is not a VM-performance measurement.
- After another Restart and rerun of setup/query, the user clicked Skip and
  observed “No solution found due to missing prerequisite.”
  **Guided Skip passed for the reported outcome.**
- The user saved a separate `guided-saved.kbnb`, closed and reopened it, and
  confirmed Markdown/code cells remained while prior results/prompts were gone.
  **Source-only save/reopen passed.**
- With both notebooks open, `guided.kbnb` asserted `isolation(left,only)` and
  listed it in `/facts`; `guided-saved.kbnb` did not show that fact. The user
  confirmed the expected separation. **Two-notebook fact isolation passed.**
- Both notebooks displayed pending asks after Restart/setup/query. Answering
  `carol` in `guided.kbnb` completed only that notebook; the user confirmed
  `guided-saved.kbnb` remained waiting. **Cross-notebook Answer ownership passed.**
- While the saved notebook was waiting, the user queued
  `queued(should,not-run)`, cancelled only that cell, then skipped the ask and
  checked `/facts`. The user confirmed the cell was cancelled and its fact was
  absent. **Queued cancellation passed.**
- Cancelling a running query removed its Answer/Skip control and displayed
  “running cell cancelled”. **Running cancellation and ask-control removal
  passed.** This does not separately qualify a manufactured stale callback.
- After running cancellation, `/facts` refused before Restart. Explicit Restart
  then allowed `/facts` with no retained setup facts. The user confirmed both
  behaviors. **No implicit VM recreation and fresh-state Restart passed.**
- With a query waiting for Answer/Skip, the user invoked **Stop Notebook** and
  confirmed execution stopped, answer controls disappeared, and another cell
  refused to run until explicit Restart. **Stop while asking passed.**
- The user saved source and closed a notebook with a pending query, reopened it,
  and confirmed no old prompt/output and no previous session facts when running
  `/facts` before setup. **Close while asking and fresh reopened state passed.**
  Removed controls were observed; manufactured late-answer delivery remains
  covered only by automated fixtures.
- All forward-diagram tour cells completed, but the SVG output showed
  “Diagram refused: unsupported or unsafe SVG.” **Physical valid-diagram
  presentation failed on the original delivery.** Investigation found the
  generator includes escaped graph data in `<metadata id="expert-metadata">`,
  while the renderer's allowlist omitted `metadata`. A corrected renderer
  accepts text-only SVG metadata and refuses any nested element; physical
  revalidation is pending. Historical automated16/16 evidence applies to the
  pre-fix snapshot, not this correction.
- After updating the disposable renderer and reloading/rerunning, the user's
  screenshot shows the generated SVG: white boxes `n0: a` and `n1: b`, a downward
  arrow and the `p`/`q` relation legend. **Valid SVG presentation passed after
  the metadata correction.** Black edges/legend are poorly contrasted against
  the dark notebook background; this is a recorded readability issue, not
  universal theme qualification.
- After successfully asserting `config(before,change)`, the user set
  `wdosExpert.runtimeRoot` to the disposable `missing-runtime` path. `/facts`
  immediately failed with “Expert run refused. Check workspace trust and explicit
  runtime/domain configuration; restart a stopped session.”
  **Invalid runtime configuration refused execution.** Fresh-state recovery
  after restoring configuration remains to be checked; the visible refusal
  alone does not independently prove process teardown.
- After restoring the valid runtime path and explicitly restarting, `/facts`
  executed and the previous `config("before","change")` fact was absent.
  **Runtime configuration recovery with fresh state passed.**
- The user selected the disposable `acceptance-domain`, restarted, and confirmed
  `/facts` showed `snapshot("source","first")`. **Explicit selected-domain
  loading passed.** The tiny schema/facts/rules fixture is workspace-owned, not
  a change to bundled or personal domain inputs.
- After asserting `snapshot(session,old)`, the user saved `facts.kb` with
  `snapshot(source,second)` and ran `/facts` without manually restarting.
  The user confirmed only the new source fact appeared, with both the old source
  and session-only fact absent. **Selected-domain save invalidation/fresh
  snapshot passed.**
- **Describe Service Schema** opened a raw Markdown table, as reported by the
  user. **Offline schema-description presentation passed.** Raw Markdown is
  the command's intended text-document output, not a preview-rendering promise.
- The copied public `service-valid.grfon` produced “Selected service declaration
  validated offline.” with no error diagnostic. The user confirmed this.
  **Valid selected-service validation passed.**
- A separate `service-invalid.grfon` containing only `{` produced a visible error
  diagnostic without a success notification. The user confirmed the refusal.
  **Malformed-service diagnostic passed.**
- The stale-diagnostic edit-during-validation check could not establish an
  in-flight operation: the user saw no running indication, and the command
  currently has no progress UI. **Physical stale-result test is inconclusive,
  not passed.** The document-version check exists in production code, but that
  alone is not physical evidence of the timing boundary.
- The user refreshed Lisp tests and ran only `session-positive` through the
  Testing sidebar, reporting that it passed. **Physical test discovery and
  selected-case execution passed.** Exclusion/no-match/failed-summary behavior
  remains separate from this positive result.

## Pending

The user accepted the editor **for the time being** on2026-12-21, including the
documented mixed physical/automated scope. This is scoped interim acceptance,
not a claim that inconclusive or unobserved physical checks passed.

Physical VS Code stale-service diagnostic timing remains inconclusive; hostile
SVG and negative test-panel behaviors have supporting automation below, not
additional user-observed physical passes. Record the exact VS Code version and
retain the mixed physical/automated scope in any final sign-off.
Dark-theme diagram readability remains a recorded issue. Native acceptance and
full release/parity acceptance remain separate. The owner selected MIT for the
owner-authored editor extension; other bundled licenses/notices remain unchanged.
See the [full historical card](../../../dev/nlp/expert/documentation/archive/phase-14.md).
Native factory/page acceptance is separate.

## User-authorized automated follow-up

The user asked the agent to run the remaining checks on2026-12-21. Results below
are supporting automation, not additional user-observed VS Code passes.

- **Real Chromium renderer26/26 passed:** actual compiled forward-diagram SVG,
  local marker and escaped metadata accepted;23 hostile/malformed/bounded cases
  refused. No unsafe script executed or forbidden endpoint was requested.
  The browser network log showed only the five loopback harness requests, with
  no truncation/dropped records. Chromium reported158.0.0.0 on Linux.
  Evidence: `/tmp/opencode/expert-real-dom-40N0B8/manifest.json`.
  Production renderer43/43 injected checks also passed after the metadata fix.
- **Service/test ownership13/13 passed:** production extension callbacks with
  controlled resolver completions dropped edited/closed/cancelled stale results,
  retained trust/config cancellation, and published only current diagnostics.
  Test exclusions, empty/fully excluded selections and visible failed/cancelled
  adapter outcomes passed without a real editor or VM claim.
  Evidence: `/tmp/opencode/expert-service-ownership-FtT50l/manifest.json`.
- **Actual compiled test refusals9/9 passed:** selected-case isolation, no-match,
  failed assertion, zero-check framework/status0 receipts, missing/multiple
  summaries and removed declaration refusal.
  Evidence: `/tmp/opencode/expert-test-refusals-cGsvGe/manifest.json`.
  One fixture initially expected status0 for an empty
  suite; the framework explicitly requires a positive check count and returned
  status1. That failed outcome is retained at `/tmp/opencode/expert-editor-C1TSGA`.
  The expectation was corrected from the framework source, with an additional
  explicit status0/zero-summary fixture to independently test the adapter's
  positive-count requirement. A separate one-second outer tool deadline aborted
  an earlier launch; neither outcome is a pass or a longer VM-budget authorization.

**Final post-fix regression/delivery run:12/12 selected gates passed**, all659
frozen source inputs and runtime inventories unchanged:
`/tmp/opencode/expert-phase15-PcIb2F/manifest.json`.
Manifest SHA256: `b2bebe1fa40851ae2cb368ecab4c31c2ef2cbc5f9f62f455c2d07b1cb631e006`.
This reran the1122-check current notebook gate, editor/config/43-check renderer/
13-check extension fixtures,9 compiled refusal and13 controlled ownership checks,
36 diagram checks, offline tours,1707-file package integrity and actual delivered
editor/tour/negative-validator execution. It is a selected post-fix run, not a
rerun of the entire expanded18-gate plan or its unchanged historical catalog.

Final negative ownership evidence:
`/tmp/opencode/expert-service-ownership-YQj2mw/manifest.json`.
Final package/delivered execution:
`/tmp/opencode/expert-package-validation-wecECr/validation.json` and
`/tmp/opencode/expert-delivery-execution-aX5uJ2/manifest.json`.
All368 current non-Markdown Expert/tooling inputs matched the passed stage after
completion. Six unrelated ELIZA peer files changed during/after the run; they
were not reverted and are not qualified by the frozen delivery. Comparison:
`/tmp/opencode/expert-phase15-PcIb2F/live-comparison.json`.

Physical stale-diagnostic timing remains inconclusive even if controlled
automation passes. Unsafe-content checks ran in an isolated Chromium page, not
the actual VS Code renderer. This editor walkthrough did not execute native
Tauri/live requests; the later independently isolated native acceptance is
recorded in the [historical native report](../../../dev/nlp/expert/documentation/archive/physical-native-acceptance.md).
