/** Deferred pure/configuration and actual compiled adapter checks. Not VS Code acceptance. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {project} from './phase7-common.mjs';
import {declarations,discover,runCase} from '../../../vscode-ext/expert/tests.mjs';
import {config} from '../../../vscode-ext/expert/runtime.mjs';
import {serviceSchema,validateService} from '../../../vscode-ext/expert/authoring.mjs';
assert.ok(process.env.WDOS_ROOT);
const root=resolve(project,'nlp/expert'),pkg=JSON.parse(readFileSync(resolve(project,'vscode-ext/expert/package.json'),'utf8'));
assert.equal(pkg.contributes.notebooks[0].priority,'option');
assert.equal(pkg.contributes.notebooks[0].type,'wdos-expert-notebook');
assert.deepEqual(declarations('; (define-test fake (check 1 2))\n(define-test real (check 1 1))').map(t=>t.name),['real']);
assert.throws(()=>declarations('(define-test bad'));
assert.throws(()=>declarations('(define-test duplicate)(define-test duplicate)'));
assert.deepEqual(declarations('#| (define-test hidden) |#\n(define-test shown (display "(define-test text)"))').map(t=>t.name),['shown']);
const spanSource='(define-test first (check 1 1))\n(define-test second (check 2 2))';
for(const declaration of declarations(spanSource))
  assert.ok(spanSource.slice(declaration.start,declaration.end).startsWith('(define-test '+declaration.name));
const c=config({runtimeRoot:process.env.WDOS_ROOT,nodePath:process.execPath,timeoutMs:300000,maxOutputBytes:4194304},project,root);
const selected=discover(root,{file:'test-phase8.lisp',name:'session-positive'});
assert.equal(selected.length,1);assert.throws(()=>discover(root,{name:'no-such-expert-test-xxx'}));
const result=await runCase(c,selected[0]);
assert.equal(result.pass,true,JSON.stringify({code:result.code,problem:result.problem,
  stdout:result.stdout,stderr:result.stderr,stage:result.stage}));
assert.ok(!result.stdout.includes('session-refusal:'));
const cancelled=new AbortController();cancelled.abort();
assert.equal((await runCase(c,selected[0],cancelled.signal)).cancelled,true);
assert.ok((await serviceSchema(c)).includes('| `declaration` |'));
const source=readFileSync(resolve(root,'services/providers/openmeteo.grfon'),'utf8');
assert.equal((await validateService(c,source)).ok,true);
assert.equal((await validateService(c,'service: x\nunknown: poisoned')).ok,false);
assert.equal((await validateService(c,'\0')).ok,false);
console.log('phase14 candidate checks complete; actual compiled test/authoring adapters; no physical VS Code or renderer certification');
