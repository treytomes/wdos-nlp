# Phase11 sign-off — complete within the offline scope

**Phase11 is complete.** Both frozen final jobs finished successfully before
this sign-off and checkbox update. Phase12 acquisition/registry/transport and
native certification remain deferred.

| Gate | Definitive result |
| --- | --- |
| Full old+new catalog | **9092/9092**,113 validated status0 runs,747 before/after SHA-identical inputs (293 repository +454 runtime/external); `/tmp/opencode/expert-phase11-full-VFkTGp` |
| Source-free execution | **2068/2068** +36 differential cases +18 unchanged capture audits;267 SHA-identical staged files;15 successful validators; `/tmp/opencode/expert-phase11-standalone-x1o3AI` |
| Both actual VMs |225/225 each: documents53, preparation35, replies50, admission47, unchanged UID40 |
| Real compiled CLI |10 exact preparation/mapping/admission cases plus6 preserved UID cases; full captures at `expert-phase11-cli-3R8Gbr` and `expert-phase11-uid-cli-GPps5H` |

Full `evidence.json` SHA-256:
`640a1b510be8c93f0959dbfce89d76bf3a9a224fdb963092385f6d48728ba446`.
Full snapshot digest:
`1e3d17e0ed1a6b636cd54277e83d4b30dd0df8f64c2904d832b435dd01c5ff78`.
The file's observed final mtime was `2026-12-19T03:01:29.988Z`; no earlier
calendar label is substituted for the actual captured metadata.

Stage `results.json` SHA-256:
`6aeef71317035846b840053861c0f257aa8adc974c657616b781e8870783dcd4`.
Stage inventory digest:
`9900a25c3db800a0c42d5af66c6978ce4ae96385feda39fe6fa1acbaf131ae13`.
All267 stage source hashes match the corresponding full-catalog source inputs.

## Exact three-document result

- `geocode.grfon`: SHA
  `0ad4f2980986a8768cb497ca7079d340b237d7236ebf26c55764415edb520543`;
  all3 endpoints resolve and round-trip; search maps **6 exact facts /16 exact
  named skips**, preserving supplied `relation/123`.
- `ipwhois.grfon`: SHA
  `e70ff3753e709edc36fccfd7d0627eaddffe50029a2f076be52badbf3178e12d`;
  lookup resolves and round-trips; **8 exact facts /zero skips**, subject
  `place-f1d6b283a52a28dc`.
- `openmeteo.grfon`: SHA
  `508774c4359df16e0ce62365c47641587c187ea744fd415ca11b57c1b2c45576`;
  all24 endpoints resolve and round-trip; forecast maps **8 exact facts /zero
  skips**, caller's place, next-supplied-instant spans, final instant fallback,
 40/60% precipitation confidence, units and once-only zone facts.

The 22 raw facts are the previously qualified independent reference oracles,
not regenerated target results. All three are admitted through the unchanged
existing core group policy with explicit calendar source stamps, one undo
group and preserved individual identities. Same/older source no-ops, retained
mode, schema/identity/unit/unequal-series whole refusal, recovery and
confidence-distinct new evidence are covered.

## Preserved inputs and limits

The approved runtime remains `/tmp/opencode/wdos-runtime-fR491a`; manifest SHA
`30d329bbe9cfd822257d7ef615ea90cee35c4a61154b1707f76e04d454080274`.
All454 runtime/external inputs match throughout both gates. The snapshot is
private dirty-origin working-tree data, not a clean release or immutable OS.

All ten checkpoint files/SHAs, the original22-fact oracles, UID40-per-VM/CLI6/
source-free86 evidence, all historical manifests and G1/G3/G4 remain preserved.
All36 prior qualified expert production Lisp files remain SHA-identical to the
Phase10 stage. No core code or benchmark-triggering integration policy changed;
the previous same-runtime20/20 benchmark evidence is retained, not mislabeled
as a newly run benchmark.

`phase-11.md` documents the APIs, data format, explicit-key/redaction policy,
32-fact admission cap and broader refusal limits. Empty GRFON text is
unrepresentable; empty collection ambiguity is schema-normalized. Unsupported
timestamps/units/types refuse; there is no automatic split, conversion,
inference, rollback promise or acquisition. Public prepared URLs are redacted;
explicit secret request data must not be logged.

Only completion documentation/audit metadata changed after qualification.
Functional source/test/tool hashes remain those actually executed; final
delivery/audit records this metadata-only transition separately.
The initial metadata-only delivery audit at
`/tmp/opencode/expert-phase11-final-audit-eNLBhf` preserved a packaging failure:
the267-file execution subset did not include `phase7-inventory.json` needed by
the additional Phase7 archival audit. The corrected delivery includes all293
already-qualified repository inputs plus this sign-off (294 files); the extra
archival inputs change no engine/runtime/test code. Only delivery audits are
rerun, not either successful qualification gate.
Historical failed development probes remain failures. No automatic retries,
duplicate live jobs, polling, timeout-as-pass, budget increases, credentials/
environment reads, HTTP, downloads, live apps/editor/browser/Tauri, runtime/
compiler edits, additional agents, Git staging or commits were used.
