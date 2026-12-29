/** Real compiled CLI: exact output, quiet import, bounded refusal and usable continuation. */
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {project,hash,json} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
assert.equal(process.argv.length,2,'check-phase11-uid-cli takes no options');
assert.ok(process.env.WDOS_ROOT,'explicit fixed WDOS_ROOT required');
const wdos=resolve(process.env.WDOS_ROOT),pins=json('phase11-pins.json');
assert.equal(hash(readFileSync(resolve(wdos,'runtime-snapshot.json'))),pins.runtimeManifestSha256);
const before=runtimeInputs(wdos),source=readFileSync(resolve(project,'nlp/expert/services/uid.lisp'));
const output=mkdtempSync('/tmp/opencode/expert-phase11-uid-cli-');
const prelude='(require "/home/uid.lisp")\n';
const cases=[
  {name:'quiet-import',body:'',expected:''},
  {name:'pinned-entity',body:'(display (expert-service-uid "place" \'("Fort Worth" "Texas" "United States"))) (newline)\n',
    expected:'place-f1d6b283a52a28dc\n'},
  {name:'unicode-scalar',body:'(display (expert-service-uid "place" (list (string (integer->char 201))))) (newline)\n',
    expected:'place-43e154d0cd6732e3\n'},
  {name:'scientific-number',body:'(display (expert-service-uid "place" \'(0.0000001))) (newline)\n',
    expected:'place-4741cc7048f46a81\n'},
  {name:'empty-identity',body:'(display (expert-service-uid "place" \'())) (newline)\n',expected:'\n'},
  {name:'refusal-recovery',body:
    '(guard (e (else (display "refused\\n"))) (expert-service-uid "place" (list (make-string 4097 #\\x))))\n'+
    '(display (expert-service-uid "place" \'(42))) (newline)\n',
    expected:'refused\nplace-c2df23cacf143ccd\n'},
];
const records=[];
for(const c of cases) {
  const stage=resolve(output,c.name);mkdirSync(stage);
  writeFileSync(resolve(stage,'uid.lisp'),source);
  writeFileSync(resolve(stage,'init.lisp'),prelude+c.body);
  writeFileSync(resolve(stage,'keep.txt'),'unchanged\n');
  const r=spawnSync(process.execPath,[resolve(wdos,'bin/wdos.mjs'),'--max-output','1048576',stage],{
    cwd:stage,encoding:'utf8',input:'',timeout:90000,maxBuffer:1048576,
  });
  writeFileSync(resolve(output,c.name+'.stdout'),r.stdout??'');
  writeFileSync(resolve(output,c.name+'.stderr'),r.stderr??'');
  writeFileSync(resolve(output,c.name+'.status.json'),JSON.stringify({status:r.status,error:r.error?.message??null})+'\n');
  assert.ifError(r.error);assert.equal(r.status,0,c.name);assert.equal(r.stderr,'',c.name);
  assert.equal(r.stdout,c.expected,c.name);
  assert.equal(readFileSync(resolve(stage,'uid.lisp')).equals(source),true);
  assert.equal(readFileSync(resolve(stage,'keep.txt'),'utf8'),'unchanged\n');
  records.push({name:c.name,status:r.status,stdoutSha256:hash(r.stdout),stderrSha256:hash(r.stderr)});
}
assert.deepEqual(runtimeInputs(wdos),before);
assert.equal(hash(readFileSync(resolve(project,'nlp/expert/services/uid.lisp'))),hash(source));
writeFileSync(resolve(output,'results.json'),JSON.stringify({
  records,sourceSha256:hash(source),runtimeInputs:before,
  scope:'UID only; fresh read-only mounts; no core installation, GRFON/request/mapping qualification.',
},null,2)+'\n');
console.log(`compiled Phase11 UID CLI: ${records.length}/${records.length}; artifacts ${output}`);
