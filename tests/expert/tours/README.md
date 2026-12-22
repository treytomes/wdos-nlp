# Finite offline tours

These tours do not save files, acquire location, read credentials or make network
requests. They use a fresh notebook VM and bundled inputs; all output is transient.
The recorded candidate validation passed these tours; see
[scope and evidence](../../../docs/expert/12-scope.md) and
[the archived acceptance log](../../../dev/nlp/expert/documentation/archive/phase-14-validation.md).
Diagram MIME output requires
a standalone `/mermaid [BASE|ALL]` cell; multi-command diagrams are text-only.

```sh
node nlp/expert/notebook/cli.mjs --runtime /absolute/wdos tests/expert/tours/family.kbnb
node nlp/expert/notebook/cli.mjs --runtime /absolute/wdos tests/expert/tours/correction.kbnb
node nlp/expert/notebook/cli.mjs --runtime /absolute/wdos tests/expert/tours/forward-diagram.kbnb
node /absolute/wdos/bin/wdos.mjs tests/expert/tours/conflicts.lisp
```

- `family.kbnb`: three-document frozen family and ordinary questions.
- `guided.kbnb`: rule-first asking with Answer/Skip; use the editor for interactive
  replies. The batch CLI intentionally declines, not fabricates a prerequisite.
- `correction.kbnb`: unique-field replacement and grouped Undo.
- `forward-diagram.kbnb`: explicit retained inference, real reasons, conflict report,
  Mermaid/static SVG and retraction. No diagram-file export.
- `conflicts.lisp`: signed individually retained supports and consensus reasons.
  This is an explicit legacy/core feature, not a claim of MiniScript CF equivalence.
- `../../../nlp/expert/notebook/demo.kbnb`: small ordinary notebook protocol tour.

The [native provider guide](../../../docs/expert/09-services.md) is **not** an offline tour.
It needs explicit separate authorization and an independently isolated supported
Tauri host. Public Paris geocoding transmits the named place to Open-Meteo; keyed
geocoding transmits the selected key only to its declared Geocode destination.
No implicit IP/GPS lookup, credentials, or native launch is part of these tours.
