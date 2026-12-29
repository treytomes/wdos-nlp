# Phase 12 — isolated compiled-Tauri acceptance (scoped complete)

This records the tested scoped profile and remains a reusable manual card,
**not broader platform or numerical-latency certification**.
See [final sign-off](phase-12-signoff.md) for verified automated gates and source
boundaries. Do not launch the personal app or
reuse its mounted home/session. Use an independently isolated Tauri identity,
data directory and single-instance boundary, or have the user provide that
environment. No agent has automatically launched Tauri for these checks.

## Redirect-policy fix — implemented, rebuilt-app acceptance pending

On2026-12-19 a source audit found the native shared HTTP client uses reqwest's
default follow policy, while the Expert adapter checks only the original URL.
At the time of the audit there was no per-request native no-redirect option.
Thus none of the passing public/keyed workflow tests proves redirected-destination
containment. This is a source-established policy gap, not evidence of key exposure.
The user authorized an opt-in native capability. It is now implemented as device
`redirect error`, a capable-transport marker, separate native whole/stream
no-redirect commands and a non-following client. Expert always selects it.
The five native loopback tests prove redirect target non-contact (same and cross
origin), preserved default following, direct success, and stream failure cleanup.
Network/manual tests and six actual-VM Expert integration cases pass.
Old transports/backend builds refuse without ordinary-command fallback.
Rebuild the isolated Tauri app and page together before repeating live checks.
An initial implementation omitted the two new commands from `src-tauri/build.rs`
and the main-window capability, so compiled client tests passed while real IPC
body opens were refused. Both permission registrations are now added, with a
regression check matching handlers/manifest/grants and a successful native rebuild.
An additional Rust test resolves the actual generated Tauri authority: both
commands are allowed for the local main window and denied for other windows and
remote origins, without launching a webview. All six redirect/permission tests pass.
Fully quit/relaunch the rebuilt native application; page reload or Lisp reboot
does not update that table. The user's generic `/dev/net/.../body` failure was
not a passing redirect result.
Do not widen the allowlist or rely on a late final-URL check. Existing user-reported
live passes predate this change; the later46-check screenshot below provides
rebuilt-app loopback redirect/fault/timeout acceptance for that specific run.

## Controlled loopback acceptance (new build required)

Run the fixture on the same computer as the isolated Tauri VM:

```sh
node dev/nlp/expert/network-fixture.mjs
```

It binds two ephemeral IPv4 loopback ports and prints a fresh `FIXTURE_BASE`.
The capability-scoped routes expire after20 minutes. No public host, credential
file or personal app is contacted; the server writes no file. Stop with Ctrl+C.
The primary/cross-origin target counters make redirect containment observable.

In the rebuilt compiled Tauri VM, with the previous test session closed:

```lisp
(require "/home/nlp/expert/examples/provider-network-acceptance.lisp")
(expert-provider-network-acceptance! #t "FIXTURE_BASE_FROM_SERVER" (current-output-port))
```

This automates46 checks: all five redirect statuses to same/cross-origin targets
without target contact; ordinary following as a positive control; HTTP/invalid
JSON/65537-byte refusal; one-second head/body-idle limits; accepted closure,
subsequent good requests and preservation/cleanup of an unrelated authored fact.
It positively verifies the fixture/new redirect-aware native path first, so an
old backend or an unavailable server cannot make negative tests falsely pass.
It uses the low-level device's existing head/idle settings, not a new exact
total-stop guarantee. Keep the VM visible; reported elapsed times are coarse
VM clock observations with500..8000ms bounds, not numerical latency certification.
Expected final messages include:

```text
Native network acceptance: 46 checks passed; loopback only.
Observed timeout milliseconds: head=... body=....
Cleanup complete; physical Host+C pending-request tests remain separate.
```

`check-phase12-network-fixture.mjs` passes through a compiled VM with a
redirect-aware injected Node bridge and real loopback requests. Its46 checks,
zero remaining device handles/connections and owner cleanup are verified.
This is not the real Tauri bridge or physical acceptance.

The user's rebuilt-app run passed the redirect/fault stages and reached the
body-idle check, which failed because the native stream's typed timeout was
discarded by the device body pump (`-7` instead of `-8`). A focused regression
reproduced that mismatch. The body path now preserves the same timeout category
as the head path, while retaining buffered bytes and refusing terminal failure
as EOF. Other failures remain invalid. The injected bridge now models transport
head/idle deadlines too, rather than letting a device-only timer hide this issue.
The46-check model and four pending-request cases pass with those stricter models.
The updated bundled page must be rebuilt/reopened and the real Tauri suite rerun;
the earlier partial run is not a full acceptance pass.
The seventh native regression receives a partial response over real loopback
TCP, verifies a `timed_out: true` failed event with no end event, and observes
connection closure while allowing asynchronous cleanup to run. All seven
native tests and the network/manual checks pass; this is not a rebuilt-window
46-check acceptance result.
On2026-12-20 the user supplied a screenshot of the rebuilt isolated Tauri VM
reporting all46 checks passed, cleanup complete, and observed head/body timeout
values of1013ms each. This accepts the controlled loopback redirect/fault/
timeout/recovery and authored-state cleanup scope for that run. Those are coarse
VM observations, not universal numerical latency or broader platform certification.
The four physical pending-request Host+C cases remain separate.

### Genuinely pending provider requests

Load the pending runner, then run each head/body + Continue/Abort combination:

```lisp
(require "/home/nlp/expert/examples/provider-network-pending.lisp")
(expert-provider-network-pending! #t "FIXTURE_BASE_FROM_SERVER" "2026-12-20" "head" "continue" (current-output-port))
```

When it is waiting (for body, after the “headers accepted” message), use the
physical configured Host+C chord. At the actual break prompt evaluate:

```lisp
(expert-provider-fixture-continue!)
```

The helper verifies exactly one genuinely pending server request in the expected
phase and a busy owned provider, releases the response, then invokes the actual
Continue restart. No keyboard event is synthesized. All checks/cleanup are automatic:

```text
Native pending head continue: 23 checks passed; loopback only.
```

Repeat with `"head" "abort"`, `"body" "continue"` and `"body" "abort"`. For Abort,
after physical Host+C evaluate `(expert-provider-fixture-abort!)`. It verifies
the pending state and invokes the original computation's Abort restart, not the
inner helper datum's Abort. Do not substitute plain Abort: it would skip the
pending-state verification. Each branch checks accepted body closure/cancellation,
busy restoration, source/admission or non-admission, explicit transient-attempt
cleanup, authored baseline/history preservation, session cleanup, server activity
and a fresh successful request. Choose promptly: native waits are bounded30 seconds.
A close refusal visibly fails and latches the fixture off until a fresh Host.

The trusted test opener maps one virtual approved request to the exact loopback
fixture; production allowlists/declarations are not widened. The acquisition,
native device and cleanup code are production paths. This qualifies pending
head/body waits, unlike the earlier intentional post-header debugger checkpoint.

`check-phase12-network-pending.mjs` passes all four cases/92 checks in a real
interactive compiled worker, production console and loopback Node bridge.
It waits for an actual unsettled Host open/read before invoking Host interruption;
printed “waiting” text is not readiness. The helpers verify remote pending state.
No physical key or Tauri window is used. Real rebuilt-Tauri results remain pending.
On2026-12-20 the user reported the native `"head" "continue"` case passing after
the requested physical Host+C and verification/release helper. This accepts its
23 pending-head Continue/admission/undo/cleanup checks for that run. The user
subsequently reported the23-check physical pending-head Abort case passing too,
including cancellation and owned cleanup.
The user then reported the23-check physical pending-body Continue case passing,
including resumed admission/undo and closure, followed by the23-check physical
pending-body Abort case. All four physical pending head/body Continue/Abort cases
are now user-reported passing in the rebuilt isolated Tauri VM (92 checks).
This accepts their scoped pending-state verification, interruption, branch behavior,
closure/cancellation, busy restoration and owned cleanup for those runs.
It does not extend acceptance to unrelated general/raw input or other platforms.
The user subsequently reported the final combined public smoke rerun passing on
the no-redirect build:30 public-geocoding,36 forecast and26 keyed-geocode checks,
each with cleanup. This closes the requested rebuilt-app live profile scope.
No key value was disclosed. Final automated qualification/registration and scoped
completion bookkeeping remain; universal platform or numerical-latency claims do not.

## Automated public-geocoding subset

After confirming an isolated compiled Tauri VM and closing earlier test sessions:

```lisp
(require "/home/nlp/expert/examples/provider-native-acceptance.lisp")
(expert-provider-native-acceptance! #t "2026-12-19" (current-output-port))
```

Pass the actual explicitly selected source day, not an automatically guessed clock.
Import is quiet. The call runs30 checks: a dummy local identity, absent-key refusal
before transmission, public Paris geocoding with positive France confirmation,
coordinate bounds/source/day/confidence, repeat suppression, grouped undo,
reacquisition and owned-session cleanup. It sends two public geocoding requests
to Open-Meteo, reads no `.env`, sends no API key, performs no IP-location lookup,
and writes no file. It refuses an existing Expert owner/KB rather than taking over.

Expected final lines:

```text
Native provider acceptance: 30 checks passed; live public geocoding.
Cleanup complete; timeout/redirect and debugger Continue/Abort remain separate.
```

The user confirmed a separately isolated compiled Tauri environment and reported
this30-check live public-geocoding run passing on2026-12-19. This accepts the
public Paris geocoding, repeat/undo/reacquisition and owned cleanup subset for
that run. It does not establish native timing, redirect behavior, debugger
Continue/Abort, key-bearing geocode, live forecasting or broader platform parity.

The optional injected adapter is developer instrumentation, always prints
“not live evidence”, and was validated in both actual evaluators, including
repeated calls, host refusal and network-failure cleanup. No agent ran real
Tauri networking. The user-reported live subset does not replace the remaining
timeout/redirect/debugger, key-bearing or forecast checks below.

## Automated public-forecast subset

In the same isolated compiled Tauri VM, after the previous program cleaned up:

```lisp
(require "/home/nlp/expert/examples/provider-native-forecast.lisp")
(expert-provider-native-forecast! #t "2026-12-19" (current-output-port))
```

Use the explicitly selected current source day. This finite36-check runner plans
three HTTP requests: Paris geocoding with France confirmation, then separate
temperature and precipitation requests for24 hours each. It validates coordinates,
24 finite readings per variable, celsius/mm unit claims, calendar windows and
source/day/confidence, declared series/hours selection, repeats without HTTP,
individual grouped undo and preservation of its authored name/country baseline.
It cleans up only its acquired session, refuses an existing owner/KB, reads no
credential file, performs no IP-location lookup and writes no file.
Predictions are model output; the checks do not certify forecast accuracy.

Expected final lines:

```text
Native forecast acceptance: 36 checks passed; live public forecast.
Cleanup complete; forecast accuracy and timeout/redirect/debugger checks are not certified.
```

Both actual evaluators pass the injected24-row model twice, quiet import,
unsupported-host refusal and cleanup after partial geocoding/forecast failure.
Those checks perform no live HTTP. On2026-12-19 the user reported the36-check
live forecast run passing in the separately isolated compiled Tauri VM.
This accepts the public Paris temperature/precipitation acquisition, metadata,
repeat/grouped undo and cleanup subset for that run. It is not measured forecast
accuracy, native timing/redirect behavior or debugger Continue/Abort acceptance.
The earlier30-check public-geocoding acceptance stays a separate result.

## Controlled debugger Continue/Abort with an owned response body

In the isolated compiled Tauri VM, with earlier test sessions closed:

```lisp
(require "/home/nlp/expert/examples/provider-native-debugger.lisp")
(expert-provider-native-debugger! #t "2026-12-19" "continue" (current-output-port))
```

The program opens one public Paris geocoding response, then deliberately raises
`Intentional provider response-body checkpoint` while it owns the unread body.
This error is expected. At the actual break prompt, choose **`continue` by name**,
not `(continue)`. The program decodes/validates/adopts one answer, checks metadata,
undoes it, closes its body/session and automatically reports:

```text
Native debugger continue: 17 checks passed; live response body.
```

At the ordinary prompt, run:

```lisp
(expert-provider-native-debugger! #t "2026-12-19" "abort" (current-output-port))
```

At the intentional break prompt choose **`abort` by name**, not `(abort)`.
The unwind closes the response/session without admission and automatically reports:

```text
Native debugger abort: 17 checks passed; live response body.
```

Only the two debugger choices are manual. Other checks and cleanup are automatic.
Choose promptly; this is not a measured timeout test. Neither run reads credentials,
performs an IP-location lookup or writes a file. A close refusal is visible,
fails acceptance and latches the fixture off until a fresh Host; it never retries
the refused descriptor. An existing session/KB is refused without takeover.

This is controlled **explicit endpoint staging outside provider guards**, not
Host+C during a pending `expert-provider-acquire!` call. It does not certify
physical chord delivery, a blocked network head/body read, general/raw input
recovery, native timing or redirects. The public response headers have completed
before the deliberate checkpoint; no total-time assertion includes the human pause.
On2026-12-19 the user reported both17-check Continue and Abort runs passing in
the separately isolated compiled Tauri VM. This accepts the controlled live
response-body staging/admission/undo/closure and unwind/session-cleanup subset.
It does not accept physical Host+C, interruption of a pending network read,
general/raw input recovery, native timing or redirects.

`check-phase12-native-debugger.mjs` uses a genuine interactive compiled worker,
TextDisplay and production console input, with injected binary response files.
Four actual nested debugger Continue/Abort runs pass68 checks, repeated ownership
cleanup, foreign-owner preservation and malformed-body failure closure.
No live HTTP or Tauri launch occurs in that developer check. The noninteractive
transcript harness deliberately disables the debugger and cannot qualify this test.

## Automated key-bearing GEOCODE subset

The user confirmed that `GEOCODE_MAPS_API_KEY` is available in the isolated VM's
explicitly selected `/home/.env`. Never copy or paste its value into a transcript.
Run only in that isolated compiled Tauri VM after earlier session cleanup:

```lisp
(require "/home/nlp/expert/examples/provider-native-geocode.lisp")
(expert-provider-native-geocode! #t "2026-12-19" "/home/.env" (current-output-port))
```

Use the explicit current source day. The finite26-check runner first proves
absent-key refusal without transmission, then makes two key-bearing public Eiffel
Tower searches through the production native transport. It checks positive France
confirmation, landmark coordinate bounds, source/day/confidence, displayable-URL
redaction, absence of the actual key from exported attempts and claims, repeat
suppression, grouped undo, reacquisition and owned-session cleanup. The `.env`
reader selects only GEOCODE; CARTO/other entries are ignored. No IP-location lookup
or file write occurs. Never print the credential thunk, raw request, `.env` contents
or failure transcript containing any secret. Credential-bearing contexts are
transient; no image-safe or zero-memory-residue claim is made.

Expected final lines:

```text
Native keyed geocode acceptance: 26 checks passed; live public landmark.
Cleanup complete; no credential or request URL was printed.
```

Both actual evaluators pass repeated injected models with dummy keys, redaction,
unsupported-host refusal before credential-file access, and HTTP-failure cleanup.
No agent read the supplied key or performed live HTTP for these checks.
On2026-12-19 the user reported the26-check key-bearing run passing in the
separately isolated compiled Tauri VM. This accepts the public Eiffel Tower
credential handoff, absent-key preflight, keyed admission/redaction, repeat,
grouped undo/reacquisition and cleanup subset for that run. No key value was
provided to the agent or recorded here. Native timing, redirects, physical
Host+C/pending-network interruption and broader platform qualification remain separate.

## Setup

- Default compiled evaluator, fresh empty VM, no personal init/domain/session.
- Mount only a disposable copy of `nlp/expert` and an explicitly authorized
  credential file containing only the GEOCODE variable; do not copy the whole home
  or the CARTO key. Protect the file and never put its value in a transcript.
- Require `services/cli.lisp`; invoke `expert-provider-main` with explicit
  `--providers`, `--credentials`, `--day` and optionally a dummy
  `--current-user acceptance-user`. Supply the trusted hook
  `((compiled-tauri . #t))` only in the actual compiled-Tauri host.
- Begin offline. Do not enable live IP-location without the user's consent;
  it exposes the app's public network address to ipwho.is and produces approximate
  network-location facts, not a GPS fix.

## Observe

1. Import and `/providers` are quiet with respect to HTTP. `/online on` explicitly
   enables acquisition; `/online off` stops subsequent calls. Hard offline refuses
   enabling, including when credentials exist.
2. With the dummy user, `has-user-name(session,?n)` uses the local callback,
   creates one history group, and `/undo` removes it. It must not execute MiniScript.
3. Public-landmark geocode latitude/longitude: HTTP status is checked, the key
   never appears in `/attempts`, errors or saved facts, and the reply is one group.
   Undo permits a new originating request. Missing key refuses before sending.
4. A named city with held country must reject a disagreeing or missing city/
   country confirmation, rather than forecasting for a namesake.
5. Forecast requests acquire coordinates first, send only declared parameters,
   and retain units, time windows and precipitation confidence. Repeat questions
   reuse fresh facts; advancing the explicit source day permits refresh.
6. Unavailable network/service refusal falls through to another capability or
   the same reader. Old data is labeled only when actually used by the answer.
7. Host+C during head/body waiting enters the actual debugger; Abort unwinds the
   response, input owner and provider busy flag. Record Continue separately.
   Close/network failures must remain visible; do not retry unsafe descriptors.
8. If separately approved, `/where` prints only session location, that place's
   facts and session UTC offset as `.kb` text. It must not create a file itself.

Record host/runtime identity, selected day, observed status, cleanup and any
failure. Do not record raw keyed URLs, keys, personal location or whole responses.
Native redirect/timeout behavior and physical cancellation are separate from
the passing Node HTTP and injected-transport checks.
