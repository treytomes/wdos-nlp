/** Build/check enforcing fixtures from frozen independent vectors + approved deviations. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
const project=resolve(here,'../../..');
assert.ok(process.argv.slice(2).every(x=>x==='--write')&&process.argv.length<=3,'usage: g4-fixtures.mjs [--write]');
const reference=JSON.parse(readFileSync(resolve(here,'g4-reference.json'),'utf8'));
const policy=JSON.parse(readFileSync(resolve(here,'g4-policy.json'),'utf8'));
const records=reference.records.map(({id,expression,outcome})=>({id,expression,outcome}));
assert.equal(createHash('sha256').update(JSON.stringify(records)).digest('hex'),policy.referenceRecordsSha256,
  'reference records changed: review independently before updating expectations');
assert.equal(records.length,40);assert.equal(Object.keys(policy.intentionalDeviations).length,8);
const number=outcome=>{
  const mantissa=BigInt(outcome.mantissa),exponent=outcome.exponent;
  return exponent>=0?String(mantissa*2n**BigInt(exponent)):
    String(mantissa)+'/'+String(2n**BigInt(-exponent));
};
const lines=[';;; Generated from frozen independent reference records and owner-approved policy.',
  ';;; Do not replace expected values with outputs from the expert implementation.'];
for(const item of records) {
  const deviates=Object.hasOwn(policy.intentionalDeviations,item.id);
  const finite=item.outcome.kind==='finite'&&!deviates;
  assert.ok(deviates||['finite','no-value'].includes(item.outcome.kind),'unreviewed reference outcome');
  lines.push(`(define-test g4-${item.id}`,
    `  (%expert-g4-case ${JSON.stringify(item.id)} ${JSON.stringify(item.expression)} `+
    `${finite?'#t':'#f'} ${finite?number(item.outcome):'0'} `+
    `${['unresolved-value','unresolved-places'].includes(item.id)?'#t':'#f'}))`);
}
const text=lines.join('\n')+'\n';
const target=resolve(project,'tests/expert/test/g4-vectors.lisp');
if(process.argv.includes('--write'))writeFileSync(target,text);
else assert.equal(readFileSync(target,'utf8'),text,'generated independent fixture drift');
console.log('G4 fixtures: 40 frozen reference cases, eight explicitly approved deviations.');
