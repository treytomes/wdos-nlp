# Phase26 automated qualification — 2026-12-21

This qualifies the existing UI,not a Chat redesign. Optional multiline editing,
new settings/profile dialogs and an owning-loop migration remain unselected.
No personal Tauri instance,home/init/config,OS clipboard or audio was operated.
The user passed all three groups of [PHASE26-ACCEPTANCE.md](PHASE26-ACCEPTANCE.md)
on Ubuntu Linux/Tauri on2026-12-21. Selected automated and physical qualification
is complete for that reported setup; build identifier,zoom and window size were
not reported and are not inferred.

## Reproduce

From `/home/trey/projects/lisp-wdos`:

```sh
node tests/eliza/run-eliza-phase26-tests.mjs
node tests/eliza/run-eliza-tests.mjs
```

The qualification runner executes eight fixtures sequentially and fails on the
first refusal/assertion. It never excludes the teacher raw-wait debugger case.
`--only NAME` is an explicit focused run,not full qualification; omitted fixtures
are printed and recorded. Names are `contracts`, `chat`, `render`, `radio-focus`,
`workbench`, `learning-recovery`, `continuation` and `loading`.

Reports go to fresh `/tmp/opencode/eliza-phase26-*` directories. Raw cell captures
include glyph integers,FG/BG RGBA,public-cell hashes,source/runtime/compiler/host
hashes,actual drawing-batch counts/bytes,full clears and bounded timing samples.
The public comparison normalizes only native null BG to transparent RGBA.

## Recorded automated evidence

The complete eight-fixture qualification run passed with **no omissions**:
`/tmp/opencode/eliza-phase26-qualification-p5rruK/summary.json`.
The subsequent focused render/continuation capture passed after adding exact
probe/host hashes; the expanded radio tests also passed. Focused runs supplement
the complete run,not replace its other six fixtures.

wdos typecheck passes. The actual compiled console-scratch continuation regression
passes,and the toolkit regression suites pass in both evaluators. These are
separate focused checks,not a claim of the entire wdos pacing suite.

The subsequent full `node tests/eliza/run-eliza-tests.mjs` run also completed
successfully,including the unexcluded teacher recovery path,new continuation
probe,both-evaluator suites,fresh images and exact71-file application packaging.
Log: `/tmp/opencode/eliza-phase26-final-full.log`. Expanded radio/metadata-only
fixture additions were subsequently verified in focused runs; no product behavior
was changed by this qualification.

Linux Node25.8.2,actual reference evaluator and actual compiled worker,recording
80×25 console. These are not physical input/GPU/CPU-latency claims.

- Cold state/compatibility contracts and CLI preserve one-effect explicit USER
  evaluation and do not import widgets/evaluator into the state-only entry.
- Ordinary,compact,20×8 tiny,10×5 undersized and zero-page excursions preserve
  retained data. Zero-page text backing is the native minimum1×1,not zero cells;
  unusable layouts hide the composer caret. Growing repairs the retained draft.
- Composer-only edits preserve every header/body/strip/separator cell and color.
  The intentionally shortened notice changed the exact baseline from202 writes
  to173; its29-cell difference is not a performance regression or a runtime fix.
- Ctrl+E/Ctrl+D,keyboard review,older-message analysis and partial/full repair
  retain exact unchanged-region public cell/color parity. Presentation never
  regenerates/re-scores/recalls. The expanded geometry excursion adds four
  projected retained entries:28 total rather than the earlier24 for that scenario.
- Ignored motion/wheel and bounded keyboard no-ops produce zero drawing batches.
  Raw input/query controls are still traffic; “zero drawing” is not “zero work.”
- Native recording-host pointer tests refuse drag-out,cancel,recovery,resize,
  unpainted reflow and eviction releases. Old evidence never substitutes the
  newest session score. Standard/explicit-legacy adapters remain separate.

Representative current render capture:
`/tmp/opencode/eliza-phase26-cells-Ux3liS/evidence.json`.

| Action | Cell writes | Full clears | Drawing batches | Payload bytes |
| --- | ---: | ---: | ---: | ---: |
| Submit positive message | 721 | 1 | 27 | 1405 |
| Composer edit | 173 | 0 | 3 | 149 |
| Ignored device events | 0 | 0 | 0 | 0 |
| Cached keyboard review | 1813 | 0 | 24 | 1237 |
| VADER detail repair | 1898 | 0 | 25 | 1350 |
| Same detail,full recovery repair | 945 | 1 | 32 | 1769 |

The full repair additionally clears2000 visible cells. The partial/full paths
agree except for the explicit recovery notice. Node key-to-first-cell **host
mutation** samples in the final capture:48 samples,min0.89ms,median1.48ms,p9510.89ms.
These include scheduler conditions and are not physical key-to-visible latency,
CPU paint time or an SLA. Per-key counts and owner-ready times are retained.

## Continuation diagnosis: current scope,not historical root cause

The independent compiled teacher probe executes six arithmetic/Continue/Abort
cycles at idle,queued-key-release and queued-recovery boundaries. It checks fresh
read ownership,retained history/draft/score,caller backing restoration and a later
fresh attach/exit. Read epochs are used as semantic completion receipts,not fixed
sleep delays. Copied traces are capped at1600 entries; no FD/scratch/runtime/fuel
change,second reader or swallowed refusal is introduced.

The passing probe at
`/tmp/opencode/eliza-phase26-continuation-NXzvBC/evidence.json` records12 interrupts,
eight actual pending-reader cancellations and zero `readGeneral` throws. Queued
events may already have resolved a reader at the other interrupt boundaries.
Cancelled promises report `raw event input cancelled`; that is expected transport
behavior,not an observed post-Continue application failure.

The production path is explicit: worker-kernel interruption of terminal event
control calls `Host.cancelConsoleEventRead`,cancels the owner/removes matching
in-flight requests,and wakes the worker with `busy` while its interrupt flag is
set. Terminal control also maps rejected/concurrent raw reads to `busy`.
This identifies the status boundary but does **not** establish why the historical
teacher debugger-arithmetic/Continue run later reported `input-read-event: busy`.
Current finite passes and the scratch regression are not proof of its root cause.
That historical-cause gate remains open; the new receipts make a recurrence useful
to diagnose rather than permission to silently retry or suppress it.

The final hash-identified capture is
`/tmp/opencode/eliza-phase26-continuation-DYDMr9/evidence.json`. The eight-fixture
run also passed the original teacher debugger arithmetic/Continue/Abort case,
selected-radio continuation and one-effect explicit `=` frame-wait recovery;
no recovery exclusion was used. Expanded radio checks additionally passed
disabled Choose,repeat navigation,40×12 clipped End selection and drag-out release
with final zero-history/trace and retained-draft assertions.

## Isolated Chromium observation

In-app Chromium158 on Linux,DPR1,837×977 drawable CSS pixels,104×81 logical cells,
fresh loopback origin with COOP/COEP and memory-only VFS. The fixture uses the real
canvas/atlas/compiled worker and no personal app backend. Reproduce with:

```sh
node tests/eliza/serve-eliza-phase26.mjs
```

The server prints a random-origin `/phase26.html` URL and expires after20 minutes;
the VM expires after15. `phase26.start()` explicitly starts a fresh BASELINE view.
The server snapshots fixture/source bytes at startup: restart it after editing
fixture code. The helper's bounded DOM key events are synthetic; browser-tool
Ctrl+E/D,F10,radio keys and Escape use the browser tool's input path.

Observed: positive/negative messages retain mean/count; Ctrl+E and Ctrl+D show
separate rule/wording evidence; F10 opens/closes without a turn; raw-wait Continue
retains the view and Abort restores the current caller; initial teacher choices
have no default,ArrowDown selects with0 messages,and Tab/Enter Choose makes exactly
one canonical `activity values` turn with one score. Native tool Escape exits.

Artifacts: `/tmp/opencode/eliza-phase26-browser-evidence.json` (13 observations)
and `/tmp/opencode/eliza-phase26-browser.png`. Initial fixture setup exposed missing
trace initialization and a void-return assumption in the host submission helper;
both are corrected in developer tooling,not production code. The observed page
loaded the trace explicitly before successful UI checks.

Limits: a synthetic DOM older-message pointer attempt did not activate review;
it does not qualify physical Chromium pointer routing. A renderer trace returned
zero events,so it supplies **no** CPU/latency conclusion. No hardware/IME/Tauri
certification follows from this browser observation or a screenshot.

## Remaining gates

- The short human card passed on Ubuntu Linux/Tauri: physical pointer/held
  gestures,resize/focus,legibility/responsiveness and real Host+C delivery.
  No further mandatory physical check remains for this selected scope.
- Historical intermittent continuation cause is unresolved unless reproduced
  and explained; retain normal refusals and the diagnostic receipts.
- Numerical physical latency/CPU/GPU and broader platform/hardware measurements
  are separate,not inferred from Node mutation timings or an empty trace.

No optional editor/dialog/loop feature is needed to deliver this qualification.
