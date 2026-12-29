/** Additive current catalog. The historical 9092 cases, oracles and budgets are unchanged. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,writeFileSync,mkdtempSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {project,hash,json} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
import {checkPhase12Runtime} from './phase12-runtime.mjs';
assert.ok(process.env.WDOS_ROOT);
assert.ok(process.argv.length===2||(process.argv.length===3&&process.argv[2]==='--plan'));
const wdos=resolve(process.env.WDOS_ROOT);
assert.ok(process.env.WDOS_PHASE12_ROOT,'explicit current Phase12 frozen runtime required');
const current=resolve(process.env.WDOS_PHASE12_ROOT);
assert.equal(hash(readFileSync(resolve(wdos,'runtime-snapshot.json'))),json('phase11-pins.json').runtimeManifestSha256);
checkPhase12Runtime(current);
const planning=spawnSync(process.execPath,['dev/nlp/expert/catalog-phase11.mjs','--plan'],
  {cwd:project,encoding:'utf8',timeout:90000,maxBuffer:1048576});
assert.ifError(planning.error);assert.equal(planning.status,0,planning.stderr);assert.equal(planning.stderr,'');
const baseline=JSON.parse(planning.stdout);
assert.equal(baseline.length,113);assert.equal(baseline.reduce((n,p)=>n+p.count,0),9092);
const extra=Object.entries({providers:112,online:109,transport:59}).flatMap(([suite,count])=>
  ['reference','compiled'].map(vm=>({name:'phase12-'+suite,suite,vm,count,timeoutMs:90000,script:'run-phase12.mjs'})));
extra.push({name:'phase12-host',vm:'host',count:33,timeoutMs:90000,script:'check-phase12-host.mjs'},
  {name:'phase12-cli',vm:'compiled',count:6,timeoutMs:540000,script:'check-phase12-cli.mjs'},
  {name:'phase12-cancellation',vm:'compiled',count:2,timeoutMs:180000,script:'check-phase12-cancellation.mjs'});
extra.push(...['reference','compiled'].map(vm=>({name:'phase12-endpoints',vm,count:656,
  timeoutMs:90000,script:'check-phase12-endpoints.mjs',args:[vm]})),
  {name:'phase12-origins',vm:'host',count:14,timeoutMs:90000,script:'check-phase12-origins.mjs'});
for(const [name,count,timeoutMs] of [
  ['vm-acceptance',280,240000],['native-acceptance',120,180000],
  ['native-forecast',144,180000],['native-geocode',104,180000],
  ['native-debugger',68,120000],['network-fixture',46,120000],
  ['network-pending',92,180000],['redirect-policy',6,120000],
  ['runtime-network',42,120000],
])extra.push({name:'phase12-'+name,
  vm:name==='runtime-network'?'host':['native-debugger','network-fixture','network-pending'].includes(name)?'compiled':'mixed',
  count,timeoutMs,script:'check-phase12-'+name+'.mjs'});
const plan=[...baseline,...extra];
assert.equal(plan.length,134);assert.equal(plan.reduce((n,p)=>n+p.count,0),11921);
if(process.argv[2]==='--plan')console.log(JSON.stringify(plan));
else {
  const output=mkdtempSync('/tmp/opencode/expert-phase12-full-'),paths=[];
  function tree(dir) {
    for(const e of readdirSync(resolve(project,dir),{withFileTypes:true})) {
      assert.ok(!e.isSymbolicLink());const p=dir+'/'+e.name;
      if(e.isDirectory())tree(p);else if(e.isFile())paths.push(p);
    }
  }
  tree('nlp/expert');tree('tests/expert');tree('dev/nlp/expert');paths.push('dev/nlp/run-expert-tests.mjs');
  for(const peer of ['eliza','vader','lemma','delivery'])tree('nlp/'+peer);
  const snapshot=()=>({...Object.fromEntries(paths.sort().map(p=>[p,hash(readFileSync(resolve(project,p)))])),
    ...Object.fromEntries(Object.entries(runtimeInputs(wdos)).map(([p,h])=>['PHASE11_ROOT/'+p,h])),
    ...Object.fromEntries(Object.entries(runtimeInputs(current)).map(([p,h])=>['PHASE12_ROOT/'+p,h]))});
  const before=snapshot(),records=[];
  writeFileSync(resolve(output,'plan.json'),JSON.stringify(plan,null,2)+'\n');
  const old=spawnSync(process.execPath,['dev/nlp/expert/catalog-phase11.mjs'],
    {cwd:project,encoding:'utf8',timeout:baseline.reduce((n,p)=>n+p.timeoutMs,0)+180000,
      maxBuffer:1048576,env:{...process.env,WDOS_ROOT:wdos}});
  writeFileSync(resolve(output,'baseline.stdout'),old.stdout??'');writeFileSync(resolve(output,'baseline.stderr'),old.stderr??'');
  assert.ifError(old.error);assert.equal(old.status,0,old.stdout+old.stderr);assert.equal(old.stderr,'');
  const capture=/PHASE11 TOTAL: 9092\/9092; 113 validated runs; \d+ unchanged inputs; (\S+)/u.exec(old.stdout);
  assert.ok(capture,old.stdout);
  const oldEvidence=JSON.parse(readFileSync(resolve(capture[1],'evidence.json'),'utf8'));
  assert.equal(oldEvidence.status,0);assert.equal(oldEvidence.checks,9092);
  assert.equal(oldEvidence.records.length,113);
  for(let i=0;i<baseline.length;i++) {
    const p=baseline[i],r=oldEvidence.records[i];
    assert.equal(r.name,p.name);assert.equal(r.vm,p.vm);assert.equal(r.count,p.count);
    assert.equal(r.status,0);assert.equal(r.summaryValidated,true);
  }
  records.push(...oldEvidence.records);
  for(const p of extra) {
    const flags=p.args??(p.suite?['--vm',p.vm,'--suite',p.suite]:[]);
    const r=spawnSync(process.execPath,['dev/nlp/expert/'+p.script,...flags],
      {cwd:project,encoding:'utf8',timeout:p.timeoutMs,maxBuffer:1048576,env:{...process.env,WDOS_ROOT:current}});
    writeFileSync(resolve(output,p.name+'-'+p.vm+'.stdout'),r.stdout??'');
    writeFileSync(resolve(output,p.name+'-'+p.vm+'.stderr'),r.stderr??'');
    assert.ifError(r.error);assert.equal(r.status,0,r.stdout+r.stderr);assert.equal(r.stderr,'');
    assert.match(r.stdout,new RegExp(`${p.count}/${p.count}`));
    assert.ok(!/^\s*(?:error:|FAIL\b)/gmu.test(r.stdout));
    records.push({...p,runtime:'phase12-final',status:r.status,signal:r.signal,error:null,summaryValidated:true});
    writeFileSync(resolve(output,'cases.json'),JSON.stringify(records,null,2)+'\n');
    process.stdout.write(r.stdout);
  }
  const after=snapshot();assert.deepEqual(after,before,'full-catalog inputs changed');
  writeFileSync(resolve(output,'evidence.json'),JSON.stringify({before,after,plan,records,status:0,
    checks:11921,historicalRuntime:wdos,currentRuntime:current,
    scope:'Historical9092/case budgets unchanged on the original pin +2829 Phase12 checks/cases on its final pin; automated models are not physical Tauri evidence.'},null,2)+'\n');
  console.log(`PHASE12 TOTAL: 11921/11921; 134 validated runs; ${Object.keys(before).length} unchanged inputs; ${output}`);
}
