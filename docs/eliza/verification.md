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
- The clean-snapshot full regression completed with **exit0**, with no retry or
  widened VM limits. [Complete output](evidence/clean-full-2026-12-22.log), SHA256
  `e3ee2a2993a70dd182b99b95b1c82a73e7f1e3297687c757ddddf199e46edbe7`.
  It includes both-VM/CLI checks, compiled UI/recovery/images, Expert/Topics,
  personality and final BASELINE/application allowlists.
- The run started on copied ELIZA source before the separately verified
  copied-source hash precheck was added to the unified runner. ELIZA application
  and all other suite code were unchanged. The hash precheck subsequently passed
  on the published source; hosted CI reruns the complete current entry point.
- Personality:118 checks, round:1812, isolation:38 and response-policy:136 pass
  in each evaluator. Final BASELINE suites pass in each evaluator; the explicit
  application allowlist contains73 files/1470106 bytes. No aggregate unique
  assertion count is claimed because suites intentionally overlap.
- Initial [hosted CI](https://github.com/treytomes/wdos-nlp/actions/runs/51139997835)
  failed on missing `/tmp/opencode` and synthetic-merge commit reference checking.
  Setup now creates the fixture root and checks only actual PR-head commits.
  [Corrected hosted CI](https://github.com/treytomes/wdos-nlp/actions/runs/51142083383)
  **PASS**: reference job5s, complete tests14m39s, no retries/skips.
  This independently runs the complete current entry point on GitHub's Node24
  runner at source `c39e2aaf634d9429f75c04dc22e86c5a75998af5`.
- That successful run did not upload its hidden evidence directory because
  upload-artifact excludes hidden files by default. Hidden-file upload is now
  explicit; artifact retention on the updated workflow needs a fresh run.
  Successful hosted logs remain available at the linked run. The Node20 action
  deprecation annotations do not negate the pass; actions ran on Node24.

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
