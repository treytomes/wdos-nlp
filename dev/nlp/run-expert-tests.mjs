/** Unified, sequential actual-VM/CLI/console acceptance. No source regeneration. */
import assert from 'node:assert/strict';
import {readFileSync,existsSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {validateSummary,checkSummaryValidator} from './expert/summary.mjs';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const catalog=[];
function add(phase,counts) {
  for(const [name,count] of Object.entries(counts))
    catalog.push({name,count,file:`tests/expert/test/test-${name}.lisp`,runner:`expert/run-phase${phase}.mjs`});
}
catalog.push({name:'compatibility',count:30,file:'tests/expert/probes/checks.lisp',runner:'expert/run-phase1.mjs'});
add('2',{'knowledge-base':90,'inference-core':137,names:7,data:6,temporal:21,'backward-chaining':164,migration:44,'load-order':12,example:5});
add('2b',{domain:233});
add('3',{'forward-chaining':124,'forward-migration':54,'domain-forward':80,'forward-family':37});
add('4',{explanation:150,persistence:50,'deferred-explanation':3,'phase4-domain':105,'phase4-storage':53,'phase4-provider':9});
add('5',{phase5:57,'phase5-entry':12,'phase5-examples':12,'phase5-family':10,'phase5-family-forward':10});
add('6',{'phase6-recovery':33,'phase6-coexistence':12,'g1-recovery':672,'g4-vectors':960,'g2-regression':50,'g2-family':121,'indexing':120});
add('8',{phase8:81,'phase8-asking':30,'phase8-options':26,'phase8-bounds':13});
add('9',{'phase9-temporal':35,'phase9-claims':30,'phase9-provenance':25,'phase9-scope':46,'phase9-core':83,'phase9-identity':114,'phase9-consensus':115});
add('10',{'phase10-diagram':47,'phase10-network':95,'phase10-export':43});
catalog.push({name:'phase10-cli',count:13,file:'dev/nlp/expert/check-phase10-cli.mjs',runner:'expert/check-phase10-cli.mjs',host:'cli'});
catalog.push({name:'phase9-cli',count:6,file:'dev/nlp/expert/check-phase9-cli.mjs',runner:'expert/check-phase9-cli.mjs',host:'cli'});
catalog.push({name:'phase8-cli',count:17,file:'dev/nlp/expert/check-phase8-cli.mjs',runner:'expert/check-phase8-cli.mjs',host:'cli'});
catalog.push({name:'cli',count:14,file:'dev/nlp/expert/check-phase5-cli.mjs',runner:'expert/check-phase5-cli.mjs',host:'cli'});
catalog.push({name:'g3-failures',count:12,file:'dev/nlp/expert/check-g3-failures.mjs',runner:'expert/check-g3-failures.mjs',host:'cli'});
catalog.push({name:'console',count:16,file:'dev/nlp/expert/check-phase5-console.mjs',runner:'expert/check-phase5-console.mjs',host:'console'});
const options={},args=process.argv.slice(2);
for(let i=0;i<args.length;i++) {
  const key=args[i];
  assert.ok(['--vm','--suite','--file','--list','--plan'].includes(key)&&!Object.hasOwn(options,key),'unknown/duplicate option');
  options[key]=key==='--list'||key==='--plan'?true:args[++i];
  assert.ok(options[key],'missing option value');
}
assert.ok(!options['--vm']||['reference','compiled'].includes(options['--vm']),'unknown VM');
assert.ok(!(options['--suite']&&options['--file']),'select by name OR file');
const selected=catalog.filter(item=>(!options['--suite']||item.name===options['--suite'])&&
  (!options['--file']||item.file===options['--file']));
assert.ok(selected.length,'no matching suites');
const plan=selected.flatMap(item=>(item.host==='cli'?['compiled']:options['--vm']?[options['--vm']]:['reference','compiled'])
  .filter(vm=>!(item.host==='cli'&&options['--vm']==='reference'))
  .map(vm=>({name:item.name,vm,count:item.count,timeoutMs:90000*(item.host==='cli'?item.count:1)})));
if(options['--plan']) {
  console.log(JSON.stringify(plan));
} else if(options['--list']) {
  for(const item of selected)console.log(`${item.name}\t${item.file}\t${item.count}`);
} else {
  console.log(`Summary validator: ${checkSummaryValidator()} host-only positive/refusal checks pass`);
  const base=resolve(project,'nlp/expert');
  const provenance=JSON.parse(readFileSync(resolve(base,'domains/family/provenance.json')));
  for(const [file,expected] of Object.entries(provenance.files)) {
    const bytes=readFileSync(resolve(base,'domains/family',file));
    assert.equal(bytes.length,expected.bytes);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),expected.sha256);
  }
  const inventory=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/source-inventory.json')));
  const expected=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/expected.json')));
  assert.equal(inventory.suites.length,10);
  assert.deepEqual(expected.sourceSuiteWitnesses.map(x=>x.suite).sort(),
    inventory.suites.map(x=>x.path.split('/').at(-1).slice(5,-5)).sort());
  let total=0,runs=0;
  const records=[],report=process.env.EXPERT_VALIDATION_REPORT;
  const saveReport=()=>{if(report)writeFileSync(report,JSON.stringify(records,null,2)+'\n');};
  saveReport();
  for(const item of selected) {
    assert.ok(existsSync(resolve(project,item.file)),`missing suite ${item.file}`);
    for(const vm of item.host==='cli'?['compiled']:options['--vm']?[options['--vm']]:['reference','compiled']) {
      if(item.host==='cli'&&options['--vm']==='reference')continue;
      const flags=item.host==='cli'?[]:['--vm',vm];
      if(!item.host&&item.name!=='compatibility')flags.push('--suite',item.name);
      const started=Date.now(),timeoutMs=90000*(item.host==='cli'?item.count:1);
      const result=spawnSync(process.execPath,[resolve(project,'dev/nlp',item.runner),...flags],{
        // CLI adapters execute multiple separately bounded child processes.
        // Budget their aggregate, not a single-case 90s envelope. No evaluator
        // or child-process deadline is changed.
        cwd:project,encoding:'utf8',timeout:timeoutMs,
        maxBuffer:1048576,env:{...process.env,WDOS_ROOT:wdos},
      });
      const record={name:item.name,vm,count:item.count,timeoutMs,wallMs:Date.now()-started,
        status:result.status,signal:result.signal,error:result.error?.message??null,summaryValidated:false};
      records.push(record);saveReport();
      assert.ifError(result.error);
      assert.equal(result.status,0,`${item.name}/${vm}\n${result.stdout}\n${result.stderr}`);
      assert.equal(result.stderr,'',`${item.name}/${vm} unexpected stderr`);
      const summary=item.host
        ?new RegExp(`${item.count}/${item.count}`)
        :new RegExp(`${vm}${item.name==='compatibility'?':':'/'+item.name+':'} ${item.count}/${item.count} checks pass`);
      validateSummary(result.stdout,summary,item.count);
      record.summaryValidated=true;saveReport();
      process.stdout.write(result.stdout);
      total+=item.count;runs++;
    }
  }
  assert.ok(runs&&total,'zero executed checks (CLI is compiled-only)');
  console.log(`EXPERT TOTAL: ${total}/${total} checks; ${runs} isolated runs; frozen hashes and ten source contracts verified`);
}
