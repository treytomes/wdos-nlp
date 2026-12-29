# Phase 13 — isolated native notebook adapter

The headless implementation was committed as `548f8ea`. The subsequent native
adapter adds explicit provider attachment without changing the plain CLI's
hard-offline policy. Native code and its acceptance results are separate from
the historical headless1017-check gate.
The native implementation is committed in `4b93d75`, alongside the subsequent
editor/release candidate. The qualification below is historical evidence for its
exact inputs, not acceptance of later `nodePath` or editor changes.

## Trusted entry

`notebook/native.lisp` imports quietly and has **no automatic main entry**:

```lisp
(expert-notebook-native-main arguments compiled-tauri? day input output errors)
```

`compiled-tauri?` and `day` come from the trusted embedding host, not notebook
source. A cell cannot choose a credential path, runtime, adapter or capabilities.
Use explicit `--providers DIRECTORY` and optional `--credentials PATH` /
`--current-user VALUE` in trusted configuration. `--online` and `--day` refuse:
online selection belongs to the cell and the day belongs to the host.

Import, startup, offline queries and `/online off` do not discover providers or
read keys. `/online on` validates native support, explicit calendar day and
hard-offline policy **before** discovering the selected declarations. It creates
one provider context for the owned session, initially enabling it only for that
explicit action. `/online` toggles; subsequent `/online off` retains session facts
and attempts but prevents new acquisition. Later explicit On reuses that context.

Credential access is a lazy thunk. If a credential file was explicitly selected,
the first online acquisition reads it through the existing trusted parser.
That may be a public/local acquisition, not only a keyed one: the unchanged
provider kernel requests a credential snapshot before preparing each request.
Only declared keyed destinations receive relevant keys. There is no automatic
`.env`, host-environment lookup, IP-location lookup or downloaded-code execution.
Refusals expose categorical diagnostics, not raw URLs, key values or transport errors.

The wrapper reuses the existing provider dispatcher, attempts, grouped admission,
refresh/fallback and undo. It does not replace confidence/time/source evidence
or distinct-binding semantics. The shared protocol adds only a trusted dispatcher
callback; the ordinary headless entry supplies none and still rejects `/online`.

## Fresh native host

`notebook/native-host.mjs` exposes:

- `createNativeNotebook(options)` — production factory: verifies actual Tauri
  identity and a trusted `isolated:true` selection, uses the production native
  no-redirect stream, and refuses a cross-origin runtime URL. The runtime base
  must name a directory with a trailing slash.
- `NativeNotebookSession(options)` — low-level embedding/test seam with explicit
  dependencies and capability assertions. Tests inject a transport and real
  compiled workers here; that is not evidence of physical Tauri identity.

The production factory accepts the same-origin runtime URL, runtime/compiler
Wasm bytes, copied standard-library/Expert/domain source pairs, an explicit
calendar day and trusted options. It does **not** load a runtime, sources or
personal folder automatically. A future editor/native shell owns those trusted
configuration and source-loading decisions.

```js
import {createNativeNotebook} from './nlp/expert/notebook/native-host.mjs';
const notebook = await createNativeNotebook({
  runtimeBase: new URL('./wdos/', location.href).href,
  isolated: true,             // only in an independently isolated native host
  runtime, compiler, sources, // explicit verified copied bytes/source pairs
  day: '2026-12-20',
  options: ['--providers', '/home/nlp/expert/services/providers'],
});
try {
  await notebook.run('/online on');
  const result = await notebook.run('has-latitude(Paris,?latitude)');
} finally {
  await notebook.close();
}
```

The host makes a new memory VFS, readonly home and compiled worker per notebook.
There is no native filesystem bridge, personal init/storage, sound, clipboard,
graphics/input loop or session-image UI. Source paths/files and total bytes are
validated and copied. An optional `credentialText` is explicitly supplied by the
trusted caller, stored only in that VM's private selected-credentials file, and
refused entirely under hard offline. No implementation here reads an OS credential
file or user's environment.

The shared browser/Node-neutral controller preserves the headless framing,
bounded queue, streamed results, asks and epochs. Restart creates a fresh offline
VM with the same explicit configuration; it does not replay cells or issue HTTP.
Queued cancellation never submits source. Running cancellation/close terminates
the VM, settles jobs/asks and closes owned network requests. A public virtual
exit marks the Host halted before late opens can publish; worker termination
follows. Late callbacks cannot write into a replacement VM.

Cleanup refusal is visible through `cleanupRefused` / the exit receipt, not
silently declared successful. This is cancellation issuance and owned cleanup,
not a physical latency, crash recovery or hostile-concurrency guarantee.
An issued remote request may already have reached its server; cancellation
cannot undo that effect. There is no automatic retry or redirect fallback.

## Automated qualification

The candidate adds39 native-wrapper checks per actual evaluator and27 tests of
the actual compiled native-host implementation using injected HTTP. These cover
lazy attachment, hard offline, absent day/native support, acquisition/fallback/
undo, private keyed fixtures, no-redirect controls, two-notebook isolation,
readonly sources, pending HTTP cancellation and restart/ask cleanup.

The expanded source-free gate passed **1122/1122 checks across eight validators**,
including all original1017 headless/session/provider checks, on2026-12-20.
Its365 staged source files and650 runtime/dependency inputs remained unchanged;
all staged files matched the live candidate before these completion-documentation
updates. Evidence: `/tmp/opencode/expert-phase13-gate-1qoSRP/manifest.json`.

The runtime remains the separately pinned private dirty capture
`/tmp/opencode/wdos-runtime-CP7OWi`, not a clean-release certification. Historical
Phase11 pins and Phase12 acceptance are unchanged. Models and injected HTTP do
not replace physical native acceptance or the Phase15 differential matrix.

## Separately authorized native card and physical acceptance

The owner accepted the separately isolated Ubuntu/Tauri factory/page walkthrough
on2026-12-21: six physical groups plus final evidence review,7/7 complete.
See [captured evidence and scope](physical-native-acceptance.md). This qualifies
the captured host/runtime only, not every provider/platform or full release parity.
The finite Lisp card below remains a reusable narrower protocol, not the evidence
used to certify factory/page lifecycle.

Do not run this in the personal Tauri app. Do not launch Tauri automatically.
Use a disposable independently isolated compiled host, with current Expert
source copied in and no personal folder, `.env`, settings or credentials mounted.
If that independent isolation is unavailable, stop rather than substituting the
personal application. This card makes one public geocoding request for Paris,
not an IP-location request, and needs separate user consent to execute.

In that isolated compiled VM, first require the native library (it should be quiet):

```lisp
(require "/home/nlp/expert/notebook/native.lisp")
```

Then run this finite three-cell protocol (no key or file write):

```lisp
(expert-notebook-native-main
  '("--providers" "/home/nlp/expert/services/providers")
  #t "2026-12-20"
  (open-input-string
    "<<kbnb:cell>>\nkeep(notebook,safe)\n/online on\nhas-latitude(Paris,?latitude)\n<<kbnb:end>>\n<<kbnb:cell>>\n/undo\n/facts\n/online off\n<<kbnb:end>>\n<<kbnb:cell>>\nkeep(after,online)\n<<kbnb:end>>\n")
  (current-output-port) (current-error-port))
```

Expected: three output/done blocks, no failed block, one admitted Paris latitude
with Open-Meteo source/day metadata; Undo removes that answer group while `/facts`
still shows `keep("notebook","safe")`; the third offline fact executes.
There should be no credential prompt/key output, IP lookup, file write or cleanup refusal.
After completion:

```lisp
(list %expert-session-owner (expert-base-claims))
```

Expected `(#f ())`. Repeating the finite program should work in the same disposable
VM after ordinary cleanup. This finite card qualifies the Lisp/native transport
seam only; it is not physical certification of the JavaScript factory/page,
pending native cancellation, every provider endpoint or another platform.

Physical factory/page lifecycle acceptance needs a separately isolated native
embedding page. Phase14's VS Code host is permanently offline and cannot substitute
for that native host. The separately isolated page walkthrough is now accepted
within the scope linked above.
