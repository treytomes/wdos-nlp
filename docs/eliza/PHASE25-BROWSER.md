# Phase25 browser acceptance automation

This automates the **browser DOM/canvas** portion of the acceptance card in
[VADER-ANALYSIS.md](VADER-ANALYSIS.md). It is not a claim about physical keyboard
delivery, Tauri/WebKit, monitor/DPR hardware, or human visual legibility.
No personal app, home, init file, clipboard or saved image is operated.

## Run

From the `lisp-wdos` project root:

```sh
node tests/eliza/host/serve-vader-browser.mjs
```

Open the fresh loopback URL it prints and click **Run isolated checks**. The
canvas must be in a focused browser document; input guards are not bypassed.
Reload to run again with a fresh memory VM. The page expires after15 minutes
and the server after20 minutes.

For unattended Chromium/CDP execution with an **explicit installed executable**:

```sh
node tests/eliza/run-eliza-vader-browser.mjs --browser /absolute/path/to/chromium
```

This creates a fresh browser profile and a fresh memory VM. It does not attach
to a personal browser/profile, install a browser, weaken sandbox/isolation policy
or launch Tauri. Evidence JSON and native canvas PNGs go to a fresh
`/tmp/opencode/eliza-p25-browser-evidence-*` directory; a failure is recorded
separately and exits nonzero. The supplied executable/version, browser protocol,
user agent, CSS grid/DPR and working-source/runtime/compiler hashes identify
the actual tested setup. Profile directories are fixture-owned and retained,
not a personal profile or a generic path recursively deleted by the runner.

## Actual path exercised

- Production display system, CP437 atlas, ConsoleInput, compiled worker,
  `eliza-chat-resume!`, VADER and the current EDIT-style Chat/workbench.
- Four independently authored positive/negative/mixed/no-hit messages.
- Native DOM keyboard dispatch through production input routing: Ctrl+D,
  older/newer modifiers, repeat refusal and review/collapse.
- Exact original-message/analysis association, score/history/rotation state,
  draft/caret/review preservation and explicit no-hit wording.
- Actual text-plane RGB values and native canvas captures for section and
  lexical contribution colors.
- Actual CSS canvas changes to40×18 and80×35 text cells, plus focus movement
  between a page button and canvas.
- Direct fixture Host interruption, real compiled debugger Continue/Abort,
  exit cleanup and retained-model reattachment.
- Explicit Save with UI scopes closed, then a **new worker/Host** and image
  restore/reattachment in the same fixture memory VFS, including a model saved
  before its view/workbench was ever loaded.

## Instrumentation and boundaries

The Lisp probe is **developer-only**, outside the runtime package. It copies
existing model data to one bounded JSON packet in fixture memory. It does not
wrap/reimplement the responder or scorer, read another application's input,
manufacture readiness, or change production functions.

Model inspection deliberately occurs at **closed-view REPL boundaries**:
Escape closes the view, a trusted command copies the model, then the same model
is reattached. This is not an uninterrupted single-view workload or a latency
benchmark. Native cells/canvas and keyboard actions are still production paths.
Scoring commits, history, stored message evidence and rotation are compared;
exact no-extra-call guarantees are separately covered by existing headless
fixtures, not inferred merely from those counters.

Keyboard events inside the scenario are injected DOM `KeyboardEvent`s, not
physical keys or native clipboard gestures. CSS sizes are measured from the
actual canvas, not inferred from cell metrics or multiplied by DPR. Focus
recovery uses a real document focus transition; OS minimize/sleep behavior is
not included. Debugger entry calls the production Host interruption primitive;
delivery of a physical Host+C chord remains unqualified.

The server serves an exact immutable byte map of the needed working files and
an empty directory, never a checkout root or arbitrary filesystem paths.
All conversation/image data is canned and memory-only. Source code under
`nlp/eliza` contains no test instrumentation dependency.

## What this cannot close automatically

The automated scenario can supply reproducible browser interaction/rendering
evidence. It cannot attest that a human finds the concise view legible, certify
physical Tauri chord delivery, or generalize to other engines/platforms/hardware.
Keep those items on the manual card unless the user reports a scoped pass.
Passing DOM automation must not silently mark the entire physical gate complete.

## Validation record

**2026-12-19:35 browser DOM checks passed** in the in-app Linux
Chromium152.0.7977.167 browser, DPR1, at80×35 and40×18 cells.
Fifteen native canvas captures and the full copied observations are recorded at:

```text
/tmp/opencode/eliza-p25-browser-evidence-KmcTaA/evidence.json
/tmp/opencode/eliza-p25-browser-evidence-KmcTaA/index.html
```

The report records the actual timestamp, engine, geometry, input mode and these
working-source hashes:

- Bundle: `d92a0ab586e1231e45073e6891e50df2bfd62535faf2df6404904cee9b3d9f73`
- Fixture: `85d6394044d6ece3682d7e7d903fc4295951db70d33bbbab2684ebf0d1d8c939`
- Runtime: `4ac91b6226cd65178f2abcc4d7e90049d1eb6a78bae7da3b884143d180801afb`
- Compiler: `49fa79273e84dd8d3dde02c14a8e799d42d732a056bf1188cdfb7fa808faf110`

The run used the browser fixture button, not the optional external-executable
CDP runner. No standalone system Chromium executable was installed or inferred.
The CLI runner is provided for repeatability; it is not counted as executed here.

Early attempts exposed fixture dependency/role/focus and long-evaluation issues;
none count as passing evidence. The completed scenario also found a real fresh-
worker restore defect: re-importing the UI dependency graph replaced the
canonical types of a retained chat model. `chat-model.lisp`/`chat-actions.lisp`
now preserve already-present model definitions; `chat.lisp` carries an ordinary
warm-workbench readiness flag and `workbench.lisp` avoids reloading an existing
chat view. Direct explicit state-file reload remains a deliberate operation, not
a supported way to preserve old record identity.

The isolated image regression now checks the restored readiness flag and imports
the composition/dispatcher in a fresh VM without changing retained model types;
it passed. Browser warm-UI and data-only-before-first-UI image cases both passed.
The full ELIZA regression rerun for these import changes passed in both
evaluators, including CLI, console, workbench, loading and fresh-VM image checks.
No MAD-SLIP, Expert, scoring-policy, clipboard or personal-image change is involved.

**User closure,2026-12-19:** the user confirmed that legibility is fine and
explicitly requested Phase25 be called done. Automated DOM/canvas, image and
full-regression evidence plus this human acceptance close the agreed scope.
Physical Tauri/OS key delivery and broader engines/platforms/hardware remain
deferred qualification, not observations fabricated from automation.
