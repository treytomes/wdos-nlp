# 11. Troubleshooting and limits

[Previous](10-lisp-api.md) · [Contents](README.md) · [Next](12-scope.md)

Protect source, persistent files and unsaved knowledge before resetting anything.

| Symptom | Check first |
| --- | --- |
| Raw JSON instead of notebook | Select **Open With → wdos Expert Notebook (offline)** |
| Run refused in VS Code | Workspace trust, absolute standalone Node24+ and runtime paths |
| A stopped notebook refuses another cell | Save source, then explicitly Restart; do not expect implicit recreation |
| Session open refuses | Existing owner, legacy facts/rules/OAV/schema; use a separate fresh VM |
| “No answer” | Missing premises, types, depth, threshold, time policy and visited-guard limitations |
| A ground “query” changed facts | Ground calls assert in the data dispatcher; use a transient group or Lisp query |
| Corrected schema prevents Undo | Undo revalidates old facts under current schema/rules |
| Save refuses | Existing destination, read-only home, URL/device path or unrepresentable metadata |
| Diagram has text but no image | Put `/mermaid [BASE|ALL]` alone in a code cell |
| Diagram safety refusal | Unsupported/unsafe SVG or graph bounds; no unsafe fallback |
| Dark diagram edges/legend | Recorded dark-theme contrast limitation, not lost inference data |
| `/online` refuses | CLI/VS Code are hard offline; native authority comes from an actual trusted host |
| Provider refuses before request | Explicit day, declaration, missing key/dependency or no-redirect capability |
| Old facts remain after refresh failure | Inspect selected stale leaves and attempts; do not call them newly fetched |
| Close/cleanup refuses | Preserve diagnostics, stop that owner; use a fresh Host rather than unsafe retry |

## Search limits are not negative proofs

Depth defaults to 8 in the session; depth 0 selects facts-only search.
Cycles are guarded, not generally tabled. A fully open symmetric query may miss
a reverse direction that a ground/forward query proves. Compare those views
explicitly instead of increasing budgets until a fixture passes.

Nonnumeric comparisons, unresolved arithmetic and division by zero have no
value. Unknown nested calls or variable predicates refuse; they are not stored
as fallback strings.

## Capacity is bounded

| Surface | Important limits |
| --- | --- |
| Owned session | 128 claims/rules, 64 Undo groups, 64 Ki serialized characters/state, 1 Mi/history |
| Ordinary session loop | 128 commands; 4096 retained input characters; bounded drain |
| Guided asking | 32 rounds, 3 attempts per invalid answer, 128 distinct answer rows |
| Notebook source | 128 cells; 64 KiB UTF8/cell; 128 lines/cell; 4096 scalars/line |
| Notebook controller | One active cell plus 32 queued; 1 MiB output/cell; finite VM cell/ask counts |
| Graph | 256 claims, 64 nodes, 128 edges/attributes, 262144 output characters |
| GRFON/service file | 65536 scalars/bytes, depth32; bounded groups/expansion |
| Service reply | 128 mapped rows/facts; 32 admitted facts per group |
| Provider context | 128 attempts, 64 dependency steps, 8 transport calls/acquisition |
| Native provider body | 64 KiB; declared head/idle limits 1–30 seconds |

UTF-8 bytes, Unicode scalars and serialized characters are not interchangeable
units. Additional reader, proof and host limits apply. Excess refuses rather
than silently evicting knowledge/truncating evidence or becoming a timeout-pass.
These are work/data bounds, not engine RSS or physical-latency guarantees.

## Interruption is host-specific

In wdos, configured **Host+C** (Right Ctrl+C by default) interrupts the page.
Ordinary Ctrl+C can be application Copy. The compiled debugger's actual Continue
retains suspended scopes; Abort unwinds. Choose a restart offered by that
computation, not a made-up form.

The CLI's SIGINT/cancellation is separate. Notebook running cancellation kills
its VM and discards unsaved state. Neither hard termination nor a remote issued
request promises rollback of all effects.

## Reproduce a refusal safely

1. Copy a small source/domain into a disposable workspace.
2. Record host/evaluator, explicit runtime, selected day and commands.
3. Inspect complete stdout, stderr, status and `success`/`failed` fields.
4. Keep failed outcomes and partial-file observations.
5. Do not include raw keyed URLs, credential maps or personal location.

The [maintainer guide](../../dev/nlp/expert/documentation/README.md) explains
historical audit and manual-check commands. Passing a new documentation check
does not recertify the whole inference engine or physical host.
