# Procedural Pet roadmap

The phases, task checklists, design principles, acceptance gates and historical
M0 evidence have moved to GitHub issues in **treytomes/wdos-nlp**. Issues are the
authoritative planning and work-status records; this file is only a link index.

## Roadmap and phases

- [#10 — Roadmap, design principles and acceptance index](https://github.com/treytomes/wdos-nlp/issues/10)
- [#11 — M0: Contracts and Expert integration spike](https://github.com/treytomes/wdos-nlp/issues/11)
- [#12 — M1: Reproducible organism and physiology](https://github.com/treytomes/wdos-nlp/issues/12)
- [#13 — M2: Minimal world and autonomous survival slice](https://github.com/treytomes/wdos-nlp/issues/13)
- [#14 — M3: Console simulation laboratory](https://github.com/treytomes/wdos-nlp/issues/14)
- [#15 — M4: Experience and unreliable observations](https://github.com/treytomes/wdos-nlp/issues/15)
- [#16 — M5: Persistence and deterministic experiments](https://github.com/treytomes/wdos-nlp/issues/16)
- [#17 — M6: Optional graphical presentation](https://github.com/treytomes/wdos-nlp/issues/17)
- [#18 — Retained Expert support-graph memory/cost research](https://github.com/treytomes/wdos-nlp/issues/18)

[All Pet issues](https://github.com/treytomes/wdos-nlp/issues?q=is%3Aissue+label%3Apet)

## Spec-driven development

Future behavior changes require a shaped spec and revision-specific owner
acceptance before implementation. Migrating a task does not accept its design,
complete an issue or defer optional work. M0's checked tasks and test evidence
remain historical records in #11; they are not retroactive spec approval.

Documentation, tooling and behavior-preserving work use lightweight issues.
Commits and PRs must reference the applicable issue; use `Refs`, not automatic
closing keywords. Completion, cancellation and deferral remain owner decisions.
Repository hooks, CI and SDD project settings still need explicit setup; this
migration did not configure them or change Git remotes.

Runtime instructions and contracts remain in [README.md](README.md) and the
[Pet guide](../docs/pet/README.md). Tests remain under `tests/pet/`.
