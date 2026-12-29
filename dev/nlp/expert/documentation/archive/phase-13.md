# Phase 13 — headless notebooks

The headless implementation (committed as548f8ea) supports version-1 `.kbnb` documents and a real
compiled-engine cell protocol. Editor integration is Phase14.
[Native online attachment](phase-13-native.md) is implemented separately;
physical native acceptance and full differential parity are not certified here.
The expanded automated gate passed1122/1122 checks across eight validators;
see the native attachment document for the final evidence and scope.
Native additions and the subsequent editor/release candidate are committed as
`4b93d75`. That historical gate predates the explicit `nodePath` change and
Phase14/15 implementation; current-tree revalidation remains pending.

## Files and batch execution

`notebook/file.mjs` reads and writes `{version:1,cells:[...]}`. Each cell has
`kind` (`code` or `markdown`), `language` (`micro-expert-kb` or `markdown`
respectively), and scalar `source` text. Arrays of strings concatenate without
inserted separators. Markdown is preserved exactly. Output, execution order
and metadata are never serialized. Empty input gives one empty code cell.

Unsupported versions, kinds, languages, malformed UTF8, NUL and unpaired
surrogates refuse. Limits:1MiB file,128 cells,64KiB UTF8 source/cell and256KiB
total source. This intentionally tightens the reference reader's silent
version normalization, kind guessing and source coercion.

From the lisp-wdos checkout:

```sh
node nlp/expert/notebook/cli.mjs --runtime /absolute/path/to/wdos nlp/expert/notebook/demo.kbnb
```

The finite batch runner skips Markdown, declines unanswered asks, and emits one
JSON result per code cell: `index`, `success`, `error`, `text`, `failed`, `draws`.
Transport completion (`success`) and an engine refusal (`failed`) are distinct.
Exit0 means all code cells succeeded,1 means a failed/incomplete cell,2 means
file/configuration refusal. Output is not saved back to the notebook.
An explicitly selected `--domain DIRECTORY` snapshots only schema.kb/facts.kb/
rules.kb; there is no implicit domain, cwd change in the source project or write.

## Protocol and one reader

The raw executable is `notebook/protocol.lisp`. Its quiet import exposes
`expert-notebook-main arguments input output errors` and
`expert-notebook-serve session input output`. Under the wdos Node runner, mount
the complete project via a generated entry requiring
`/home/nlp/expert/notebook/protocol.lisp` and calling `expert-notebook-main`;
the controller does this in a disposable source-only home. Running the nested
file alone would mount the notebook folder as `/home`, losing its parent libraries.

The reference control lines are retained:

```text
<<kbnb:cell>>
is-parent-of(alice,bob)
is-parent-of(alice,?who)
<<kbnb:end>>
<<kbnb:out>>
  added fact
  is-parent-of("alice","bob")
<<kbnb:end-out>>
<<kbnb:done>>
```

Failed lines add `<<kbnb:failed>>` before done. A standalone `/mermaid [BASE|ALL]` produces a
Mermaid fence in the output and one `<<kbnb:draw:image/svg+xml>>` block, closed
by `<<kbnb:end-draw>>`. No rendering happens in the headless host.
Both documents come from one owned graph snapshot, not invented controller data.
Default/BASE selects authored claims; ALL includes retained derived evidence.
Inside a multi-command cell the normal dispatcher emits Mermaid text only;
put the diagram command in its own cell to receive the SVG draw frame.

Guided asks nest inside output: `<<kbnb:ask:1>>`, prompt/context,
`<<kbnb:end-ask>>`. Reply with `<<kbnb:answer:1>> VALUE` or
`<<kbnb:decline:1>>`. IDs increase per VM; retries get fresh IDs. Stale answers
are ignored within a bounded drain. EOF/decline fails that cell without
publishing a fabricated answer. An incoming cell start during an ask declines
the ask and is retained for the next cell: its source is never read as a value.

The existing dispatcher and guided ask kernel remain authoritative. A private
parameter replaces only the transport of an ask; ordinary CLI asking is unchanged.
The notebook preserves actual facts/rules, query bindings, proofs, confidence,
time and source semantics. `/verbose` and `/nlp` persist between cells.
`/exit` cannot terminate a notebook; restart belongs to its host.

Every source/output payload line beginning `<<kbnb:` or backslash gets one
leading backslash; peers decode exactly that one escape. This is an explicit
wire adaptation: older unmodified controllers do not decode literal escapes.
Marker-like standalone source is refused as a knowledge line, not a control.
Multiline/oversized callback answers decline instead of injecting frames.

Complete cells are collected before executing any source: incomplete, oversized
or nested-start frames fail without prefix fact writes. Syntax refusals within
a complete cell are per-line: previous commits remain and later valid lines run.
There is no cell transaction or rollback claim. Bounded drain exhaustion ends
the VM rather than looking unboundedly for the next marker.

## Controller lifecycle and isolation

```js
import {NotebookSession} from './nlp/expert/notebook/host.mjs';
const notebook = new NotebookSession({runtimeRoot: '/absolute/path/to/wdos'});
try {
  const result = await notebook.run('is-parent-of(alice,?who)', {
    onAsk: ({id, prompt, why}) => 'bob',
    onText: textSoFar => console.log(textSoFar),
  });
  console.log(result);
} finally {
  await notebook.close();
}
```

Each controller starts its own compiled CLI worker with a fresh read-only
source home; no shared-VM context API is assumed. Only explicit Expert source
and selected domain files are copied. Symlinks refuse. Personal init/settings,
dotfiles, `.env`, native/network bridges and ambient credential variables are
not passed to the worker. Temporary stage folders remain as diagnostic artifacts;
they contain copied source/domain data, not an automatic backup/publication.
This is bounded isolation, not a hostile-VM or concurrent-filesystem sandbox.

One cell executes at a time; up to32 others can queue. `run(source,{signal})`
cancels a queued cell without sending it. Cancelling the running cell terminates
its VM, resolves queued jobs as cancelled, and requires explicit `restart()`.
Restart and close settle outstanding asks/jobs and discard unsaved session
changes; they do not replay cells. Late ask callback replies lose their epoch
and cannot write into the replacement VM. Closing is terminal. Concurrent
restarts refuse, and close during restart cannot spawn a replacement.

Lisp source limits are128 lines/64Ki scalars per complete cell,4096 scalars per
executed line; wire lines retain8192 and drain at most65536. The JS controller
also enforces64KiB UTF8 source,128 lines and4096 scalars/line. At most1024 cells
and4096 asks are served per VM. Restart is required after exhaustion.
Output is checked at transport barriers, not an allocator-hard memory guarantee.
The JS peer refuses >1MiB/cell or32KiB wire lines; the compiled CLI has its
unchanged overall time/output limits (default controller300s/4MiB). Neither
interruption nor hard termination guarantees Lisp unwind cleanup.

## Offline policy

The headless host is always offline. `/online` and `--online` refuse; there is
no provider discovery, key read, HTTP device or automatic lookup. `--offline`
is accepted but not needed. Source save/export commands remain explicit existing
session commands and refuse under this read-only home; no notebook implicitly
rewrites authored domains.

A separately isolated supported native host can now explicitly attach providers
through the adapter in `phase-13-native.md`. It preserves hard-offline policy,
credential boundaries and request cleanup, and has a separate acceptance gate.
This headless implementation does not fake a Tauri transport in the CLI.

## Source review and validation

`dev/nlp/expert/phase13-source-review.json` records hashes of the reviewed
micro-expert notebook protocol/serializer/controller/tests at
`274dda965bd1fdadc7274c6241abef9d8d3267a8`, plus deliberate adaptations.
No MiniScript declarations or cell source are evaluated as Lisp.
The stronger Lisp engine remains unchanged, aside from the scoped ask-reader seam.

Run the bounded source-free headless gate with the approved Phase12 final runtime:

```sh
WDOS_ROOT=/tmp/opencode/wdos-runtime-CP7OWi node dev/nlp/expert/run-phase13.mjs
```

The historical headless-only gate's six validators cover23 file/frame checks,46 protocol checks in each actual VM,
35 compiled controller checks,7 batch CLI checks,300 session regressions and560
provider regressions:1017 checks. The current runner also includes native-adapter
and native-host validators, totaling1122. It supports `--module file|protocol|host|
cli|native-adapter|native-host|session-regression|provider-regression`;
unknown selections fail.
It snapshots source and runtime inputs and emits a manifest only after all
selected validators produce the expected summaries with zero status/stderr.
The immutable runtime retains its own575-file pin and dirty-origin scope.

### Final headless acceptance — 2026-12-20

**1017/1017 checks passed across six validators**:

- File/frame:23.
- Protocol:46 in each actual evaluator,92 total.
- Real compiled controller:35.
- Batch CLI:7.
- Current session regressions:300.
- Current provider regressions:560.

Manifest: `/tmp/opencode/expert-phase13-gate-LCBBn3/manifest.json`.
All358 staged source files and650 runtime/dependency inputs remained unchanged.
The current working candidate was verified byte-for-byte against that stage
before completion documentation was updated. The575-file runtime pin remains
unchanged;650 includes its manifest and external executable/Python dependencies.

The gate includes the currently committed owned-state core, unlike Phase12's
older isolated legacy-core candidate. It is incremental headless/session/provider
qualification, not requalification of the full historical catalog or the ELIZA
integration. No runtime/compiler, other NLP project, personal init/settings or
publishing changes were made. Headless implementation was subsequently committed
as548f8ea; later native additions are tracked separately.

This is headless offline acceptance, not physical VS Code/Tauri rendering,
native online acceptance, a clean runtime release or the Phase15 parity sign-off.
