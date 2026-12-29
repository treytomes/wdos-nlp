/** Explicit configuration and source selection safety; no VM or native devices. */
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,symlinkSync,chmodSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {project} from './phase7-common.mjs';
import {config,selectedFile,copySources,runProgram} from '../../../vscode-ext/expert/runtime.mjs';
assert.ok(process.env.WDOS_ROOT);
const root=mkdtempSync('/tmp/opencode/expert-config-check-'),expert=resolve(project,'nlp/expert');
const raw={runtimeRoot:process.env.WDOS_ROOT,nodePath:process.execPath,timeoutMs:300000,maxOutputBytes:4194304};
let count=0;
const check=async(name,fn)=>{await fn();count++;console.log('PASS '+name);};
await check('absolute explicit Node/runtime accepted',()=>assert.equal(config(raw,project,expert).expertRoot,expert));
for(const [name,changes] of [
  ['relative runtime',{runtimeRoot:'.'}],['relative executable',{nodePath:'node'}],
  ['missing executable',{nodePath:resolve(root,'missing')}],['directory executable',{nodePath:root}],
  ['wrong executable',{nodePath:'/usr/bin/true'}],
  ['short deadline',{timeoutMs:999}],['long deadline',{timeoutMs:900001}],
  ['fractional deadline',{timeoutMs:1000.5}],['small output',{maxOutputBytes:1023}],
  ['large output',{maxOutputBytes:67108865}]
])await check(name+' refuses',()=>assert.throws(()=>config({...raw,...changes},project,expert)));
for(const [name,response] of [
  ['old-node',{node:'23.0.0',electron:null}],['electron',{node:'24.0.0',electron:'35.0.0'}],
  ['invalid-version',{node:'new',electron:null}],['missing-version',{electron:null}]
]) {
  const dir=resolve(root,name);mkdirSync(dir);const path=resolve(dir,'node');
  writeFileSync(path,"#!/bin/sh\nprintf '%s' '"+JSON.stringify(response)+"'\n");chmodSync(path,0o755);
  await check(name+' executable refuses',()=>assert.throws(()=>config({...raw,nodePath:path},project,expert)));
}
await check('Electron name refuses without execution',()=>{
  const dir=resolve(root,'non-node');mkdirSync(dir);
  const path=resolve(dir,'electron'),effect=resolve(root,'unwanted-launch');
  writeFileSync(path,'#!/bin/sh\ntouch "'+effect+'"\n');chmodSync(path,0o755);
  assert.throws(()=>config({...raw,nodePath:path},project,expert));assert.equal(existsSync(effect),false);
});
writeFileSync(resolve(root,'ok.lisp'),'(display "ok")');
writeFileSync(resolve(root,'.hidden'),'(display "hidden")');
symlinkSync(resolve(root,'ok.lisp'),resolve(root,'alias.lisp'));
await check('selected ordinary source accepted',()=>assert.equal(selectedFile(root,'ok.lisp'),resolve(root,'ok.lisp')));
for(const file of ['../outside.lisp','.hidden','alias.lisp','.'])
  await check('selected '+file+' refuses',()=>assert.throws(()=>selectedFile(root,file)));
const linked=resolve(root,'linked-sources');mkdirSync(linked);
symlinkSync(resolve(root,'ok.lisp'),resolve(linked,'alias.lisp'));
await check('source-copy symlink refuses',()=>assert.throws(()=>copySources(linked,resolve(root,'copied'))));
const src=resolve(root,'sources');mkdirSync(src);
writeFileSync(resolve(src,'safe.lisp'),'safe');
writeFileSync(resolve(src,'.env'),'DUMMY_ONLY=never copied');
mkdirSync(resolve(src,'editor'));writeFileSync(resolve(src,'editor/ignore.lisp'),'ignore');
const dest=resolve(root,'snapshot');copySources(src,dest);
await check('dotfiles and editor subtree omitted',async()=>{
  const {readdirSync}=await import('node:fs');assert.deepEqual(readdirSync(dest),['safe.lisp']);
});
await check('pre-cancelled work does not create a stage',async()=>{
  const abort=new AbortController();abort.abort();
  const result=await runProgram(config(raw,project,expert),'(display "never")',{signal:abort.signal});
  assert.equal(result.cancelled,true);assert.equal(result.stage,undefined);
});
console.log(`phase14 explicit configuration: ${count}/${count} checks pass; no VM or native-device access`);
