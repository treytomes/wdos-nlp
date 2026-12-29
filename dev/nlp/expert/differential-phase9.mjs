/** Source-free actual target corpus, each case/VM a fresh bounded child. */
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {json,project} from './phase7-common.mjs';
import {targetDriver} from './phase9-drivers.mjs';
import {runTranscript} from './vm-host.mjs';
const corpus=json('phase9-corpus.json'),args=process.argv.slice(2);
assert.ok(args.length===0||(args.length===4&&args[0]==='--vm'&&['reference','compiled'].includes(args[1])
  &&args[2]==='--case'),'invalid differential selection');
const selected=args.length?corpus.cases.filter(c=>c.id===args[3]):corpus.cases;
assert.ok(selected.length,'no matching case');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
if(args.length) {
  const c=selected[0],path='/home/tests/expert/test/phase9-case.lisp';
  const text=await runTranscript(wdos,project,args[1],[`(run-file "${path}")`],false,{[path]:targetDriver(c)});
  assert.ok(!/^(?:> )?\s*(?:error:|FAIL)|warning:/gmu.test(text),text);
  assert.equal(text.match(new RegExp(`^(?:> )?P9 ${c.id} (.*)$`,'mu'))?.[1],c.expected,text);
  assert.equal((text.match(/^(?:> )?P9 END$/gmu)??[]).length,1,text);
  console.log(`${args[1]}/${c.id}: PASS`);
} else {
  for(const vm of ['reference','compiled'])for(const c of selected) {
    const result=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--vm',vm,'--case',c.id],{
      cwd:project,encoding:'utf8',timeout:90000,maxBuffer:1048576,env:{...process.env,WDOS_ROOT:wdos}});
    assert.ifError(result.error);assert.equal(result.status,0,result.stdout+result.stderr);
    assert.equal(result.stderr,'');process.stdout.write(result.stdout);
  }
  console.log('Phase9 differential targets: 24/24 independent case/VM checks pass');
}
