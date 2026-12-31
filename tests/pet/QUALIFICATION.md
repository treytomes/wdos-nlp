# Pet performance qualification (#47)

This diagnostic compares two coverage modes. It does not run on a pull request,
replace Pet CI, establish application correctness, or change release requirements.

## Before dispatch

1. Land grouped reasoning (#44) and this separate harness on `main`. GitHub
   requires the [manual workflow](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)
   on the default branch. Check the required main jobs independently.
2. Prepare the seven reviewed grouped coverage files on top of that exact main
   revision. Review `check-qualification-target.mjs` against the proposed diff.
   It pins both paths and contents. No additional changes, including workarounds
   for a changed base. If main moves, review the new base and rebuild the candidate.
   A changed tool, host, fixture census, point map or exclusions needs fresh review.
3. Use an approved same-repository commit, not a fork or arbitrary code. Verify
   the published candidate SHA, available runner allowance and no pending run.
   Obtain approval for dispatch. Concurrency serializes runs, not duplicate requests.
4. In Actions → Pet Performance Qualification → Run workflow, use **main** for
   the workflow and paste the reviewed 40-character lowercase candidate SHA.
   The dispatched main commit supplies the harness, not the candidate branch.

## Local diagnostic

Use Node 24, GNU time at `/usr/bin/time` and the existing Pet WDOS checkout at
`ada94ca2da7548049b071f3218b218fcb2996ddb` with prepared assets. Put each checkout
and output outside the others. From the harness root:

```sh
export WDOS_ROOT=/absolute/path/to/pinned-wdos
candidate=/absolute/path/to/coverage-candidate
sha=$(git -C "$candidate" rev-parse HEAD)
node tests/pet/measure-coverage.mjs layout "$candidate" "$sha" /tmp/pet-layout-new
```

Use a new output directory each time. Only `layout` allows an uncommitted
candidate. It compares 4 fixtures / 49 assertions per evaluator per mode and
reports no project percentage or savings. Local CLI callers must review candidate
contents themselves; the ancestry and seven-file gate is an additional hosted step.
`full` is expensive: use the approved overnight route, not a routine daytime check.

## Reading evidence

Fresh processes: reference isolated, reference grouped, compiled grouped,
compiled isolated. Every arm includes startup and evidence writes. GNU time
records elapsed, user and system seconds and process maximum RSS in KiB, not total
host RAM. `starts` counts returned VM transcripts (97 or 57 on success), not OS
processes. Timing differences are observations, not thresholds. Positive
`isolatedMinusGroupedSeconds` means less elapsed time for grouped coverage only.

Check run status, workflow and candidate SHAs, runtime, attempt and artifact.
The 30-day bundle contains dispatch metadata, manifest, check sums, raw arm
outputs and either a result or a failure record. Replay checksums and compare the
saved result to `readMeasurements` before relying on a downloaded success. The
reader checks transcript identity/order/count, independently decodes isolated
output and compares it against grouped records parsed by the reviewed host.
Check hashes against the approved sources; checksums are not signatures.

A failed child stops subsequent launches. A failed comparison cannot publish
savings. The upload step can retain validated failed measurements; preflight
failures, timeouts or incomplete writes may leave only Actions logs. Do not
interpret missing evidence or a green required CI run as a qualification pass.
