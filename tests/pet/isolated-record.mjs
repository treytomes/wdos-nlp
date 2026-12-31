/** Independent decoder for ONE isolated VM. Never infer IDs from totals. */
export function parseIsolated(text, row, size) {
  const {vm, suite, case: fixture, checks, coveredLines} = row;
  const name = `${suite}/${fixture}`;
  function requireRecord(ok, reason) {
    if (!ok) throw Error(`${vm} ${name}: ${reason}`);
  }
  requireRecord(typeof text === 'string' && Number.isSafeInteger(checks) && checks > 0 &&
    Number.isSafeInteger(size) && size > 0, 'invalid input');
  const lines = text.split(/\r?\n/u).map(s => s.replace(/^(?:> )+/u, '').trim()).filter(Boolean);
  requireRecord(lines.length === checks + 4, 'unexpected transcript length');
  const assertions = lines.slice(0, checks), prefix = `PASS  ${fixture}: `;
  requireRecord(assertions.every(s => s.startsWith(prefix) && s.length > prefix.length), 'assertion');
  const [summary, path, coverage, end] = lines.slice(checks);
  requireRecord(summary === `== RESULT: ${checks}/${checks} checks passed ==`, 'summary');
  requireRecord(path === `"/home/tests/pet/test-${suite}.lisp"`, 'test path');
  requireRecord(end === 'PET_COVERAGE_COMPLETE', 'completion');
  requireRecord(/^\(PET_COVERAGE(?: (?:0|[1-9][0-9]*))*\)$/u.test(coverage), 'hit list');
  const hits = coverage.slice(1, -1).split(' ').slice(1).map(Number);
  requireRecord(hits.length === coveredLines && hits.every((id, i) =>
    id < size && (!i || id > hits[i - 1])), 'hit count, range or order');
  return {vm, suite, name, checks, hits, assertions};
}
