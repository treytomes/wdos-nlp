/** Automated Phase26 qualification only. No physical/Tauri certification or publishing. */
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {runPhase26Checks} from './host/phase26-checks.mjs';
import {runChatChecks} from './host/chat-checks.mjs';
import {runRenderReviewChecks} from './host/render-review-checks.mjs';
import {runChoiceFocusChecks} from './host/choice-focus-checks.mjs';
import {runWorkbenchChecks} from './host/workbench-checks.mjs';
import {runLearningChecks} from './host/learning-checks.mjs';
import {runLoadingChecks} from './host/loading-checks.mjs';
import {runContinuationChecks} from './host/continuation-checks.mjs';
import {checkElizaBoundaries} from './host/files.mjs';

const tasks=new Map([
  ['contracts',runPhase26Checks],['chat',runChatChecks],['render',runRenderReviewChecks],
  ['radio-focus',runChoiceFocusChecks],['workbench',runWorkbenchChecks],
  ['learning-recovery',()=>runLearningChecks({pure:false,recovery:true})],
  ['continuation',runContinuationChecks],['loading',runLoadingChecks],
]);
const selected=[];
for(let i=2;i<process.argv.length;i++){
  assert.equal(process.argv[i],'--only','Use --only NAME (repeatable); no implicit exclusions');
  const name=process.argv[++i];assert.ok(tasks.has(name),'Unknown Phase26 fixture: '+name);
  assert.ok(!selected.includes(name),'Duplicate Phase26 fixture: '+name);selected.push(name);
}
const names=selected.length?selected:[...tasks.keys()];
// Imported pacing fixtures parse process.argv at load time. These flags belong
// to THIS runner; never leak --only into the unrelated pacing-options parser.
process.argv.splice(2);
if(selected.length)console.log('Focused run; omitted fixtures remain unqualified: '+[...tasks.keys()].filter(n=>!selected.includes(n)).join(', '));
const artifact=mkdtempSync('/tmp/opencode/eliza-phase26-qualification-');
const results=[];
try {
  checkElizaBoundaries();
  for(const name of names){
    const started=performance.now();console.log('Phase26 START '+name);
    try {
      const result=await tasks.get(name)();
      results.push({name,status:'passed',wallMs:performance.now()-started,result:result??null});
      console.log('Phase26 PASS '+name);
    } catch(error){results.push({name,status:'failed',wallMs:performance.now()-started,error:String(error)});throw error;}
  }
} finally {
  writeFileSync(resolve(artifact,'summary.json'),JSON.stringify({host:process.platform,node:process.version,
    selected:names,omitted:[...tasks.keys()].filter(n=>!names.includes(n)),results,
    scope:'actual evaluators/recording hosts only; no OS/physical certification'},null,2)+'\n');
  console.log('Phase26 qualification summary: '+resolve(artifact,'summary.json'));
}
