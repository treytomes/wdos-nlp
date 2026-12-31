/** Local #47 driver. Explicit scope, candidate directory, revision and new output directory. */
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {closeSync,mkdirSync,openSync,readFileSync,readdirSync,realpathSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {cpus,release} from 'node:os';
import {readMeasurements,readThrough} from './read-measurements.mjs';
import {measurementPlan,validateCheckout} from './measurement-plan.mjs';
import {expectedInputs} from './compare-coverage.mjs';

const args=process.argv.slice(2);
assert.equal(args.length,4,'usage: measure-coverage.mjs layout|full PROJECT SHA NEW_OUTPUT_DIR');
const [scope,root,revision,destination]=args, plan=measurementPlan(scope);
assert.match(process.version,/^v24\./u);
const project=realpathSync(root), runtime=realpathSync(process.env.WDOS_ROOT), out=resolve(destination);
const child=fileURLToPath(new URL('measure-arm.mjs',import.meta.url));
const id=randomUUID(), pin='ada94ca2da7548049b071f3218b218fcb2996ddb';
const git=(cwd,...argv)=>execFileSync('git',argv,{cwd,encoding:'utf8'}).trimEnd();
function check(dir,sha,kind) {
  assert.equal(realpathSync(git(dir,'rev-parse','--show-toplevel')),dir);
  const status=git(dir,'status','--porcelain','--untracked-files=all');
  validateCheckout(kind,sha,git(dir,'rev-parse','HEAD'),status);
  return status!=='';
}
function preflight() {
  check(runtime,pin,'full');
  const dirty=check(project,revision,scope);
  return {dirty,expected:expectedInputs(project,runtime,revision)};
}
const initial=preflight();
const path=name=>resolve(out,name), read=name=>readFileSync(path(name),'utf8');
const save=(name,obj)=>writeFileSync(path(name),JSON.stringify(obj,null,2)+'\n',{flag:'wx',mode:0o600});
const sha=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const tools=Object.fromEntries(['measure-coverage','measure-arm','read-measurements','measurement-plan','parse-timing',
  'isolated-evidence','isolated-record','compare-coverage','coverage-summary'].map(name=>
  [name,sha(new URL(`./${name}.mjs`,import.meta.url))]));
mkdirSync(out,{mode:0o700});
let completed=0;
const manifest={id,scope,plan,...initial,tools,node:process.version,kernel:release(),cpu:cpus()[0]?.model,
  started:new Date().toISOString(),method:'GNU time per fresh process including transcript and native report writes'};
save('manifest.json',manifest);
function measure({vm,mode}) {
  const key=`${vm}-${mode}`;
  const fds=['out','err','jsonl','json'].map(ext=>openSync(path(`${key}.${ext}`),'wx',0o600));
  let result;
  try {
    result=spawnSync('/usr/bin/time',['-f','%e %U %S %M %x','-o',path(key+'.time'),
      process.execPath,child,scope,vm,mode,project,runtime,id],
      {cwd:project,stdio:['ignore',...fds],env:{...process.env,LC_ALL:'C'}});
  } finally {for(const fd of fds)closeSync(fd);}
  save(key+'.exit.json',{status:result.status,signal:result.signal,error:result.error?.message});
  if(result.error)throw result.error;
  assert.equal(result.status,0,`${key} failed; inspect ${key}.err`);
  assert.deepEqual(preflight(),initial,'input changed during measurement');
}
try {
  for(const arm of plan) {
    measure(arm);
    if(completed+1<plan.length)readThrough(read,manifest,completed+1);
    completed++;
  }
  save('result.json',readMeasurements(read,manifest));
  console.log(scope==='layout'?'Layout matched (partial only)':'Complete records matched',out);
} catch(error) {
  save('failure.json',{id,scope,completed,reason:error.message.slice(0,500)});
  throw error;
} finally {
  save('checksums.json',Object.fromEntries(readdirSync(out).sort().map(name=>[name,sha(path(name))])));
}
