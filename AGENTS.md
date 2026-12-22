# wdos-nlp agent entry

## Spec-driven development

- Repository: `treytomes/wdos-nlp`; default branch: `main`.
- Follow https://github.com/treytomes/spec-driven-design/blob/main/SDD.md and load
  the `sdd` skill. No behavior change without an accepted spec issue: name the
  issue and compare its contract with the owner-approved revision before editing.
- Documentation, tooling, dependencies and behavior-preserving refactors need a
  lightweight issue, not a full spec. ELIZA handoff work is covered by
  https://github.com/treytomes/wdos-nlp/issues/31.
- Only the owner accepts/amends contracts, completes/cancels issues, or selects
  further optional work. Record the dated authorization; labels are not approval.
- Commits and PR titles must cite a verified issue. Use `Refs #31`, never automatic
  closing keywords. Do not commit, push, merge, tag, release or change settings
  without authorization. Use `feature/NUMBER_short_description` branches.
- Enable this clone's hook with `git config core.hooksPath .githooks`; confirm
  `.githooks/commit-msg` is executable. The hook checks reference shape, not issue
  existence or spec acceptance.
- ELIZA's proposed required post-merge workflow name is `ELIZA CI`; use
  `SDD_REQUIRED_WORKFLOWS='ELIZA CI'` for SDD watchers. Branch protection is not
  configured. A PR check or a pushed branch is not merged-delivery evidence.
- No auto-closure: merged code, required target-branch checks, delivery evidence
  and explicit owner completion are separate gates.

## ELIZA start here

Read `docs/eliza/HANDOFF.md`, then the issue it names. Roadmap:
https://github.com/treytomes/wdos-nlp/issues/20.

- Runtime: `nlp/eliza/`; guides: `docs/eliza/`; tests/fixtures: `tests/eliza/`.
- Node24+; use the exact wdos pin in `docs/eliza/HANDOFF.md` via `WDOS_ROOT`.
- One authoritative full command:
  `WDOS_ROOT=/absolute/path/to/wdos node tests/eliza/run-eliza-tests.mjs`.
- Heavy suites run serially. No required external services or approved CI skips.
  Diagnostic focused runs are not substitutes for a green full run. Record all
  failures; no silent retries or widened VM budgets.
- Keep BASELINE default, ORIGINAL/DOCTOR compatibility, independent sessions,
  single-pass scoring and one input owner. User text is inert; only explicit USER
  `=` commands evaluate Lisp. Keep character state, traits, reported facts and
  wording evidence separate. Preserve the canonical Bible verse.
- Do not launch the personal Tauri app, access OS clipboard/audio, change home
  init, collect conversations, crawl, import a corpus or deploy automatically.
- Fixtures intentionally retain package-local virtual test aliases; real source
  lives only in `tests/eliza`. Read its README before changing the inventory.

## Pet start here

Read `docs/pet/HANDOFF.md` and accepted issue
https://github.com/treytomes/wdos-nlp/issues/12 before Pet changes.
Runtime: `pet/`; guides: `docs/pet/`; tests: `tests/pet/`.
Use Node24+ and the immutable wdos pin from that handoff.
The authoritative command is
`WDOS_ROOT=/absolute/path/to/wdos node tests/pet/run-tests.mjs`.
Supplementary attribution is `node tests/pet/run-coverage.mjs` with the same
`WDOS_ROOT`; it does not replace uninstrumented behavioral checks.
For Pet delivery use `SDD_REQUIRED_WORKFLOWS='Pet CI,ELIZA CI'` and verify
target-branch push runs. Use `Refs #12`, not automatic closure.
The reference near-limit publication caveat is deferred to Expert issue #33.
Do not widen limits, change shared Expert, launch a personal app or infer
authorization for M2. Preserve deterministic Lisp physiology, Expert reasoning,
ephemeral copies, exclusive ownership and existing M0 behavior.

## Other projects and support

Keep existing TTS guidance and evidence under `docs/tts`/`tests/tts`. Do not infer
that ELIZA CI validates TTS. VADER/Expert support is a committed-source dependency
snapshot, not permission to modify those projects or include dirty local edits.
Preserve unfamiliar files and concurrent user work.
