# Phase11 browser-driven acceptance evidence

## Result

On **2026-12-17**, the agent drove the real compiled ELIZA workbench through
OpenCode's attached browser instead of asking the user to repeat the remaining
lifecycle checks. **The initial partial-repaint interruption blocker was reproduced,
then fixed and passed four targeted retests.** Scoped practical acceptance is
complete; broader OS/Tauri/hardware qualification is not claimed.

| Group | Observed result |
| --- | --- |
| Cancel/install profile | Cancel left the registry unchanged; confirmed v1 install worked; independent ORIGINAL/VADER state was unchanged |
| Version replacement/reset | Browser field editor set version2; detached preview left v1 active; v2 install staled the old session; explicit reset adopted it |
| Revert staging | Cancel preserved the draft; confirmed revert restored the starting baseline without uninstalling v2 or resetting live sessions |
| Debugger/exit | Boundary continue/abort/exit passed. Partial-uncover continue initially failed; the corrected runtime passes four targeted retests |
| Image/reopen | Save/restore preserved staging data/shared identity, removed later names, did not install the draft or restore an active UI; reopened F4 preview and exit worked |

Additional observations:

- A real **CSS test-surface** resize from1000×630 to680×420 preserved the open
  prompt and its `I feel sadx` text.
- Clicking the page's external focus probe cancelled the pending prompt through
  the production recovery path without committing it. This matches the user's
  Tauri border-resize observation when focus recovery accompanies resizing.
- After the reproduced failure, `abort` released the workbench, restored the
  current caller's screen/line owner and preserved stage/registry/VADER data.

These are browser-renderer/VM integration tests, **not physical keyboard, Tauri
window-manager, hardware/DPR or universal native certification**. Keyboard actions
used browser tools on a verified focused canvas. Interruption used the fixture's
semantic `Machine.interrupt()` API, not an OS Ctrl+C chord.

## Isolated fixture and safety

Run from the consumer project:

```sh
node tests/eliza/host/serve-author-browser.mjs
```

Open its printed loopback URL in the attached browser. The server serves an exact
in-memory resource map, not a personal checkout/home directory. The page creates
a fresh memory VFS and actual compiled worker/canvas. There is no home init/config,
native bridge, public-service request, audio playback, persistent storage or
automatic export/download.

Files:

- `tests/eliza/host/author-browser.html`: verified focusable canvas and focus probe.
- `tests/eliza/host/author-browser.mjs`: actual display/worker, copied snapshots,
  gated finite REPL commands and long-running workbench entry.
- `tests/eliza/host/serve-author-browser.mjs`: fresh origin and bounded resource map.

The page expires after15 minutes; the server closes after20 minutes or SIGINT.
The VM-only image was `/home/browser-author.wdimg`; it was never the user's
personal image or a native filesystem file.

The fixed-surface window adapter delegates browser events/RAF/input and measures
the canvas's actual CSS rectangle. It does not inject fictitious Lisp resize
events or certify native window resizing. Finite commands wait for stable line
ownership after resize. Long-running UI is not subject to the finite-command
watchdog.

The first fixture attempt exposed those two harness limitations and expired.
The recorded lifecycle results were rerun against the corrected fixture on a
new origin; the earlier harness failures are not workbench regressions.

## Recorded environment

- Browser user agent: `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36
  (KHTML, like Gecko) Chrome/152.0.7977.167 Safari/537.36`.
- Cross-origin isolated: **true**; devicePixelRatio: **1**.
- Main CSS surface: **1000×630**, **125×52** text cells.
- Resized CSS surface: **680×420**, **85×35** text cells.
- Consumer base commit: `e21bd09`, with uncommitted Phase11 implementation and
  browser fixtures. wdos also contained ongoing uncommitted work.

SHA-256 values measured from the resources actually served to that browser:

| Resource | SHA-256 |
| --- | --- |
| Source/library/data bundle | `1a210a8ffa7221dd71c4564f5a9a9ec6c7dbbf71e1874919b9f7566f7fb5b959` |
| Compiled runtime | `ac473cbbf1661ef11d79320d32ef4734c15090f6a46676b2fa336dcdfe11bbc8` |
| Compiled compiler | `8719ccb178b37dafc2a5c2356b3d0a7b8b830398edcd3d137bf05ca59e1c53ae` |

## Initial interruption blocker (now resolved)

1. Launch the workbench and open F6's installation confirmation.
2. Cancel with Escape.
3. Target the repair window where `Install cancelled` is acknowledged, the old
   modal is still visible and `waitingForFrame` is false.
4. Interrupt the VM; the normal debugger opens.
5. Continue.

Observed:

```text
error: console-write-at!: invalid path or name: /dev/console
restarts: [0] abort
```

The resumed application did not return to its frame wait. A screenshot was
captured in the browser tool output. Subsequent abort returned to the idle REPL:
screen scope false, input selection0, reserved top0, restored caller marker,
unchanged staged data and unchanged independent VADER accumulator.

## Correction and targeted retest

The defect was shared linear-memory staging, not an invalid path or lost
descriptor: the fuel interrupt could suspend a console request's byte-staging/
reply-copy loop at32768; debugger colors/input-mode controls reused that scratch
window. `%break` now saves/restores its3072 bytes around reporting and restart
unwinding. Interrupt-style recovery happens inside the same protection.
No fd reset, replay, swallowed refusal, new ABI or enlarged budget is involved.

The opt-in Node worker fixture stages deterministic bytes in the actual runtime
memory before a typed module. The debugger initially overwrote the prefix
(`firstMismatch:0`, prefix beginning `1,0,0,0`); after correction all3072 bytes
survive continuation (`firstMismatch:-1`). The production worker is unchanged.

Four actual-browser retests used the same partial-repair condition: cancellation
acknowledged, old modal visible, frame wait false. Each reached the debugger,
continued to a valid application frame, exited to the line owner and restored
`RETEST PRIOR SCREEN`. Assertions confirmed unchanged staging, registry and
independent VADER state. A post-continue screenshot was captured.

Fixed-build runtime SHA-256:
`2e78cb9b13d645c0f010163996c2570120b90804d681039603dc5ba4a31c9935`.
Compiler and source-bundle hashes remain those recorded above. Browser engine,
1000×630 surface and DPR1 are unchanged.

Additional validation: rebuilt compiler seed, typecheck, console44 checks,
console-ui11, prompt-presentation27, console-filtered cog-kernel47 (including
the scratch regression), ELIZA1160 checks per evaluator plus CLI/console/images,
and unchanged VADER4703 original/5832 trace checks per evaluator.

The implementation blocker is closed. Remaining user-side qualification is
limited to unobserved OS/Tauri chords/hardware/other engines, not another full
manual repetition of passing workflow groups. Browser-generated keyboard and
semantic VM interruption are not falsely labeled physical OS input.
