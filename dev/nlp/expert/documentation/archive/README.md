# Expert documentation

- [Current implementation, acceptance and scope](status.md)
- [Remaining work](../TODO.md)
- [In-repository milestone qualification](in-repo-qualification.md)
- [Scoped native acceptance and owner sign-off](physical-native-acceptance.md)
- [Interim editor acceptance and limitations](physical-editor-acceptance.md)
- [Current automated validation progress and fixes](phase-14-validation.md)
- [Archived migration plan and compatibility decisions](migration-history.md)
- [Domain-format contract](domain-contract.md)
- [Independent backward-only domain contexts](contexts.md)

## Implementation and qualification

| Area | Documentation |
| --- | --- |
| Naming/import/source boundary | [Phase1](phase-1.md) |
| Knowledge representation and backward inference | [Phase2](phase-2.md) |
| `.kb` readers, schema and expressions | [Phase2b](phase-2b.md) |
| Forward inference and truth maintenance | [Phase3](phase-3.md) |
| Proofs, annotations and persistence | [Phase4](phase-4.md) |
| Reports and explicit application entry | [Phase5](phase-5.md), [physical card](phase-5-acceptance.md) |
| Staged validation and performance | [Phase6](phase-6.md) |
| Frozen reference capability contract | [Phase7](phase-7.md), [historical matrix](parity-matrix.md) |
| Session, commands and guided questions | [Phase8](phase-8.md) |
| Core temporal/provenance/conflict behavior | [Phase9](phase-9.md) |
| Retained forward API and offline diagrams | [Phase10](phase-10.md) |
| GRFON declarations and canned reply mapping | [Phase11](phase-11.md), [sign-off](phase-11-signoff.md), [development history](phase-11-progress.md) |
| Provider acquisition, refresh and undo | [Phase12](phase-12.md), [sign-off](phase-12-signoff.md), [native card](phase-12-tauri-acceptance.md) |
| Notebook files, protocol and isolated hosts | [Phase13](phase-13.md), [native attachment/card](phase-13-native.md) |
| Independent offline editor candidate | [Phase14 and editor card](phase-14.md), [extension guide](../../../vscode-ext/expert/README.md) |
| Final differential/release candidate | [Phase15](phase-15.md), [current matrix overlay](phase-15-matrix.json), [offline tours](../tours/README.md) |

## Closed engineering contracts

[Known gaps](known-gaps.md) retains the original observations and subsequent
scoped closures. G1–G4 are not newly reopened tasks.

- [G1 ordinary-error reset/rebuild](g1-recovery.md): not transaction rollback.
- [G2 retained full-rule query](g2-optimization.md): exact110-pair contract.
- [Exact indexing](indexing-optimization.md): controlled20-workload closure,
  not arbitrary recursion or physical performance certification.
- [G3 installation/storage/CLI failure contract](g3-failures.md):
  not atomic saves, external-effect rollback or power-loss durability.
- [G4 approved rounding policy](g4-reference.md): bounded half-away precision,
  not universal host rounding parity.

Historical evidence is authoritative for its exact source/runtime inputs and
scope only. New implementation, passed automated checks and physical acceptance
are distinct. The in-repository milestone has scoped native and interim editor
acceptance; full parity and clean portable runtime release are not claimed.
