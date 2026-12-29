# Phase13 native acceptance — scoped sign-off complete

Date:2026-12-21. The user approved the public Paris geocoding test and requested
stepwise tracking plus automation where possible. No credentials or IP-location
lookup are authorized. The personal Tauri application must not be used.

## Remaining-group tracker

**7/7 groups complete;0 remain.** Supporting automation does not automatically
close a physical native group.

1. Native offline/refusal and readonly-source isolation.
2. One approved public Paris request with actual source/day metadata.
3. Held reading/no repeat request, grouped Undo and online-off refusal.
4. Two native notebooks: fact and provider-authority isolation.
5. Running/queued cancellation over a deterministic loopback-only native stream.
6. Fresh Restart, close/late-answer settlement and final resource cleanup.
7. Final evidence review and scoped sign-off with the user.

## Current physical observations

The user reports “#1 passes” in the production-policy isolated fixture on
2026-12-21. Group1 is passed for this tested native host: offline/refusal,
readonly-source isolation, baseline facts and no startup/offline public HTTP.
The user subsequently reports group2 passed in the same window: the one approved
public Paris request and its source/day metadata checks passed for this native
host. The user then reports group3 PASS: held results did not repeat public HTTP,
grouped Undo preserved baseline facts and online-off acquisition was refused.
The user then reports group4 PASS: the second native notebook inherited neither
facts nor online authority, and its local facts did not leak into the first.
The user then reports group5 PASS after the loopback-only pending/cancel action:
running and queued cells were cancelled, native cancellation was issued and
active streams returned to zero without a second public request.
The user then reports group6 PASS: Restart cleared facts/online authority,
close rejected the late answer, the recovered session accepted fresh work and
all tracked sessions completed cleanup without refusal.
At this point group7 was pending; the subsequent report review and owner sign-off
below closed it.

### Copied evidence review

The user supplied the complete six-group report. All six records have `pass:true`.
Its day and source manifest exactly match the prepared production-policy fixture:

- Day: `2026-12-21`.
- Identifier: `io.github.treytomes.expertacceptance.34f040ea8e10`.
- Runtime SHA256: `5c83d34e6bd4f146d6d656e50b3f4f5e595ec059e95d207a327be7dfb0231b27`.
- Sources SHA256: `aa41d140f9b5269a7017d1f265f97eb7a64fd01c97adbb652971ba806604e250`.

The actual public result is `has-latitude("Paris",48.85341)` with
`open-meteo/geocoding 2026-12-21` metadata. The held result matches, Undo leaves
`keep("notebook","safe")`, and the second notebook starts empty. Expected
offline/readonly refusals and running/queued/closed cancellation errors remain
visible; they are successful negative checks, not silently discarded failures.
Restart starts empty/offline and fresh recovery adds a fact.

Final native counters are public attempts1, loopback pending attempts1,
cancel calls1, active streams0 and mode off. Thus no repeated public attempt
appears in the recorded walkthrough and no active stream remains.
The reported Ubuntu/Linux WebKit `tauri://localhost` host has
`crossOriginIsolated:false`, using the documented production native worker policy.

Evidence review is complete. The user answered “Yes” to scoped acceptance
on2026-12-21, closing group7. All six physical groups and final review are accepted
for this isolated Ubuntu/Tauri host and captured runtime/source manifest only.
This does not certify other platforms/hardware or clean-runtime/full release
parity, and does not authorize installation, push or publication.

## Historical first physical launch observation

The user launched the revised fixture and clicked group1, but reported no visible
UI update or running indicator. Group1 is **inconclusive/pending**, not passed.
The fixture currently disables a group button on entry but does not display
progress until completion. Startup failure versus active VM work must be
distinguished from the status text/button state before retrying or waiting longer.

The user's screenshot retained the initial “Loading copied runtime: no VM/network
request started” text and every group remained Pending. Initialization had not
reached the handler/ready-state update. This is a startup/loading failure, not a
passed or known-running group. Root cause is not yet established from native errors.

The diagnostic revision adds a trusted pre-module/native initialization error
listener, visible asset phases with bounded20second fetch cancellation, disabled
buttons until ready and explicit RUNNING status. Native identity and worker
isolation checks remain unchanged. It does not bypass Tauri or CSP checks.
Diagnostic app: `/home/trey/projects/expert-native-acceptance-22323161-diag`, unique
identifier `io.github.treytomes.expertacceptance.40b9a0050918`.
Its offline build and10 targeted Rust tests passed; one original-main-window ACL
assertion remains explicitly filtered as described below.
Real Chromium startup diagnostics passed4/4, reaching the expected non-Tauri
identity refusal with visible error/context and disabled controls. No native
identity was fabricated. Evidence:
`/tmp/opencode/expert-native-startup-browser-b5rdfU/manifest.json`.
This verifies browser asset/loading/error presentation, not native startup.

The user launched the diagnostic revision. Its visible startup error reported
actual native invoke and SharedArrayBuffer functions, but `crossOriginIsolated:false`
on `tauri://localhost/`. The fixture's strict browser-style assertion was wrong
for Linux Tauri: the frozen runtime explicitly documents WebKitGTK ignoring
COOP/COEP and provides `canRunInWorker({desktop:true})`, which still requires a
Worker and a constructible shared buffer. The corrected fixture calls that
unchanged production helper only after the production `isTauri()` identity check.
Ordinary browser isolation/refusal, private profiles and network bounds remain
unchanged; this is not a new browser-security relaxation.

Controlled tests of the frozen production helper passed6/6: strict unisolated
browser refusal, native constructible-buffer success, throwing constructor
refusal, isolated-browser success, missing Worker and missing buffer refusal.
Evidence: the diagnostic fixture's `worker-policy-validation.json`.
These are helper checks, not a fabricated native identity or physical VM result.
The production-policy revision is prepared at
`/home/trey/projects/expert-native-acceptance-22323161-worker`, unique identifier
`io.github.treytomes.expertacceptance.34f040ea8e10`; offline rebuild and10/10
targeted tests passed. The original main-window ACL assertion remains explicitly
filtered, not passed. At that pre-walkthrough point,0/7 groups were complete;
the current7/7 result and sign-off are recorded above.

## Supporting automated evidence

- The production native-host implementation with actual compiled workers and
  injected HTTP passed27/27: identity/isolation refusal, hard offline, explicit
  acquisition/no redirects, no repeated HTTP, grouped Undo, two-notebook
  isolation, readonly home, pending cancellation, recovery and close cleanup.
  Evidence: `/tmp/opencode/expert-phase13-native-host-Uq707D`.
  No actual Tauri identity, real provider response or physical window is certified.
- Independent-host preparation checks passed10/10: unique identifier, no default
  personal window, four restricted native commands, worker-isolation headers,
  bounded unique source paths, no selected credential source, private WebKit
  directory, no single-instance/filesystem registration, stripped launcher
  environment and frontend/launcher syntax. Evidence:
  `/home/trey/projects/expert-native-acceptance-22323161/static-validation.json`.

## Prepared independent host

Earlier ACL-verified fixture (superseded by the diagnostic revision above):
`/home/trey/projects/expert-native-acceptance-22323161-acl`

- Unique app identifier: `io.github.treytomes.expertacceptance.f952a7d68263`.
-223 copied VM source pairs and frozen current runtime; input hashes retained in
  `preparation.json`. The native factory/worker is the production implementation.
- Separate profile, WebKit data directory, configuration/cache/data homes; no
  single-instance plugin, personal home/init/config, filesystem/dialog/audio/
  clipboard/process bridge or installed-app association.
- Four permitted native commands: fixture arm/state, no-redirect stream and cancel.
  Production Rust HTTP helpers are copied with hashes from the explicit wdos
  source checkout; a fixture-only guard permits one keyless HTTPS Paris request.
- Group5 substitutes a launcher-selected127.0.0.1 pending endpoint; it is local
  cancellation evidence, not another public request or fake public response.
- Networking starts closed and requires the numbered online action. Online and
  local-pending request budgets are each one per app launch; no implicit retry.
- Manual-host deadline is15minutes, not a VM fuel/journal/memory-budget change.

The predecessor fixture at `/home/trey/projects/expert-native-acceptance-22323161`
passed offline compilation and3/3 gate tests. A supplemental copied production
Rust suite passed6/7; its original main-window ACL assertion failed because the
fixture deliberately grants only `expert-acceptance`, not `main`, and exposes
no whole-response HTTP command. That failure remains in `production-tests.json`
and its stdout/stderr; the original production test/source was not rewritten.
The revised fixture adds an actual generated-ACL test for the isolated window,
denied personal/other/remote windows and absence of unrelated bridge permissions.
The targeted revised run excludes only the incompatible original main-window
assertion, explicitly records this adaptation, and reruns the six production
transport tests plus four fixture tests. This is not a pass of the original suite.

Revised offline compilation passed, and the explicitly targeted unit run passed
10/10 (four fixture-gate/actual-ACL tests plus six production loopback transport
tests). One original-main-window ACL test was filtered as documented, not passed.
Evidence: the revised fixture's `build-validation.json` and `targeted-tests.stdout`.
At that earlier point the binary was prepared in `target/debug/expert-native-acceptance`
and had not been launched. The user later launched the production-policy revision;
the agent did not launch a GUI or public request. Physical failures remain failures; no
scripted assertion or screenshot automatically certifies broader OS/platform scope.
