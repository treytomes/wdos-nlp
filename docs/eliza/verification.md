# ELIZA handoff verification — 2026-12-22

This file records evidence, not spec acceptance or issue completion.
See [HANDOFF.md](HANDOFF.md) and
[issue #31](https://github.com/treytomes/wdos-nlp/issues/31).

## Frozen runtime

Runtime: `ada94ca2da7548049b071f3218b218fcb2996ddb`.

| Check | Outcome |
| --- | --- |
| `npm ci` | PASS |
| `npm run atlas` | PASS |
| `npm run shell` | PASS; generated `5492164c4c00` |
| `npm run typecheck` | PASS |
| `npm run paces -- --module wasm --check regex` | PASS:9 selected gates;884 assertions per actual evaluator;246 unrelated gates omitted |
| `npm run paces -- --module shared-libraries` | PASS:5 gates,zero skipped |
| Complete wdos paces/target-main Actions/physical tests | UNVERIFIED |

The initial attempted `--module regex` command failed because that module does not
exist. Corrected discovery selected the real `wasm` regex gates; the command error
is not counted as a runtime check.

## Source and handoff

- Source inventory excludes dirty support changes,personal init/config/images,
  ignored research PDFs and private Git history. `source-snapshot.json` retains
  exact hashes and origin for copied source,apart from separately authored handoff
  guidance/tooling.
- All42 migrated Lisp suite/entry files were compared against their pre-move
  source tokens: no changes except relocated literal imports.
- Real root-level imports/category tests passed in both evaluators and compiled
  CLI before clean-snapshot verification. Legacy isolated fixture aliases remain.
- Source link/boundary checks pass in the clean review checkout.
- Copied-source hash check:436 inputs pass. Host syntax:44 scripts pass.
  Commit-hook positive and negative controls pass.
- The immutable clean-snapshot full regression is **RUNNING** at preparation time.
  Its final result/log and GitHub CI record must replace this provisional entry
  before declaring a green baseline. Historical or isolated passes do not suffice.

## Known prior outcomes

The first relocation full run failed on a missing `.kb` domain fixture; that
inventory omission was fixed and the focused Expert regression passed.
The second full run failed on compiled personality output consisting only of `> `.
Subsequent isolated personality,BASELINE and compiled host personality checks
passed. Cause remains unestablished; these are distinct runs,not a silently
retried success or an explanation of the failure.

## Evidence limits

Merged line coverage,before/after coverage,the80% target,native/UI/audio/clipboard
qualification and required post-merge main checks are UNVERIFIED.
No automatic merge,release,application deployment or issue completion occurred.
