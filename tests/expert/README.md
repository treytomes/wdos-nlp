# Expert tests and walkthroughs

Runtime source stays in [`nlp/expert`](../../nlp/expert/README.md).
The owned-session implementation formerly called `parity` is now
`nlp/expert/session`; notebooks and services do not depend on this test tree.

| Folder | Purpose |
| --- | --- |
| `test/` | Actual-VM regression suites and fixtures |
| `probes/` | Finite language/import compatibility checks |
| `examples/` | Explicit Lisp walkthroughs and separately authorized provider cards |
| `tours/` | Finite notebook walkthroughs |
| `parity/phase9/` | Explicit alternative-policy CLI qualification driver |

From repository root:

```sh
node dev/nlp/run-expert-tests.mjs --list
node dev/nlp/run-expert-tests.mjs --file tests/expert/test/test-domain.lisp
node nlp/expert/notebook/cli.mjs --runtime /absolute/wdos tests/expert/tours/family.kbnb
```

Mount the complete repository at virtual `/home` when running these Lisp files.
Runtime imports are quiet; walkthrough execution is explicit. Provider/native
cards retain their separate consent and capability requirements.

[User manual](../../docs/expert/README.md) ·
[Maintainer evidence](../../dev/nlp/expert/documentation/README.md)

Historical audit manifests retain their original paths and hashes. Relocation
does not reclassify failed outcomes or authorize installation/publication.
