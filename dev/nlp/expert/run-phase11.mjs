/** Fixed-runtime actual-VM service qualification; no source oracle execution or widened budgets. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {project,hash,json} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
const counts={'phase11-documents':53,'phase11-requests':35,'phase11-replies':50,'phase11-admission':47,'phase11-uid':40};
const args=process.argv.slice(2),options={};
for(let i=0;i<args.length;i+=2){
  assert.ok(['--vm','--suite'].includes(args[i])&&args[i+1]&&!Object.hasOwn(options,args[i]));options[args[i]]=args[i+1];
}
assert.ok(!options['--vm']||['reference','compiled'].includes(options['--vm']));
assert.ok(!options['--suite']||Object.hasOwn(counts,options['--suite']));
assert.ok(process.env.WDOS_ROOT,'explicit fixed WDOS_ROOT required');
const wdos=resolve(process.env.WDOS_ROOT),pins=json('phase11-pins.json');
assert.equal(hash(readFileSync(resolve(wdos,'runtime-snapshot.json'))),pins.runtimeManifestSha256);
const before=runtimeInputs(wdos);
if(process.env.EXPERT_PHASE11_CHILD!=='1'){
  const output=mkdtempSync('/tmp/opencode/expert-phase11-vms-'),records=[];
  for(const suite of options['--suite']?[options['--suite']]:Object.keys(counts))
  for(const vm of options['--vm']?[options['--vm']]:['reference','compiled']){
    const r=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--vm',vm,'--suite',suite],{
      cwd:project,encoding:'utf8',timeout:90000,maxBuffer:1048576,
      env:{...process.env,WDOS_ROOT:wdos,EXPERT_PHASE11_CHILD:'1'},
    });
    writeFileSync(resolve(output,suite+'-'+vm+'.stdout'),r.stdout??'');
    writeFileSync(resolve(output,suite+'-'+vm+'.stderr'),r.stderr??'');
    records.push({suite,vm,count:counts[suite],status:r.status,error:r.error?.message??null});
    writeFileSync(resolve(output,'records.json'),JSON.stringify(records,null,2)+'\n');
    assert.ifError(r.error);assert.equal(r.status,0,r.stdout+r.stderr);assert.equal(r.stderr,'');process.stdout.write(r.stdout);
  }
  assert.deepEqual(runtimeInputs(wdos),before);console.log('Phase11 VM evidence '+output);
}else{
  const vm=options['--vm'],suite=options['--suite'];assert.ok(vm&&suite);
  const {runTranscript}=await import('./vm-host.mjs');
  const extra={},lines=['(require "/home/nlp/expert/services/init.lisp")'];
  const ascii=x=>JSON.stringify(x).replace(/[\u007f-\uffff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
  if(suite!=='phase11-uid'){
    const oracles=json('phase11-oracles.json'),corpus=json('phase11-corpus.json');
    for(const name of ['geocode','ipwhois','openmeteo']){
      lines.push(`(define %p11-text (%svc-file-text "/home/nlp/expert/services/documents/${name}.grfon"))`,
        '(define %p11-raw (expert-service-read %p11-text))',
        `(define %p11-${name} (expert-service-resolve %p11-raw))`);
    }
    if(suite==='phase11-documents'){
      extra['/home/expected.json']=ascii({'geocode/resolved':oracles.records['geocode/resolved'],
        'ipwhois/resolved':oracles.records['ipwhois/resolved'],schema:oracles.records.schema});
      lines.push('(define %p11-expected (json-read (%svc-file-text "/home/expected.json")))',
        `(define %p11-expected-open (json-read ${JSON.stringify(ascii({...oracles.records['openmeteo/resolved'],endpoints:{}}))}))`);
      for(const [name,e]of Object.entries(oracles.records['openmeteo/resolved'].endpoints)){
        extra['/home/endpoint-'+name+'.json']=ascii(e);
        lines.push(`(hash-table-set! (%svc-get %p11-expected-open "endpoints") "${name}" (json-read (%svc-file-text "/home/endpoint-${name}.json")))`);
      }
      for(const name of ['geocode','ipwhois','openmeteo'])lines.push(
        `(define %p11-written (expert-service-write %p11-${name}))`,
        '(define %p11-again-raw (expert-service-read %p11-written))',
        `(define %p11-again-${name} (expert-service-resolve %p11-again-raw))`);
      extra['/home/bad-services/a.grfon']='endpoints:{e:{path:/}}';
      extra['/home/bad-services/z.grfon']='unknown:1;endpoints:{e:{path:/}}';
      extra['/home/empty-services/README.txt']='no documents';
    }else{
      for(const c of corpus.cases){
        extra['/home/'+c.id+'.json']=ascii(c);
        lines.push(`(define %p11-case-${c.document} (json-read (%svc-file-text "/home/${c.id}.json")))`);
      }
    }
    if(suite==='phase11-admission')lines.push('(require "/home/nlp/expert/services/admission.lisp")');
  }
  lines.push(`(run-file "/home/tests/expert/test/test-${suite}.lisp")`);
  const text=await runTranscript(wdos,project,vm,lines,false,extra);
  const normalized=text.replace(/^(?:> *)+/gmu,'');
  const output=mkdtempSync('/tmp/opencode/expert-phase11-vm-case-');writeFileSync(resolve(output,'stdout.txt'),text);
  assert.ok(!/^\s*(?:error:|FAIL\s)|unexpected error|warning:/gmu.test(normalized),text);
  const summaries=[...text.matchAll(/== RESULT: (\d+)\/(\d+) checks passed ==/gu)];
  assert.equal(summaries.length,1,text);assert.equal(summaries[0][1],String(counts[suite]));assert.equal(summaries[0][2],String(counts[suite]));
  assert.equal((normalized.match(/^\s*PASS\s/gmu)??[]).length,counts[suite],text);
  assert.deepEqual(runtimeInputs(wdos),before);
  console.log(`${vm}/${suite}: ${counts[suite]}/${counts[suite]} checks pass; ${output}`);
}
