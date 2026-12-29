import assert from 'node:assert/strict';
/** Validate orchestration summaries, independently of the underlying VM parser. */
export function validateSummary(stdout,pattern,count) {
  assert.ok(count>0,'zero expected checks');
  assert.ok(!/^(?:\s*FAIL\b|\s*error:)|unexpected error/gmu.test(stdout),'runtime failure');
  const summaries=[...stdout.matchAll(/^.*?(\d+)\/(\d+).*checks pass[^\n]*$/gmu)];
  assert.equal(summaries.length,1,'missing/duplicate suite summaries (registration leakage)');
  assert.equal(Number(summaries[0][1]),count,'failed/zero/wrong checks');
  assert.equal(Number(summaries[0][2]),count,'missing/extra checks');
  assert.match(summaries[0][0],pattern,'wrong/missing suite identity');
}
export function checkSummaryValidator() {
  const good='compiled/example: 5/5 checks pass\n',pattern=/^compiled\/example:/u;
  validateSummary(good,pattern,5);
  for(const bad of ['',good+good,'compiled/example: 0/0 checks pass\n',
    'compiled/example: 4/5 checks pass\n','compiled/example: 5/6 checks pass\n',
    'compiled/other: 5/5 checks pass\n','error: broken\n'+good,
    'FAIL assertion\n'+good])
    assert.throws(()=>validateSummary(bad,pattern,5));
  return 9;
}
