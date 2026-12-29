/** Compare independent captured vectors with both actual VMs; differences are not passes. */
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
const project=resolve(here,'../../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
assert.equal(process.argv.length,2,'usage: compare-g4-vectors.mjs (no arguments)');
const reference=JSON.parse(readFileSync(resolve(here,'g4-reference.json'),'utf8'));
assert.equal(reference.records.length,40);
assert.equal(createHash('sha256').update(readFileSync(resolve(here,'g4-inputs.json'))).digest('hex'),
  reference.inputsSha256,'frozen input list changed');
if(process.env.EXPERT_G4_CHILD!=='1') {
  const comparisons=[];
  for(const vm of ['reference','compiled']) {
    const result=spawnSync(process.execPath,[fileURLToPath(import.meta.url)],{
      cwd:project,encoding:'utf8',timeout:90000,maxBuffer:1048576,
      env:{...process.env,WDOS_ROOT:wdos,EXPERT_G4_CHILD:'1',EXPERT_G4_VM:vm},
    });
    assert.ifError(result.error);assert.equal(result.status,0,result.stdout+result.stderr);
    assert.equal(result.stderr,'');
    const marker=result.stdout.match(/^G4 RECORD (.+)$/mu);assert.ok(marker,result.stdout);
    const record=JSON.parse(marker[1]);assert.equal(record.comparisons.length,40);
    comparisons.push(record);
    console.log(`${vm}: ${record.matches}/40 matching; ${40-record.matches} differences recorded (not parity acceptance)`);
  }
  writeFileSync(resolve(here,'g4-comparison.json'),JSON.stringify({
    comparedOn:new Date().toISOString(),wdos,
    tolerance:'finite values: max(1e-12 absolute, abs(reference)*1e-14 relative); outcome kinds must agree',
    referenceExecutableSha256:reference.executableSha256,comparisons,
  },null,2)+'\n');
} else {
  const vm=process.env.EXPERT_G4_VM;assert.ok(['reference','compiled'].includes(vm));
  const program=['(require "/home/nlp/expert/domain/goals.lisp")',
    ...reference.records.map(item=>`(guard (e (#t (display "G4 ${item.id} ERROR\\n")))
      (let ((answer (%expert-domain-value (%expert-domain-term ${JSON.stringify(item.expression)} 0) '() 0)))
        (display "G4 ${item.id} ")
        (if answer (begin (display "VALUE ") (write (car answer))) (display "NOVALUE"))
        (newline)))`)].join('\n');
  const {runTranscript}=await import('./vm-host.mjs');
  const text=await runTranscript(wdos,project,vm,
    ['(run-file "/home/g4-vectors.lisp")'],false,{'/home/g4-vectors.lisp':program});
  assert.ok(!/error:|unexpected error|warning:/u.test(text),text);
  const observations=[...text.matchAll(/^(?:> )?G4 ([a-z0-9-]+) (VALUE|NOVALUE|ERROR)(?: ([^\n]+))?$/gmu)];
  assert.equal(observations.length,40,text);
  const byId=new Map(observations.map(x=>[x[1],x]));assert.equal(byId.size,40);
  const comparisons=reference.records.map(item=>{
    const actual=byId.get(item.id);assert.ok(actual,item.id);
    const outcome=actual[2]==='NOVALUE'?{kind:'no-value'}:
      actual[2]==='ERROR'?{kind:'error'}:{kind:'finite',written:actual[3]};
    let expectedValue=item.outcome.kind==='finite'
      ?Number(item.outcome.mantissa)*2**item.outcome.exponent:null,actualValue=null,match=false;
    if(item.outcome.kind==='finite'&&outcome.kind==='finite') {
      const parts=outcome.written.split('/');
      actualValue=parts.length===2?Number(parts[0])/Number(parts[1]):Number(outcome.written);
      assert.ok(Number.isFinite(expectedValue)&&Number.isFinite(actualValue),item.id);
      match=Math.abs(expectedValue-actualValue)<=Math.max(1e-12,Math.abs(expectedValue)*1e-14);
    } else match=item.outcome.kind===outcome.kind;
    return {id:item.id,expression:item.expression,expected:item.outcome,actual:outcome,
      expectedValue,actualValue,match};
  });
  console.log('G4 RECORD '+JSON.stringify({vm,matches:comparisons.filter(x=>x.match).length,comparisons}));
}
