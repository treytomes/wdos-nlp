# 7. Notebooks

[Previous](06-sessions.md) · [Contents](README.md) · [Next](08-vscode.md)

Notebooks preserve authored cells, not a saved running engine. Each controller
owns a fresh compiled VM; code cells share that VM's session until Restart,
Stop, cancellation or close discards it.

## Source-only file format

```json
{
  "version": 1,
  "cells": [
    {"kind": "markdown", "language": "markdown", "source": "# My family"},
    {"kind": "code", "language": "micro-expert-kb", "source": "is-parent-of(alice,bob)"},
    {"kind": "code", "language": "micro-expert-kb", "source": "is-parent-of(alice,?who)"}
  ]
}
```

Save as `.kbnb`. A source array concatenates its strings **without inserted
separators**; include newlines yourself. Markdown is preserved exactly.
Outputs, execution order and metadata are never serialized.

Empty input yields one empty code cell. Unsupported versions/kinds/languages,
invalid UTF-8, NUL and unpaired surrogates refuse rather than being normalized.
Bounds: 1 MiB file, 128 cells, 64 KiB UTF-8 source per cell and 256 KiB total
source. Execution also limits lines to 128 per cell and 4096 scalars per line.

## A cell is not a transaction

The complete cell frame is collected before executing source. An incomplete
or oversized frame cannot publish prefix facts. Once a complete cell starts,
however, commands commit line by line: a later syntax refusal does not roll
back earlier facts, and later valid lines can still execute.

Inspect `failed` as well as transport `success`; do not count a completed error
frame as a successful inference result.

## Use guided Answer/Skip

Try the shipped `tests/expert/tours/guided.kbnb` in VS Code. A missing prerequisite
produces context-bearing Answer/Skip controls. Answer only the currently
requested value. Skip declines the prerequisite and fails that cell without
fabricating a conclusion; another cell can still run.

Ask IDs increase per VM. Late replies lose their epoch after cancellation,
Restart, configuration change or close; they cannot write into another notebook
or a replacement VM.

The batch CLI declines unanswered asks. Consequently a guided tour can exit 1
in batch mode even though its interactive workflow is valid.

## Cancellation and Restart

One cell runs at a time; up to 32 others may queue.

* Cancelling a queued cell never submits its source.
* Cancelling the running cell terminates its VM and cancels queued work.
* A stopped/cancelled VM does not silently recreate itself.
* Explicit Restart creates a fresh offline VM and **does not replay cells**.
* Close settles jobs/asks and is terminal for that controller.

Save source before Restart. Unsaved knowledge changes disappear; notebook source
does not. Hard termination is not a guarantee that every Lisp unwind handler ran.

## Run finite tours

```sh
node nlp/expert/notebook/cli.mjs --runtime /absolute/wdos tests/expert/tours/family.kbnb
node nlp/expert/notebook/cli.mjs --runtime /absolute/wdos tests/expert/tours/correction.kbnb
node nlp/expert/notebook/cli.mjs --runtime /absolute/wdos tests/expert/tours/forward-diagram.kbnb
```

The tours do not save, fetch, read credentials or acquire location.
Put a diagram command alone in its cell to receive SVG.

## Embed a headless controller

```js
import {NotebookSession} from './nlp/expert/notebook/host.mjs';

const notebook = new NotebookSession({runtimeRoot: '/absolute/path/to/wdos'});
try {
  await notebook.run('is-parent-of(alice,bob)');
  const result = await notebook.run('is-parent-of(alice,?who)', {
    onText: textSoFar => console.log(textSoFar),
    onAsk: () => undefined, // decline rather than invent a prerequisite
  });
  console.log(result);
} finally {
  await notebook.close();
}
```

The script assumes repository-root relative imports. The host copies selected
regular source files into a read-only home and refuses symlinks. Temporary stages
are diagnostic copies, not a durable backup or hostile-filesystem sandbox.

Protocol integrations must implement complete markers and exactly-one-backslash
escaping for payload lines beginning `<<kbnb:` or backslash. Do not send raw
marker-looking source or reuse an older unmodified controller that ignores this
adaptation. See `nlp/expert/notebook/protocol.lisp` and `controller.mjs`.

Native online attachment is a separate [trusted adapter](09-services.md), not a
capability of the CLI.
