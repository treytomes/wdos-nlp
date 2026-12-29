/** Controlled completion of actual extension commands/test-panel callbacks. No VS Code launch. */
import assert from 'node:assert/strict';
import {registerHooks,createRequire} from 'node:module';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {project} from './phase7-common.mjs';
const extensionRoot=process.env.WDOS_EXPERT_EXTENSION_ROOT?resolve(process.env.WDOS_EXPERT_EXTENSION_ROOT):
  resolve(project,'vscode-ext/expert');
assert.ok(process.env.WDOS_ROOT);assert.equal(process.argv.length,2);
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};};
const noop=()=>({dispose(){}}),commands=new Map(),events={},diagnostics=[],messages=[],validations=[],calls=[],runs=[];
let trusted=true,serviceResult={ok:true},testResult={pass:true,stdout:'one selected case\n'};
const raw={runtimeRoot:process.env.WDOS_ROOT,nodePath:process.execPath,projectDir:'.',timeoutMs:300000,maxOutputBytes:4194304};
const uri=path=>({fsPath:resolve(project,path),toString(){return this.fsPath;}});
const testItems=new Map();let profile;
const vscode={
  workspace:{get isTrusted(){return trusted;},workspaceFolders:[{uri:uri('.')}],
    getWorkspaceFolder:()=>({uri:uri('.')}),getConfiguration:()=>({get:key=>raw[key]}),
    registerNotebookSerializer:()=>noop(),onDidCloseNotebookDocument:()=>noop(),
    onDidChangeConfiguration:fn=>{events.config=fn;return noop();},onDidSaveTextDocument:()=>noop()},
  NotebookCellKind:{Markup:1,Code:2},
  notebooks:{createNotebookController:()=>noop(),createRendererMessaging:()=>({...noop(),onDidReceiveMessage:()=>noop()})},
  commands:{registerCommand:(name,fn)=>{commands.set(name,fn);return noop();}},
  window:{showErrorMessage:text=>messages.push({error:text}),showInformationMessage:text=>messages.push({info:text})},
  languages:{createDiagnosticCollection:()=>({...noop(),set:(uri,entries)=>diagnostics.push({uri:uri.toString(),entries})})},
  Range:class {constructor(...args){this.args=args;}},Diagnostic:class {constructor(range,message,severity){Object.assign(this,{range,message,severity});}},
  DiagnosticSeverity:{Error:0},TestMessage:class {constructor(message){this.message=message;}},
  tests:{createTestController:()=>({...noop(),items:{replace(){testItems.clear();},add:item=>testItems.set(item.id,item)},
    createTestItem:(id,label,uri)=>({id,label,uri}),
    createRunProfile:(_name,_kind,fn)=>{profile=fn;return noop();},
    createTestRun:()=>{const run={events:[],enqueued:item=>run.events.push(['enqueued',item.id]),
      started:item=>run.events.push(['started',item.id]),skipped:item=>run.events.push(['skipped',item.id]),
      passed:item=>run.events.push(['passed',item.id]),failed:(item,msg)=>run.events.push(['failed',item.id,msg.message]),
      errored:(item,msg)=>run.events.push(['errored',item.id,msg.message]),appendOutput:text=>run.events.push(['output',text]),
      end:()=>run.events.push(['end'])};runs.push(run);return run;}})},TestRunProfileKind:{Run:1},Uri:{file:uri}
};
const declarations=[{id:'selected',name:'selected',file:'test/selected.lisp',line:0},
  {id:'excluded',name:'excluded',file:'test/excluded.lisp',line:0}];
globalThis.__expertRemaining={vscode,authoring:{
  serviceSchema:async()=> '| level | declaration |\n',
  validateService:async(_config,text,signal)=>{
    const ready=deferred();validations.push({text,signal,ready});return ready.promise;
  }
},tests:{discover:()=>declarations,runCase:async(_config,item,signal)=>{calls.push({item,signal});return testResult;}}};
const hooks=registerHooks({
  resolve(specifier,context,next){
    if(specifier==='vscode')return {url:'remaining:vscode',shortCircuit:true};
    for(const [suffix,name] of [['/notebook/host.mjs','session'],['/vscode-ext/expert/authoring.mjs','authoring'],
      ['/vscode-ext/expert/tests.mjs','tests'],['/extension/authoring.mjs','authoring'],['/extension/tests.mjs','tests']])
      if(specifier.endsWith(suffix))return {url:'remaining:'+name,shortCircuit:true};
    return next(specifier,context);
  },
  load(url,context,next){
    if(url==='remaining:vscode')return {format:'commonjs',source:'module.exports=globalThis.__expertRemaining.vscode;',shortCircuit:true};
    if(url==='remaining:session')return {format:'module',source:'export class NotebookSession {constructor(){throw new Error("No VM authorized by seam fixture");}}',shortCircuit:true};
    if(url==='remaining:authoring')return {format:'module',source:'export const {serviceSchema,validateService}=globalThis.__expertRemaining.authoring;',shortCircuit:true};
    if(url==='remaining:tests')return {format:'module',source:'export const {discover,runCase}=globalThis.__expertRemaining.tests;',shortCircuit:true};
    return next(url,context);
  }
});
const subscriptions=[],records=[],evidence=mkdtempSync('/tmp/opencode/expert-service-ownership-');
const check=async(name,fn)=>{await fn();records.push({name,pass:true});console.log('PASS '+name);};
const doc=()=>({uri:uri('owned-service.grfon'),languageId:'wdos-expert-grfon',version:1,isClosed:false,text:'invalid old data',getText(){return this.text;}});
// Await entry using microtasks, not sleeps or process/network polling.
const begin=async document=>{
  vscode.window.activeTextEditor={document};const before=validations.length;
  const promise=commands.get('wdosExpert.validateService')();
  assert.equal(validations.length,before+1,'Command must reach controlled validator before returning');
  return {promise,job:validations.at(-1)};
};
const unchanged=fn=>{const d=diagnostics.length,m=messages.length;return async()=>{await fn();assert.equal(diagnostics.length,d);assert.equal(messages.length,m);};};
try {
  await createRequire(import.meta.url)(resolve(extensionRoot,'extension.cjs')).activate({subscriptions});
  await check('stale invalid result does not diagnose edited document',unchanged(async()=>{
    const document=doc(),{promise,job}=await begin(document);assert.equal(job.text,'invalid old data');
    document.text='valid new data';document.version++;job.ready.resolve({ok:false,message:'old failure'});await promise;
  }));
  await check('stale success does not clear newer diagnostics or announce success',unchanged(async()=>{
    const document=doc(),{promise,job}=await begin(document);document.version++;
    job.ready.resolve({ok:true});await promise;
  }));
  await check('closed document drops pending result',unchanged(async()=>{
    const document=doc(),{promise,job}=await begin(document);document.isClosed=true;
    job.ready.resolve({ok:false,message:'closed failure'});await promise;
  }));
  await check('cancelled validation never publishes a diagnostic',unchanged(async()=>{
    const {promise,job}=await begin(doc());job.ready.resolve({ok:false,cancelled:true,message:'cancelled'});await promise;
  }));
  await check('configuration change cancels owned pending validation',unchanged(async()=>{
    const {promise,job}=await begin(doc());events.config({affectsConfiguration:()=>true});
    assert.equal(job.signal.aborted,true);job.ready.resolve({ok:false,cancelled:true});await promise;
  }));
  await check('current invalid result publishes categorical error at current URI',async()=>{
    const document=doc(),{promise,job}=await begin(document);job.ready.resolve({ok:false,message:'current failure'});await promise;
    assert.equal(diagnostics.at(-1).uri,document.uri.toString());assert.equal(diagnostics.at(-1).entries[0].message,'current failure');
  });
  await check('current valid result clears diagnostic and announces offline success',async()=>{
    const {promise,job}=await begin(doc());job.ready.resolve({ok:true});await promise;
    assert.deepEqual(diagnostics.at(-1).entries,[]);assert.ok(messages.at(-1).info.includes('validated offline'));
  });
  await check('untrusted validation refuses before validator invocation',async()=>{
    trusted=false;const before=validations.length;vscode.window.activeTextEditor={document:doc()};
    await commands.get('wdosExpert.validateService')();assert.equal(validations.length,before);assert.ok(messages.at(-1).error);trusted=true;
  });
  await commands.get('wdosExpert.refreshTests')();assert.equal(testItems.size,2);
  const token={isCancellationRequested:false,onCancellationRequested:()=>noop()};
  await check('test exclusion never starts or executes excluded case',async()=>{
    const before=calls.length;await profile({include:[...testItems.values()],exclude:[testItems.get('excluded')]},token);
    assert.deepEqual(calls.slice(before).map(c=>c.item.id),['selected']);
    assert.ok(runs.at(-1).events.some(e=>e[0]==='passed'&&e[1]==='selected'));
    assert.ok(!runs.at(-1).events.some(e=>e[1]==='excluded'));
  });
  await check('fully excluded selection visibly errors without execution',async()=>{
    const before=calls.length;await profile({include:[testItems.get('selected')],exclude:[testItems.get('selected')]},token);
    assert.equal(calls.length,before);assert.ok(runs.at(-1).events.some(e=>e[0]==='errored'));assert.deepEqual(runs.at(-1).events.at(-1),['end']);
  });
  await check('empty selection visibly errors without execution',async()=>{
    const before=calls.length;await profile({include:[],exclude:[]},token);
    assert.equal(calls.length,before);assert.ok(runs.at(-1).events.some(e=>e[0]==='errored'));
  });
  await check('adapter refusal is a visible test failure, not pass',async()=>{
    testResult={pass:false,stdout:'retained failure\n'};await profile({include:[testItems.get('selected')]},token);
    assert.ok(runs.at(-1).events.some(e=>e[0]==='failed'));assert.ok(!runs.at(-1).events.some(e=>e[0]==='passed'));
    assert.ok(runs.at(-1).events.some(e=>e[0]==='output'&&e[1]==='retained failure\r\n'));
  });
  await check('cancelled adapter result is skipped, never passed',async()=>{
    testResult={pass:false,cancelled:true,stdout:''};await profile({include:[testItems.get('selected')]},token);
    assert.ok(runs.at(-1).events.some(e=>e[0]==='skipped'));assert.ok(!runs.at(-1).events.some(e=>e[0]==='passed'));
  });
  writeFileSync(resolve(evidence,'manifest.json'),JSON.stringify({records,diagnostics,messages,
    scope:'Production extension commands and test-panel callbacks with controlled resolver/adapter completion; no physical editor timing or VM claim'},null,2)+'\n');
  console.log(`phase14 service/test ownership: ${records.length}/${records.length} checks pass; ${evidence}/manifest.json`);
} finally {for(const d of subscriptions)d.dispose();hooks.deregister();delete globalThis.__expertRemaining;}
