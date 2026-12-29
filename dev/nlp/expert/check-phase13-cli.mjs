import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {project} from './phase7-common.mjs';
assert.ok(process.env.WDOS_ROOT);
const root=resolve(project,'nlp/expert/notebook'),runtime=resolve(process.env.WDOS_ROOT);
let count=0;
const check=(name,fn)=>{fn();count++;console.log('PASS '+name);};
function run(args) {
  const result=spawnSync(process.execPath,[resolve(root,'cli.mjs'),...args],
    {cwd:project,encoding:'utf8',timeout:120000,maxBuffer:1048576});
  assert.ifError(result.error);return result;
}
const tour=run(['--runtime',runtime,resolve(root,'demo.kbnb')]);
check('offline notebook tour',()=>{assert.equal(tour.status,0,tour.stderr);assert.equal(tour.stderr,'');});
const rows=tour.stdout.trim().split('\n').map(s=>JSON.parse(s));
check('Markdown does not execute',()=>assert.deepEqual(rows.map(r=>r.index),[1,2,3]));
check('real inferred answer',()=>{assert.equal(rows[1].success,true);assert.equal(rows[1].failed,false);
  assert.equal(rows[1].text,'  is-grandparent-of("alice","carol")');});
check('batch diagram',()=>{assert.equal(rows[2].draws[0].mime,'image/svg+xml');
  assert.ok(rows[2].text.startsWith('```mermaid'));});
const stage=mkdtempSync('/tmp/opencode/expert-phase13-cli-');
const bad=resolve(stage,'bad.kbnb');
writeFileSync(bad,JSON.stringify({version:99,cells:[]}));
const badResult=run(['--runtime',runtime,bad]);
check('unsupported version before engine',()=>{assert.equal(badResult.status,2);assert.equal(badResult.stdout,'');});
const incomplete=resolve(stage,'ask.kbnb');
writeFileSync(incomplete,JSON.stringify({version:1,cells:[
  {kind:'code',language:'micro-expert-kb',source:'p(a,?value)'},
  {kind:'code',language:'micro-expert-kb',source:'p(next,safe)'},
]}));
const askResult=run(['--runtime',runtime,incomplete]);
check('batch decline is failed but next cell runs',()=>{
  assert.equal(askResult.status,1,askResult.stderr);assert.equal(askResult.stderr,'');
  const results=askResult.stdout.trim().split('\n').map(s=>JSON.parse(s));
  assert.equal(results.length,2);assert.equal(results[0].failed,true);assert.equal(results[1].failed,false);
});
const online=run(['--runtime',runtime,'--online',resolve(root,'demo.kbnb')]);
check('no network flag',()=>{assert.equal(online.status,2);assert.equal(online.stdout,'');});
console.log(`phase13 batch CLI: ${count}/${count} checks pass`);
