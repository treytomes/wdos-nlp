# Expert documentation evidence

The current [user manual](../../../../docs/expert/README.md) teaches usage.
[Unfinished work](../../../../nlp/expert/docs/remaining-work.md) remains with the
Expert project.

[Review and disposition](review.md) accounts for every source document and its
teaching destination or retained unfinished work.

## Current source layout

Runtime session, CLI, claims, diagnostics, retained network and diagram modules
formerly grouped under `nlp/expert/parity` now live in `nlp/expert/session`.
Only the alternative Phase9 qualification driver is under
`tests/expert/parity/phase9`. Examples, probes, regression suites and tours live
under repository-root [`tests/expert`](../../../../tests/expert/README.md).
No runtime import points into the test tree.

`source-layout.mjs` maps historical source keys to **current relocated source**;
it never substitutes old engine/test bytes or changes expected hashes. Import
changes remain visible to strict historical auditors, which can refuse them.
Frozen manifests and archived documents retain their original keys and bytes.
Run `node dev/nlp/expert/check-source-layout.mjs` for current layout invariants.

`archive/` preserves **all 41 pre-manual documents byte-for-byte**, including
machine-readable matrices, exact checkpoint wording and failed outcomes.
`inventory.json` maps their original repository paths to archived paths,
byte lengths and SHA-256 hashes. These are historical inputs, not current
user-facing phase manuals. Do not edit archived documents to modernize links,
fix stale “pending” text or reclassify a failed result.

`historical-inputs.json` identifies the22 document versions expected by the
unchanged Phase7-through-11 chains. Three documents had later prose updates:
G4, known-gaps and Phase6. Their exact older Git blobs from `8cf736a` are retained
under `pinned/SHA256/`; their newer pre-manual versions remain in `archive/`.
Both versions retain their meanings. This is an explicit historical document
selection, never an older-engine fallback or regenerated expectation.

The files still use their original relative links. Read them in conjunction
with the inventory and original source layout; archived links are historical
references, not a claim that those old paths remain live. Current navigation
is maintained in the manual and this README.

## Hash audits

`documentation-paths.mjs` maps **only inventoried document keys** to archived
bytes and checks their exact hash/length. Non-document paths still resolve to
current source: runtime/test drift cannot silently fall back to an archive.
The old paths remain the keys in historical pins, checkpoints and delta chains.

The current tree's broader historical auditors still reject pre-existing
later source changes (including the committed G3 tool and engine integration).
The archived matrix Markdown also differs from what the unchanged historical
generator derives from its JSON. Preserve those refusals; static manual checks
verify the22 original document expectations independently. Do not rewrite old
JSON/delta/capture expectations to claim a new all-auditor pass.

`documentation-relocation.json` adds a tooling-only from/to layer for three
auditors, with their exact pre-relocation versions in `prior-tools/`. It does
not regenerate historical manifests, expected answers, captures or document
hashes. `render-phase7.mjs` now checks the archived generated matrix, so running
it does not recreate completed documents under `nlp/expert/docs`.
The additive release matrix reads the preserved matrices.

From repository root:

```sh
node dev/nlp/expert/check-manual.mjs
node dev/nlp/expert/check-phase7.mjs
node dev/nlp/expert/check-phase9-core-delta.mjs
WDOS_ROOT=/absolute/historical/frozen/wdos node dev/nlp/expert/check-phase11.mjs
node dev/nlp/expert/render-phase7.mjs
node dev/nlp/expert/release-matrix.mjs
WDOS_ROOT=/absolute/current/frozen/wdos node dev/nlp/expert/check-manual.mjs --run
```

The manual run executes the finite notebook in a fresh compiled offline host
and its Lisp sample in both actual evaluators. Static checks verify archive
integrity, links and explicit tooling chains. Neither is a full engine/catalog,
physical editor or native-network requalification.

Packaging/staging explicitly includes root `docs/expert` and the maintainer
archive. Delivery hashes include these files; integrity is not publication.
The optional standalone extension includes `resources/manual` and
`resources/documentation`; current Markdown links are made local to that bundle
and records include original source hashes for each link-only adaptation.
Archived/pinned historical documents are never rewritten. Delivered execution
also runs the manual examples against copied source/runtime.
Do not rerun historical freeze tools to “repair” old pins. In particular
`freeze-phase11-layer.mjs` refuses after this relocation.
