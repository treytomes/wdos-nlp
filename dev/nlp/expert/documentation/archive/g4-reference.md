# G4: independent rounding reference vectors

**G4 closed 2026-12-17 for approved bounded policy G4-D1.**
The reference vectors, explicit deviations and public query/forward/proof
regressions are established. No rounding implementation or limits changed.

## Reference identity and capture

- micro-expert source revision:
  `274dda965bd1fdadc7274c6241abef9d8d3267a8`.
- Actual installed runtime: **MiniScript 2.0.0, C++ (goto)**, built
  October 22, 2026, 14:46:15.
- Executable SHA-256:
  `62d64cb4bde00dea84c0114156b5db90a05744a9aaca8e94f9da5b61198b84f7`.
- `dev/nlp/expert/g4-inputs.json`: 40 independently selected expressions.
- `dev/nlp/expert/g4-reference.json`: captured outcomes, source/runtime/driver
  hashes, exact finite mantissas/exponents and raw capture hashes.

The runner extracts only the pinned `triples.ms` and `temporal.ms` into a fresh
temporary directory. Each expression is parsed by the real reference `termOf`
and evaluated by its real `evaluate` function. Only local standard-library
import paths are available. No `.env`, service registry, personal startup,
downloads or engine modifications are used.

Every case runs in a separate process with EOF stdin and a 5s/64KiB bound.
It must exit successfully, have empty stderr and emit the exact completion
marker. MiniScript's exit status alone cannot certify completed execution.

Normal MiniScript printing can hide precision differences. Finite results are
therefore recorded as **signed integer mantissa × 2^exponent**, using binary
normalization and a 2^52 mantissa scale. The reference itself verifies that
parsing the printed integer and reconstructing the value returns its actual
result. Zero sign is deliberately normalized, not claimed as signed-zero parity.
NaN and no-value are distinct outcomes.

## Reproduce or compare

From the lisp-wdos root:

```sh
# Fresh temporary captures; does not change frozen vectors:
node dev/nlp/expert/capture-g4-reference.mjs
# Explicitly replace vectors after reviewing the reference/runtime identity:
node dev/nlp/expert/capture-g4-reference.mjs --write
# Evaluate all frozen inputs in both actual wdos VMs:
node dev/nlp/expert/compare-g4-vectors.mjs
```

Capture defaults to the installed binary under sibling
`micro-expert/3rd-party/miniscript-linux`. `MICRO_EXPERT_ROOT` and explicit
`MINISCRIPT_EXE_PATH` override it; the script never reads `.env`.
Comparison requires only the frozen vectors and the normal `WDOS_ROOT` runtime,
not the reference checkout/interpreter.

`g4-comparison.json` records actual outcomes for both evaluators. Comparator
success means **40 comparisons completed**, not all matched or G4 closed.
Finite comparison tolerance is max(1e-12 absolute, 1e-14 relative); outcome
kinds must agree. These are not bit-exact floating-point parity claims.
The comparator currently exercises the real domain term/value adapter, not all
query/forward/proof paths.

## Observed results

Both actual wdos evaluators match **32/40** vectors within the stated comparison
policy. The same eight differences occur in both:

| Input category | Actual MiniScript result | Current wdos policy |
| --- | --- | --- |
| `round(2.567,1.9)` | 2.6 | No value: precision must be integral |
| `round(125,-1.9)` | 130 | No value: precision must be integral |
| Precision 13/15 | Numeric result at the requested precision | No value: precision exceeds 12 |
| Precision 16/100 | Same observed result as precision 15 | No value: precision exceeds 12 |
| `round(15000000000000,-13)` | 20000000000000 | No value: precision below -12 |
| `round(1,-400)` | NaN | No value: precision below -12 |

The first two results are consistent with truncating precision toward zero;
16/100 are consistent with a positive cap at 15. These are observations from
the selected vectors, not a universal specification for every precision.

Matching vectors include:
- ±0.5/2.5/3.5 ties and values immediately above/below a half.
- Positive/negative decimal boundaries such as 1.005 and 2.675.
- Negative integral precision within our bounds.
- Documented 2.567→2.57 and nested Fahrenheit/Celsius arithmetic.
- Large/small finite inputs and zero.
- Unresolved value/precision, text operands and division by zero: **no value**.

Ordinary ties establish half-away-from-zero behavior for this reference build.
The 1.005 cases also expose binary decimal scaling: the reference and both wdos
adapters produce ±1 at two places, not a decimal-arithmetic assumption of ±1.01.

## Approved decision G4-D1 and enforcing acceptance

The owner approved retaining integral **-12..12**, half-away ties and no value
for unsupported precision/invalid arithmetic. The shipped conversion precision
is 6; fractional truncation can hide mistakes and successful NaN is not useful.
[Migration history](migration-history.md#g4-d1--approved-bounded-rounding-policy-2026-12-17)
records the rejected wider-host alternative and future revisit triggers.
Any later compatibility policy must be selected explicitly and cannot silently
change this default.

`dev/nlp/expert/g4-policy.json` records the approval, eight reasons and the
SHA-256 of the 40 semantic reference records. `g4-fixtures.mjs` builds/checks
`test/g4-vectors.lisp` from these **independent** expected values and approved
refusals; it never computes expected values from the expert runtime.

```sh
node dev/nlp/expert/g4-fixtures.mjs
node dev/nlp/expert/run-phase6.mjs --suite g4-vectors
node dev/nlp/run-expert-tests.mjs --suite g4-vectors
```

Each of 40 separately registered cases has 24 checks, **960/960 in each actual
evaluator**. The suite exercises direct binding equality, actual registered rules,
queries, selected/default proofs, forward inference, repeat inference and
post-forward queries/proofs. Finite answers are checked against captured binary
results with the stated tolerance; the eight deviations are explicitly empty
streams, not numeric matches. Original no-value cases remain distinct from them.
Unsafe free-operand rules refuse registration; text operands/zero division/
unsupported precision produce no bindings, proofs or derived facts. Authored
facts remain unchanged and any derived conclusion is ground.

The unified runner and staged-delivery allowlist include the enforcing suite and
frozen records/policy. Fixture drift or unreviewed reference outcomes refuse.
Comparison-only output still correctly says 32/40 reference matches; the 960
checks establish our approved contract, not a claim that all 40 match MiniScript.
The first full-catalog run passed G4 in both VMs but hit an aggregate CLI
orchestration timeout later; `phase-6.md` records that failure and the outer
budget correction. The explicit corrected rerun passed **6438/6438 checks,
64 isolated runs**, including both G4 suites and all CLI/console checks.

This closes G4 for the supported policy and sampled reference build. C#,
additional MiniScript platforms, signed zero, unlimited precision and every
floating-point input are not implied. New requirements can reopen the **decision**
with new independent vectors rather than retroactively mislabeling these results.
