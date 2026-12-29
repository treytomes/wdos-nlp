/** Current unified catalog: frozen old8626 plus Phase11, without rewriting historical manifests/runners. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync,mkdtempSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {project,hash,json} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
assert.ok(process.env.WDOS_ROOT);const wdos=resolve(process.env.WDOS_ROOT);
assert.equal(hash(readFileSync(resolve(wdos,'runtime-snapshot.json'))),json('phase11-pins.json').runtimeManifestSha256);
assert.ok(process.argv.length===2||(process.argv.length===3&&process.argv[2]==='--plan'));
const old=spawnSync(process.execPath,['dev/nlp/run-expert-tests.mjs','--plan'],{cwd:project,encoding:'utf8',timeout:90000,maxBuffer:1048576});
assert.ifError(old.error);assert.equal(old.status,0,old.stderr);assert.equal(old.stderr,'');
const baseline=JSON.parse(old.stdout);assert.equal(baseline.length,101);assert.equal(baseline.reduce((n,x)=>n+x.count,0),8626);
const extra=Object.entries({'phase11-documents':53,'phase11-requests':35,'phase11-replies':50,'phase11-admission':47,'phase11-uid':40})
  .flatMap(([name,count])=>['reference','compiled'].map(vm=>({name,vm,count,timeoutMs:90000,script:'run-phase11.mjs'})));
extra.push({name:'phase11-cli',vm:'compiled',count:10,timeoutMs:900000,script:'check-phase11-cli.mjs'},
  {name:'phase11-uid-cli',vm:'compiled',count:6,timeoutMs:540000,script:'check-phase11-uid-cli.mjs'});
const plan=[...baseline,...extra];assert.equal(plan.length,113);assert.equal(plan.reduce((n,x)=>n+x.count,0),9092);
if(process.argv[2]==='--plan')console.log(JSON.stringify(plan));
else{
  const output=mkdtempSync('/tmp/opencode/expert-phase11-full-'),paths=[];
  function tree(dir){for(const e of readdirSync(resolve(project,dir),{withFileTypes:true})){
    assert.ok(!e.isSymbolicLink());const p=dir+'/'+e.name;
    if(e.isDirectory())tree(p);else if(e.isFile())paths.push(p);
  }}
  tree('nlp/expert');tree('tests/expert');tree('dev/nlp/expert');paths.push('dev/nlp/run-expert-tests.mjs');
  const snapshot=()=>({...Object.fromEntries(paths.sort().map(p=>[p,hash(readFileSync(resolve(project,p)))])),
    ...Object.fromEntries(Object.entries(runtimeInputs(wdos)).map(([p,h])=>['WDOS_ROOT/'+p,h]))});
  const before=snapshot(),records=[];writeFileSync(resolve(output,'plan.json'),JSON.stringify(plan,null,2)+'\n');
  const timeoutMs=baseline.reduce((n,x)=>n+x.timeoutMs,0)+60000;
  const r=spawnSync(process.execPath,['dev/nlp/run-expert-tests.mjs'],{cwd:project,encoding:'utf8',
    timeout:timeoutMs,maxBuffer:1048576,env:{...process.env,WDOS_ROOT:wdos,EXPERT_VALIDATION_REPORT:resolve(output,'baseline-cases.json')}});
  writeFileSync(resolve(output,'baseline.stdout'),r.stdout??'');writeFileSync(resolve(output,'baseline.stderr'),r.stderr??'');
  writeFileSync(resolve(output,'evidence.json'),JSON.stringify({before,after:snapshot(),status:r.status,error:r.error?.message??null},null,2)+'\n');
  assert.ifError(r.error);assert.equal(r.status,0,r.stdout+r.stderr);assert.equal(r.stderr,'');
  assert.match(r.stdout,/EXPERT TOTAL: 8626\/8626 checks; 101 isolated runs;/u);
  const oldRecords=JSON.parse(readFileSync(resolve(output,'baseline-cases.json')));
  assert.equal(oldRecords.length,101);
  for(let i=0;i<101;i++){const got=oldRecords[i],p=baseline[i];
    assert.deepEqual({name:got.name,vm:got.vm,count:got.count,timeoutMs:got.timeoutMs},p);
    assert.equal(got.status,0);assert.equal(got.signal,null);assert.equal(got.error,null);assert.equal(got.summaryValidated,true);
  }
  records.push(...oldRecords);
  for(const p of extra){
    const flags=p.script==='run-phase11.mjs'?['--vm',p.vm,'--suite',p.name]:[];
    const start=Date.now(),x=spawnSync(process.execPath,['dev/nlp/expert/'+p.script,...flags],{
      cwd:project,encoding:'utf8',timeout:p.timeoutMs,maxBuffer:1048576,env:{...process.env,WDOS_ROOT:wdos}});
    writeFileSync(resolve(output,p.name+'-'+p.vm+'.stdout'),x.stdout??'');writeFileSync(resolve(output,p.name+'-'+p.vm+'.stderr'),x.stderr??'');
    const record={...p,status:x.status,signal:x.signal,error:x.error?.message??null,wallMs:Date.now()-start,summaryValidated:false};
    records.push(record);writeFileSync(resolve(output,'cases.json'),JSON.stringify(records,null,2)+'\n');
    assert.ifError(x.error);assert.equal(x.status,0,x.stdout+x.stderr);assert.equal(x.stderr,'');
    assert.match(x.stdout,new RegExp(`${p.count}/${p.count}`));assert.ok(!/error:|^FAIL\b/m.test(x.stdout));
    record.summaryValidated=true;process.stdout.write(x.stdout);
  }
  const after=snapshot();assert.deepEqual(after,before,'frozen full inputs moved');
  writeFileSync(resolve(output,'cases.json'),JSON.stringify(records,null,2)+'\n');
  writeFileSync(resolve(output,'evidence.json'),JSON.stringify({before,after,plan,records,status:0,checks:9092,
    scope:'Old8626 unchanged + new466; all original per-case and VM budgets preserved; no original-source execution.'},null,2)+'\n');
  console.log(`PHASE11 TOTAL: 9092/9092; 113 validated runs; ${Object.keys(before).length} unchanged inputs; ${output}`);
}
