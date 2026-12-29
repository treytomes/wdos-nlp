# Phase 12 — implementation and scoped acceptance

Phase12 is **complete within the recorded legacy/singleton provider and tested
isolated Tauri scope**. See [final sign-off](phase-12-signoff.md) for11921/11921
checks/cases, the17-validator source-free gate and human acceptance.
The qualified candidate excludes the separate context-system changes in the
current tree. Completion and owned contexts were committed as `4da2674`;
a clean release and wider live/platform coverage remain separate.
The history below records incremental development and earlier gates.

## Sources and adaptations

`services/providers/` contains exact owner-authorized copies of four documents
from `~/.local/share/HyperSpace/expert/services`:

| Document | SHA-256 |
| --- | --- |
| current-user | `476e361cb0bd31d37276185ce54d2c39fcf96319570777a30aac90855efcfcec` |
| geocode | `f6ef69d3ee06b455870ea53b4a4f1f5ffd4228e3f215ff3f3b5570c50494bb58` |
| ipwhois | `e70ff3753e709edc36fccfd7d0627eaddffe50029a2f076be52badbf3178e12d` |
| openmeteo | `508774c4359df16e0ce62365c47641587c187ea744fd415ca11b57c1b2c45576` |

IP/location and Open-Meteo match the original pinned documents. HyperSpace's
geocode omits the extra `has-name` fact line; Phase 11's original remains intact.
The current-user document carries MiniScript. The adapter accepts **only its
exact known script**, removes it before resolution, and routes `LOCAL` to an
explicit trusted current-user callback. It never evaluates declaration code,
reads `HS_CURRENT_USER` automatically, or grants arbitrary local endpoints.
CARTO map images are deferred by the user's explicit decision.

## APIs

Require `services/providers.lisp` for offline/injected acquisition.

- `expert-provider-declaration raw` adapts/validates one document.
- `expert-provider-discover folder` explicitly reads the four-document folder,
  sorting filenames and validating all documents before returning a vector.
- `expert-provider-registry declarations` returns copied capabilities ordered
  by document, sorted endpoint name, then `provides` order.
- `expert-provider-fitting registry '(subject predicate object)` matches
  unknown variable slots; an `about` variable can bind a known subject.
- `expert-provider-request cap claims subject stamp fresh?` fills only
  declared fields, reporting missing dependencies and actually selected claims.
- `expert-provider-open session declarations transport credential-thunk stamp online?`
  constructs an explicitly owned context. The transport receives prepared data
  and a timeout; it returns a map with `ok`, `status`, and parsed `json`.
- `expert-provider-acquire! context goal` resolves dependencies before returning
  unanswered; it never starts a question reader or runs forward inference.
- `expert-provider-attempts context` returns copied request identities, statuses,
  and categorical failure messages. No raw network error or keyed URL is returned.
- `expert-provider-undo! context` undoes one existing history group and forgets
  its originating attempt. Ordinary session undo is also reconciled at the
  next context check.
- `expert-provider-forget! context` explicitly clears attempts, not facts.
- `expert-provider-set-online! context flag` cannot override hard offline;
  `expert-provider-set-day! context day` advances an explicitly trusted day
  and forgets the previous day's attempts.

`services/online.lisp` adds `expert-provider-dispatch!`, `expert-provider-run!`,
and `expert-provider-question!`, an optional wrapper around the unchanged
offline entry. `/online`, `/providers`, `/attempts`, `/forget-attempts`, `/undo`
and `/where` share the original command reader. Missing prerequisites are offered
to declared providers before the reader is asked. All calls for one question
share one dependency/call budget. Successful ordinary queries still use actual
inference. Final stale notes identify selected proof leaves, not unrelated facts.

`expert-provider-where! context output` is a finite location-to-`.kb` report:
it prints the selected session location, facts about that place and session UTC
offset. It opens no output file, asks no question, and does not claim GPS.

Contexts clear attempts on schema/rule/settings changes and track the actual
history chain. Configuration changes during a transport callback refuse that
reply before admission. Callback changes are not rolled back.

`services/cli.lisp` is a separate guarded entry. `expert-provider-main` adds
explicit `--providers`, `--credentials`, `--current-user`, `--day` and `--online`
to the original application flags. No discovery or credential lookup happens
without selected arguments or trusted hooks. `--offline` is hard policy.
A plain CLI has no remote backend; `--online` cannot manufacture one.
Local current-user can be supplied explicitly. Network-capable hosts inject
`compiled-tauri` or a transport and an explicit day; active acquisition is never
labeled with a guessed clock.

Bounds: 32 documents, 256 capabilities, 128 attempts/context, 64 dependency
steps and eight transport calls/acquisition; declared timeouts are 1–30 seconds.
Provider-aware questions share these bounds across all their acquisition rounds.
Cycles refuse. First success stops later providers; failures fall through.
Offline contexts contact neither local nor remote transports.

Source-free typed facts take priority when filling requests. Today's readings
precede old readings; missing fields can be acquired through other declared
capabilities. When refresh cannot answer, old facts may answer with copied
stale-claim notes. Same-claim refresh uses existing source-aware admission and
undo; different evidence remains distinct. Each reply retains the existing
**32-fact atomic-preflight limit**, one history group, annotations, units, and
authored authority. Callback side effects are not rolled back.

Online geocode rebinding adds a positive city/country confirmation requirement:
if the session holds one, a missing or disagreeing reply field refuses the
whole answer. Case/spacing normalization uses the existing mapper. This is
intentionally stricter than Phase 11's reference mapper, which permits missing
confirmation fields; it prevents silently using namesakes.

## Credentials and supported transport

`services/credentials.lisp` provides
`(expert-provider-env-credentials "/home/.env")`, returning a credential thunk
for an **explicitly selected mounted file**, not a printed map. It recognizes
only `GEOCODE_MAPS_API_KEY`, ignores CARTO/other entries, and never evaluates
shell expressions. Absent keys refuse geocode preparation before transport.
Do not print the thunk's result or save a session image retaining credentials.
Credential-bearing contexts are transient usage data, **not image-safe storage**.

`services/net-transport.lisp` supplies
`(expert-provider-net-transport compiled-tauri? current-user)`.
The supported selection must be made by the trusted caller, not by a declaration.
False refuses remote acquisition visibly. True uses the documented `/dev/net`
connection protocol with bounded64-KiB binary bodies, strict UTF-8/JSON,
checked HTTP status and unwind closure. The public `net-request/binary` helper
sets a head deadline but leaves the default five-minute body idle timeout;
the adapter therefore explicitly sets both `timeout` and `idle` to1–30 seconds
(manual13, “The underlying files”). An observed total deadline is checked before
and after each body read. A blocked native read can overrun that deadline until
the idle bound fires; this is not a measured exact stop-time guarantee.
URL controls/fragments refuse before opening the device. A refused body/control
close latches the transport off until a fresh Host, without unsafe descriptor retry.
Only reference service origins are allowed; network errors are sanitized because
the underlying net error can include the secret URL.
This allowlist checks only the initial URL. A subsequent source audit found that
the shared Tauri `reqwest::Client` uses its default redirect policy (up to ten
redirects); the device at that time had no provider-selected no-redirect option.
The passing live keyed tests do not prove that property, and no key exposure was
observed. Do not treat a post-response URL check as prevention: it would be too late.
The opt-in implementation now adds device `redirect error`, separate native
no-redirect request/stream commands and a dedicated non-following client.
Expert's opener always selects that mode. Ordinary `net` stays `'follow` unless
explicitly parameterized. Trusted transports must advertise refusal support;
old transports reject the control before HTTP, and old native backends reject
the new commands without fallback. The page and native app must be rebuilt together.
Five Rust loopback tests prove same/cross-origin target non-contact for all five
redirect statuses, normal following/direct success, and stream failure cleanup.
The network/manual checks and six actual-VM Expert cases pass; no rebuilt Tauri
physical redirect acceptance has yet been reported.
The real-window body-open failure exposed an omitted Tauri IPC permission
registration: the new handlers were missing from the build manifest and main
capability. Both are now registered, and a regression check covers handler/
manifest/grant agreement. Native client tests alone did not exercise that gate.
The additional generated-authority Rust test verifies local-main access and
denial for other windows/remote origins; all six redirect/permission tests pass.
The rebuilt application must be fully restarted before the live fixture rerun.
The native device's timeout/redirect/cancellation behavior still needs actual
compiled-Tauri acceptance; this adapter is not a new native network implementation.
Browser/CLI cannot become network-capable by selecting this flag.
The `previous-runs` and `single-runs` declarations use their own exact HTTPS
origins. Both transport allowlists now include those two declared hosts; they
do not trust arbitrary subdomains or allow credentials to be sent there.

`dev/nlp/expert/provider-host.mjs` is a separate, explicitly invoked maintainer
HTTP adapter. Its `.env` reader accepts only a bounded non-symlink regular file;
requests have an absolute timeout, a 64-KiB strict UTF-8/JSON body limit,
an origin allowlist and redirects disabled. Explicit AbortSignals cancel pending
head/body work; body cancellation does not accept a partial JSON reply.
It is **not a CLI capability bypass
inside wdos**, nor evidence that Tauri networking was exercised.

## Evidence and remaining gates

### One-command canned acceptance inside the VM

After closing the previous test session, run:

```lisp
(run-file "/home/nlp/expert/examples/provider-acceptance.lisp")
```

This finite guarded example automates56 checks: offline refusal, acquisition and
repeat suppression, exact weather units/time windows/precipitation confidence,
whole-answer undo, invalid-reply atomic refusal, attempt forgetting, same-claim
day refresh, refresh undo and selected stale fallback. It reads only the packaged
canned fixtures and declarations, uses injected callbacks, never reads `.env`,
opens no network device, and writes no file. Sources remain explicitly
`fixture-ipwhois` and `fixture-openmeteo`; dates are fixed fixture dates.
It refuses an already-owned/nonempty Expert KB rather than resetting or closing
the caller's session. Its own acquired session closes on completion/error.
Success requires both final lines:

```text
Phase12 canned acceptance: 56 checks passed; no live HTTP.
Cleanup complete; live Tauri networking remains untested.
```

`check-phase12-vm-acceptance.mjs` passes repeated execution in both actual
evaluators, malformed-fixture cleanup, foreign-owner/data preservation, and an
isolated compiled CLI run. These are automated VM observations, not execution
in the user's physical Tauri window. The earlier full catalogs precede this
additional example; no new full-catalog qualification is claimed.
The user subsequently reported that the one-command56-check program passed in
their compiled Tauri VM. This confirms the canned in-VM acceptance for that run,
not live transport, native timeout/redirect behavior or debugger interruption.
The all24-endpoint/binary-port suites remain separate developer checks, and
live HTTP/native redirects/Continue/Abort still require isolated acceptance.

`examples/provider-native-acceptance.lisp` supplies a separate explicit30-check
live public-geocoding subset for an isolated compiled Tauri VM. It uses no key,
credential file or IP-location lookup and requires the caller's trusted host
selection and explicit day. The injected model passes in both evaluators,
including repeated execution and network-failure cleanup; that is not real HTTP
evidence. On2026-12-19 the user confirmed the separately isolated compiled Tauri
environment and reported the30-check public-geocoding run passing. This is scoped
live acceptance, not timeout/redirect/debugger/key-bearing/forecast certification.
See [the native card](phase-12-tauri-acceptance.md) for the user command
and the still-separate redirect/timeout/Continue/Abort/key-bearing checks.
`examples/provider-native-forecast.lisp` adds a separate finite36-check public
Paris geocode/24-hour temperature/precipitation workflow, with three planned
credential-free HTTP requests, repeat suppression, grouped undo and cleanup.
The injected model passes twice in both actual evaluators and cleans up after
partial acquisition failure. On2026-12-19 the user reported the36-check live
forecast run passing in their separately isolated compiled Tauri VM.
This is scoped public forecasting/metadata/repeat/undo/cleanup acceptance,
not forecast accuracy or native timing/redirect/debugger certification.
`examples/provider-native-debugger.lisp` adds a controlled response-body checkpoint
with automatic17-check reports after each human-selected Continue/Abort. The
developer check uses an actual interactive compiled worker/production console:
four nested debugger runs pass68 checks, foreign-owner preservation and malformed
body closure. On2026-12-19 the user reported both17-check live Tauri Continue
and Abort runs passing in the separately isolated VM.
This stages an explicit endpoint outside provider guards after headers arrive;
it is not physical Host+C or interruption of a blocked provider/network read.
The accepted scope is controlled live-body staging/admission/undo/closure and
unwind/session cleanup, not native timing/redirect/general-input certification.
`examples/provider-native-geocode.lisp` provides a separate26-check key-bearing
public Eiffel Tower test, using only an explicitly selected local `.env` file.
It automates absent-key preflight, keyed admission/redaction/repeats/undo/
reacquisition and cleanup without printing the key/request URL or doing an
IP-location lookup. The user confirmed the GEOCODE variable is available in the
isolated VM; no agent read it for this new test. Both actual evaluators pass its
dummy-key model, host refusal and HTTP-failure cleanup. On2026-12-19 the user
reported the26-check keyed run passing in the separately isolated compiled Tauri
VM. This is scoped credential handoff/keyed admission/redaction/repeat/undo/
reacquisition/cleanup acceptance; no credential value was supplied to the agent.
Native timing/redirect/physical Host+C and pending-network interruption remain open.
See the native card for the exact scope.

The new controlled loopback fixture automates46 redirect/head-idle/body-idle/
HTTP/JSON/body-limit/recovery checks, with positive native/fixture controls and
server target/activity counters. The compiled injected-Node model passes with
zero retained handles/connections and owned cleanup. A separate pending runner
verifies real pending head/body state and busy ownership, then has the human use
Host+C plus a fixture Continue/Abort helper. Four interactive compiled-worker
cases pass92 checks against real loopback requests; the harness synchronizes on
an actual unsettled Host open/read. These models are not physical Tauri evidence.
See the native card for the temporary server and one-command automated suite.
The latest runtime/fixture runners are not in the earlier frozen full catalog;
final registration/frozen-input validation and rebuilt-app acceptance remain open.
The user's real body-idle test exposed a native timeout categorization bug:
the body pump discarded the transport's `timedOut` flag and returned invalid
instead of busy. A focused regression first reproduced `-7` versus `-8`; the
body pump now preserves typed timeouts, with buffered-prefix/terminal-failure
and end-seek checks. The Node bridge now models native-like head/idle deadlines,
and both the46-check suite and92 pending-request checks pass. No assertion was
relaxed. On2026-12-20 the user supplied a rebuilt-Tauri screenshot confirming
all46 loopback checks and cleanup passed, with observed head/body values1013ms
each. That scoped redirect/fault/timeout/recovery acceptance is now recorded,
not universal numerical timing or broader platform certification. The four
physical pending-request Host+C cases and final frozen-input qualification
remain separate.
The user subsequently reported the23-check physical pending-head Continue case
passing in rebuilt Tauri, followed by the23-check physical pending-head Abort
case, then both23-check physical pending-body Continue/Abort cases. All four
cases are user-reported passing (92 checks) in rebuilt isolated Tauri;
no general/raw-input or broader hardware certification is implied.
The user reported the final combined no-redirect-build public smoke rerun passing:
30 public-geocoding,36 forecast and26 keyed-geocode checks, with cleanup and no key
disclosure. Remaining closure work is final runner registration/frozen-input qualification and
scoped documentation/commits, not more canned-only lifecycle exercises.

### Final isolated qualification plan

The final plan registers **11921 checks/cases across134 runs**, including the
new canned/native-card models, controlled network/pending-request models, actual
VM redirect integration and42 runtime network/manual regressions.
Ancillary refusal/ownership assertions are checked but not added to nominal
program-check totals. Model results remain distinct from the user-reported live
Tauri profile.
Historical9092 cases keep the unchanged Phase11 snapshot/pins and original
per-case budgets. Phase12 checks use a separate immutable575-file runtime/native
source/manual snapshot:
`/tmp/opencode/wdos-runtime-CP7OWi`, manifest SHA256
`5c83d34e6bd4f146d6d656e50b3f4f5e595ec059e95d207a327be7dfb0231b27`.
It is a verified private **dirty working-tree** capture, not a clean release.
The earlier runtime-only capture is retained; no historical snapshot is overwritten.

Unrelated in-progress context-system core/runner changes were found in the main
working tree. Qualification uses a disposable project copy from committed
`4d6fa928a626cad39d682618d62032a6783895a7` plus reviewed Phase12 overlays,
with those user changes excluded and left untouched. This qualifies Phase12
against the committed core, not the new context API. Peer sources are committed
copies and are included in the unchanged-input audit.
The final source-free plan is3126 VM checks/cases,89 host checks and64 CLI
checks/cases across17 validators. Both final gates completed unchanged:
11921/11921 across134 runs with1631 inputs, and3126+89+64 across17 validators
with341 files. Manifests and source boundaries are in the final sign-off.

```sh
WDOS_ROOT=/tmp/opencode/wdos-runtime-fR491a WDOS_PHASE12_ROOT=/tmp/opencode/wdos-runtime-CP7OWi node dev/nlp/expert/catalog-phase12.mjs
WDOS_ROOT=/tmp/opencode/wdos-runtime-fR491a WDOS_PHASE12_ROOT=/tmp/opencode/wdos-runtime-CP7OWi node dev/nlp/expert/stage-phase12.mjs
```

The user separately passed the step-by-step canned IP lifecycle in their
compiled Tauri VM: offline `("offline" 0 0)`, acquisition/repeat `(#t 1 1 8)`,
fixture source/day/confidence, undo `(#t 1 0 0 0)` and reacquisition `(#t 2 1 8)`.
This records only the observed canned test, not real IP location or live networking.

```sh
WDOS_ROOT=/tmp/opencode/wdos-runtime-fR491a node dev/nlp/expert/run-phase12.mjs
node dev/nlp/expert/check-phase12-host.mjs
WDOS_ROOT=/tmp/opencode/wdos-runtime-fR491a node dev/nlp/expert/run-phase11.mjs
WDOS_ROOT=/tmp/opencode/wdos-runtime-fR491a node dev/nlp/expert/check-phase12-cli.mjs
WDOS_ROOT=/tmp/opencode/wdos-runtime-fR491a node dev/nlp/expert/stage-phase12.mjs
WDOS_ROOT=/tmp/opencode/wdos-runtime-fR491a node dev/nlp/expert/catalog-phase12.mjs
WDOS_ROOT=/tmp/opencode/wdos-runtime-fR491a node dev/nlp/expert/check-phase12-cancellation.mjs
WDOS_ROOT=/tmp/opencode/wdos-runtime-fR491a node dev/nlp/expert/check-phase12-vm-acceptance.mjs
```

The controlled network fixtures require the current redirect-capable runtime,
not the earlier immutable Phase11 snapshot:

```sh
WDOS_ROOT=/home/trey/projects/wdos node dev/nlp/expert/check-phase12-network-fixture.mjs
WDOS_ROOT=/home/trey/projects/wdos node dev/nlp/expert/check-phase12-network-pending.mjs
```

Current focused results: **280/280 checks per actual evaluator** (112 provider,
109 online/dispatcher and59 transport checks), including
missing/disagreeing/normalized geocode identity, dependency chains, cycle refusal,
same-claim refresh, stale fallback, authority, callback undo, explicit credentials,
discovery and transport refusal. **33/33 offline host checks** pass with dummy
credentials, including pending head/body cancellation and an observed timeout.
**6/6 actual compiled CLI cases** pass, including quiet import,
explicit local user/cleanup, hard offline before credential I/O and missing-key
zero-call refusal and the finite canned tour. **Two actual compiled CLI
SIGINT/SIGTERM cases** cancel a pending production provider callback after
observed readiness, without reaching admission or changing unrelated files.
They are not native HTTP or Continue/Abort certification.
Phase 11's **225/225 per evaluator** passed unchanged.
These are incremental checks, not full-phase qualification.

The earlier focused source-free stage passed **868 actual-VM checks** (the209 new plus225
Phase 11 checks in each evaluator), **24 host checks** and **four compiled CLI
cases**, with312 unchanged copied files and unchanged runtime inputs.
Evidence: `/tmp/opencode/expert-phase12-stage-evidence-4NqMT2/manifest.json`;
disposable source tree: `/tmp/opencode/expert-phase12-standalone-Ek2L99`.
No `.env`, original HyperSpace/micro-expert lookup or live request was used by
the staged validators. This completion note was added after the frozen run;
qualified functional inputs were not changed.

The pre-endpoint additive full catalog passed **9693/9693 checks across122 runs**:
historical9092 unchanged plus601 new checks, with773 unchanged inputs.
Evidence: `/tmp/opencode/expert-phase12-full-ZFF7xD/evidence.json`.
Its source-free gate passed1010 actual-VM checks,33 host checks andeight
CLI/cancellation cases, with318 unchanged files.
Evidence: `/tmp/opencode/expert-phase12-stage-evidence-3GLqh0/manifest.json`.
Both manifests were verified before integrating the endpoint extension below;
they qualify the earlier increment, not the subsequently extended sources.

`examples/provider-tour.lisp` is a guarded finite offline example, with two
canned JSON files copied from the independently authored Phase11 corpus.
It prints location-to-KB plus fixed weather units/time/confidence, opens no output
file, and labels sources `fixture-ipwhois`/`fixture-openmeteo` rather than pretending
they were live observations. Its exact16-fact output is checked in the compiled CLI.
Import remains quiet. No `.env` or sibling checkout is needed.

When a different value is refreshed, the evidence ledger still retains both
claims. The online answer view suppresses an old proof leaf only when typed or
today's data exists for the same subject/predicate/**exact time window**. Thus
an old value cannot keep proving a rule contradicted by the fresh value; different
historical windows remain distinct. Offline core query/inspection APIs and
conflict evidence are unchanged. Broader freshness semantics for unsupported
proof forms are not claimed.

The user's GEOCODE key was explicitly tested against a public Eiffel Tower
search: HTTP 200, one result. A normal Node host run then passed real-reply
mapping in an actual compiled **memory-only** VM, one history group and complete
undo. No secret URL, raw response, or credentials were persisted.
An earlier inline Node run received HTTP 200 but its compiled worker could not
start because it inherited `--input-type`; that run is not VM evidence.
No live IP-location lookup or personal location was requested.

Real copied declarations now cover geocode-to-forecast coordinate dependency,
request-only series selection, units, precipitation confidence/time windows,
whole-answer undo, and absent-key fallback to Open-Meteo's geocoding endpoint.
The finite `/where` report is tested against pinned canned IP-location data.

All24 Open-Meteo endpoints now pass pure preparation without acquisition.
Binary-port body limits, HTTP/JSON refusal, actual close cleanup, injected
close-refusal quarantine and total-deadline refusal are checked in both VMs.

### Endpoint/admission extension

`check-phase12-endpoints.mjs reference` and `compiled` each pass **656 checks**:
456 checks across all24 explicit endpoints, plus200 checks across the ten
advertised capabilities (five forecast, one clock, two seasonal and two geocoding).
The runner independently authors fixed requests, replies and exact claim oracles;
it does not generate expected facts with the production mapper.
Explicit endpoints exercise preparation → injected binary-port transport →
strict JSON decoding → admission → same-reply no-op → whole-answer undo,
plus atomic error-reply refusal and unrelated-fact preservation.
Goal acquisition uses only existing `provides` declarations, verifies request
selection and repeat suppression, and forgets the originating attempt on undo.
Endpoints without `provides` remain explicit-only; no capability was invented.
Two missing transport origins were reproduced before the fix.
The host adapter additionally passes14 exact-origin and credential-destination
checks. These are canned observations, **not live service or native HTTP evidence**.

The extension was developed in a disposable copy while the earlier9693-check
catalog kept its inputs frozen, then integrated after that gate passed unchanged.
Its focused totals are936 checks per evaluator and47 host checks, with the
earlier eight CLI/cancellation cases unchanged.
The extended full-catalog plan is11019 checks/125 runs; the extended source-free
plan is2322 VM checks +47 host checks +eight CLI/cancellation cases.
Both extended gates have now passed. The full catalog completed **11019/11019**
across125 validated runs with776 unchanged inputs; its manifest and current
repository sources were verified unchanged.
Evidence: `/tmp/opencode/expert-phase12-full-XCE626/evidence.json`.
The source-free gate completed **2322 VM checks +47 host checks +eight
CLI/cancellation cases**, with321 unchanged staged files and eight successful
validators. Its functional Lisp/JS/JSON/provider inputs match the integrated
repository; completion documentation intentionally differs.
Evidence: `/tmp/opencode/expert-phase12-stage-evidence-U1aIV6/manifest.json`.
These completion notes were added after the frozen runs; functional sources
were not changed. This is not compiled-Tauri live acceptance or full Phase12 sign-off.

```sh
WDOS_ROOT=/tmp/opencode/wdos-runtime-fR491a node dev/nlp/expert/check-phase12-endpoints.mjs reference
WDOS_ROOT=/tmp/opencode/wdos-runtime-fR491a node dev/nlp/expert/check-phase12-endpoints.mjs compiled
node dev/nlp/expert/check-phase12-origins.mjs
```

The early increments still lacked native cancellation/redirect acceptance.
Those supported-profile gates and final frozen qualification are now recorded
in [the sign-off](phase-12-signoff.md). Broader live endpoint/platform coverage
remains outside that scope, and live IP lookup still requires separate consent.
The later scoped runtime fixes are described above. No automatic retries or
personal-app launch were added. Separate context-system work is not qualified
by this Phase12 candidate.
