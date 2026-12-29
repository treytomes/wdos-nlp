/** Deferred finite tour checks; injected guided answer, no HTTP/native host. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {project} from './phase7-common.mjs';
import {NotebookSession} from '../../../nlp/expert/notebook/host.mjs';
import {readNotebook} from '../../../nlp/expert/notebook/file.mjs';
import {runProgram,config} from '../../../vscode-ext/expert/runtime.mjs';
assert.ok(process.env.WDOS_ROOT);
const root=resolve(project,'nlp/expert');
for(const name of ['family','guided','correction','forward-diagram']) {
  const session=new NotebookSession({runtimeRoot:process.env.WDOS_ROOT,expertRoot:root});
  const results=[];
  try {
    const doc=readNotebook(readFileSync(resolve(project,'tests/expert/tours',name+'.kbnb')));
    for(const cell of doc.cells)if(cell.kind==='code') {
      const result=await session.run(cell.source,{onAsk:()=>name==='guided'?'carol':null});
      assert.equal(result.success,true,JSON.stringify(result));assert.equal(result.failed,false,JSON.stringify(result));
      results.push(result);
    }
    if(name==='correction')assert.ok(results.at(-1).text.includes('female'));
    if(name==='guided')assert.ok(results.some(r=>r.text.includes('carol')));
    if(name==='forward-diagram')assert.ok(results.some(r=>r.draws.length===1));
    console.log(`${name}: finite offline notebook complete`);
  } finally {await session.close();}
}
const c=config({runtimeRoot:process.env.WDOS_ROOT,nodePath:process.execPath,timeoutMs:300000,maxOutputBytes:4194304},project,root);
const conflicts=await runProgram(c,'(run-file "/home/tests/expert/tours/conflicts.lisp")\n');
assert.equal(conflicts.code,0,conflicts.stdout+conflicts.stderr);
assert.equal(conflicts.stderr,'');assert.ok(conflicts.stdout.includes('EXPERT_CONFLICT_TOUR_DONE'));
console.log('phase15 offline tours complete; no live HTTP or physical rendering certification');
