/** Plans by default. --run executes frozen copies and retains every failure. */
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,lstatSync,writeFileSync,cpSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {hash,project} from './phase7-common.mjs';
import {checkPhase12Runtime} from './phase12-runtime.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
import {plan,physical} from './release-plan.mjs';
const args=process.argv.slice(2),gates=[];
assert.ok(!args.length||args[0]==='--run','run-phase15.mjs [--run [--gate ID ...]]');
for(let i=1;i<args.length;i+=2){
  assert.ok(args[i]==='--gate'&&args[i+1]&&plan.some(item=>item.id===args[i+1])&&
    !gates.includes(args[i+1]),'Unknown/duplicate gate; no matching checks');
  gates.push(args[i+1]);
}
const selectedPlan=gates.length?plan.filter(item=>gates.includes(item.id)):plan;
if(!args.length) {
  console.log(JSON.stringify({status:'acceptance deferred',plan,physical,requires:
    ['WDOS_ROOT=historical Phase11 pin','WDOS_PHASE12_ROOT=current frozen runtime','explicit --run']},null,2));
} else {
  assert.ok(process.env.WDOS_ROOT&&process.env.WDOS_PHASE12_ROOT,'Both frozen runtime paths required');
  const old=resolve(process.env.WDOS_ROOT),current=resolve(process.env.WDOS_PHASE12_ROOT);
  checkPhase12Runtime(current);
  const evidence=mkdtempSync('/tmp/opencode/expert-phase15-'),stage=resolve(evidence,'stage');
  mkdirSync(stage);
  for(const path of ['nlp/expert','tests/expert','docs/expert','vscode-ext/expert','dev/nlp/expert','nlp/eliza','nlp/vader','nlp/lemma','nlp/delivery']) {
    mkdirSync(resolve(stage,path,'..'),{recursive:true});
    cpSync(resolve(project,path),resolve(stage,path),{recursive:true,filter:p=>{
      assert.ok(!lstatSync(p).isSymbolicLink(),'Source symlink refused');return !p.split('/').at(-1).startsWith('.');
    }});
  }
  cpSync(resolve(project,'dev/nlp/run-expert-tests.mjs'),resolve(stage,'dev/nlp/run-expert-tests.mjs'));
  const snapshot=()=>{
    const files={};
    const walk=dir=>{for(const e of readdirSync(dir,{withFileTypes:true})) {
      const p=resolve(dir,e.name);if(e.isDirectory())walk(p);else files[p.slice(stage.length+1)]=hash(readFileSync(p));
    }};walk(stage);
    return {files,old:runtimeInputs(old),current:runtimeInputs(current)};
  };
  const before=snapshot(),records=[];let failed=false;
  writeFileSync(resolve(evidence,'plan.json'),JSON.stringify({plan:selectedPlan,physical},null,2)+'\n');
  for(const item of selectedPlan) {
    const result=spawnSync(process.execPath,[resolve(stage,'dev/nlp/expert',item.script)],{
      cwd:stage,encoding:'utf8',timeout:item.timeout,maxBuffer:4194304,
      env:{PATH:'/usr/bin:/bin',HOME:evidence,WDOS_ROOT:item.runtime==='historical'?old:current,WDOS_PHASE12_ROOT:current}
    });
    writeFileSync(resolve(evidence,item.id+'.stdout'),result.stdout||'');
    writeFileSync(resolve(evidence,item.id+'.stderr'),result.stderr||'');
    const pass=!result.error&&result.status===0&&!result.stderr&&
      (!item.expected||result.stdout.includes(item.expected));
    records.push({...item,status:result.status,signal:result.signal,error:result.error?.message||null,pass});
    if(!pass)failed=true;console.log(`${item.id}: ${pass?'PASS':'FAIL'}`);
  }
  const after=snapshot(),unchanged=JSON.stringify(before)===JSON.stringify(after);if(!unchanged)failed=true;
  writeFileSync(resolve(evidence,'manifest.json'),JSON.stringify({before,after,unchanged,records,physical,
    selectedGates:gates.length?gates:null,allPlannedGates:gates.length===0,
    status:failed?'automated refusal':gates.length?'selected automated gates passed; full plan/physical gates pending':
      'automated candidate passed; physical gates still pending',
    fullParity:false,scope:'Historical and current runtime pins stay distinct. No physical/live HTTP gates executed; no total-count equivalence or speed superiority claim.'
  },null,2)+'\n');
  console.log(`Phase15 evidence: ${evidence}/manifest.json`);if(failed)process.exitCode=1;
}
