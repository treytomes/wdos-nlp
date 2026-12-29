# Documentation review and disposition

Reviewed all41 documents:38 Markdown documents and3 machine-readable artifacts.
Technical contracts were checked against shipped code/examples; long migration
logs were reviewed as historical checkpoints, not a current backlog.
Every original byte remains in `archive/`, with inventory hashes.

| Former document | Current teaching destination / unfinished disposition |
| --- | --- |
| contexts.md | Manual10: independent backward-only owners |
| domain-contract.md | Manual2/3/5: grammar, schema, metadata and explicit differences |
| g1-recovery.md | Manual6: ordinary-error reset/rebuild, not rollback |
| g2-optimization.md | Manual11 and remaining-work: bounded workload scope |
| g3-failures.md | Manual6/11: non-atomic writes and interruption |
| g4-reference.md | Manual2/5: bounded rounding; exact old vectors retained |
| in-repo-qualification.md | Manual12: selected milestone and distinct captures |
| indexing-evidence.json | Maintainer evidence, unchanged machine data |
| indexing-optimization.md | Manual11/12: bounded indexing evidence, not universal performance |
| known-gaps.md | Retained live: original scoped G1–G4 closures; future scope consolidated |
| migration-history.md | Maintainer archive; stale pending checklists not reopened |
| parity-matrix.json | Maintainer archive, original historical matrix |
| parity-matrix.md | Maintainer archive, original generated view, drift not rewritten |
| phase-1.md | Manual10/12: source/import/naming and provenance boundaries |
| phase-2.md | Manual2/10: knowledge and backward queries |
| phase-2b.md | Manual3: domains/schema/expressions |
| phase-3.md | Manual4/6: explicit forward, truth maintenance and recovery |
| phase-4.md | Manual4/5/6: proofs, metadata, canonical/legacy persistence |
| phase-5.md | Manual1: separate older report application |
| phase-5-acceptance.md | Remaining-work: older physical card unverified, outside milestone |
| phase-6.md | Manual11/12: validation scope and retained failures |
| phase-7.md | Manual2/5/12: explicit semantic differences and source-site traceability |
| phase-8.md | Manual1/2/6: owned session, guided asks, component paths and Undo |
| phase-9.md | Manual5/10: individual claims and Option2/B scope, not superseded opt-in design |
| phase-10.md | Manual4/6/10: retained network, graph fidelity and fresh pair export |
| phase-11.md | Manual9: GRFON, preparation, reply mapping and bounded admission |
| phase-11-progress.md | Exact frozen maintainer checkpoint, not current service status |
| phase-11-signoff.md | Manual12/maintainer evidence: fixed-runtime offline qualification |
| phase-12.md | Manual9: declarations/providers/attempts/refresh and authority |
| phase-12-signoff.md | Manual12: legacy/singleton candidate scope; CARTO/shared parser follow-ups |
| phase-12-tauri-acceptance.md | Maintainer evidence: separate accepted live/loopback profiles |
| phase-13.md | Manual7: file/protocol/controller and hard-offline host |
| phase-13-native.md | Manual9: trusted native factory, lazy attachment, cleanup |
| phase-14.md | Manual8: separate extension, configuration, trust, authoring and tests |
| phase-14-validation.md | Manual12/maintainer evidence: corrected/failed captures kept distinct |
| phase-15.md | Manual12/maintainer guide: matrix/stage/package boundaries |
| phase-15-matrix.json | Maintainer archive: additive current overlay, no full-parity claim |
| physical-editor-acceptance.md | Retained live: interim acceptance, timing/contrast/version follow-ups |
| physical-native-acceptance.md | Manual12/maintainer evidence: complete7/7 scoped native sign-off |
| README.md | Live unfinished-work index; root manual is the user entry |
| status.md | Manual12 plus remaining-work: implemented surfaces and separately deferred scope |

`remaining-work.md` consolidates genuine unresolved work from mixed completed
documents: dark-theme readability, observable validation timing, wider acceptance,
shared provider ownership, persistence/durability, general recursive completeness,
CARTO/shared parsers and optional new semantics/integrations.
No old “pending” statement overrides a later scoped completion.
