/** Actual extension adapter with injected VS Code/session seams; no installed editor. */
import assert from 'node:assert/strict';
import {registerHooks,createRequire} from 'node:module';
import {resolve} from 'node:path';
import {existsSync} from 'node:fs';
import {project} from './phase7-common.mjs';
const extensionRoot=process.env.WDOS_EXPERT_EXTENSION_ROOT?resolve(process.env.WDOS_EXPERT_EXTENSION_ROOT):
  resolve(project,'vscode-ext/expert');
const bundledExpert=resolve(extensionRoot,'resources/expert'),
  expertRoot=existsSync(bundledExpert)?bundledExpert:resolve(project,'nlp/expert');

const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};};
const disposable=()=>({dispose(){}});
const commands=new Map(),events={},executions=[],instances=[],messages=[];
let count=0,controller,rendererMessaging,trusted=false;
const raw={runtimeRoot:process.env.WDOS_ROOT,nodePath:process.execPath,projectDir:'.',timeoutMs:300000,maxOutputBytes:4194304};
assert.ok(raw.runtimeRoot,'Explicit frozen runtime required');
class Item {constructor(data,mime){this.data=data;this.mime=mime;}}
class Output {constructor(items){this.items=items;}}
const uri=path=>({fsPath:path,toString:()=>path});
const workspace={
  get isTrusted(){return trusted;},
  workspaceFolders:[{uri:uri(project)}],
  getWorkspaceFolder:()=>({uri:uri(project)}),
  getConfiguration:()=>({get:key=>raw[key]}),
  registerNotebookSerializer:(_type,serializer)=>{events.serializer=serializer;return disposable();},
  onDidCloseNotebookDocument:fn=>{events.close=fn;return disposable();},
  onDidChangeConfiguration:fn=>{events.config=fn;return disposable();},
  onDidSaveTextDocument:fn=>{events.save=fn;return disposable();}
};
class Execution {
  constructor(cell){
    this.cell=cell;this.outputs=[];this.ended=deferred();this.ask=deferred();this.cancel=()=>{};
    this.token={isCancellationRequested:false,onCancellationRequested:fn=>{this.cancel=fn;return disposable();}};
  }
  start(){this.started=true;}
  end(success){this.success=success;this.ended.resolve();}
  async replaceOutput(outputs){
    this.outputs=outputs;
    for(const out of outputs)for(const item of out.items)
      if(item.mime==='application/vnd.wdos.expert.ask+json')this.ask.resolve(JSON.parse(item.data.toString()));
  }
}
const vscode={
  workspace,NotebookCellKind:{Markup:1,Code:2},NotebookData:class {constructor(cells){this.cells=cells;}},
  NotebookCellData:class {constructor(kind,value,languageId){Object.assign(this,{kind,value,languageId});}},
  NotebookCellOutput:Output,NotebookCellOutputItem:class extends Item {
    static stdout(text){return new Item(text,'text/plain');}
    static error(error){return new Item(error.message,'application/error');}
  },
  notebooks:{
    createNotebookController:()=>{
      controller={...disposable(),createNotebookCellExecution:cell=>{
        const e=new Execution(cell);executions.push(e);return e;
      }};return controller;
    },
    createRendererMessaging:()=>{
      rendererMessaging={...disposable(),onDidReceiveMessage:fn=>{events.message=fn;return disposable();}};
      return rendererMessaging;
    }
  },
  commands:{registerCommand:(name,fn)=>{commands.set(name,fn);return disposable();}},
  window:{showErrorMessage:text=>{messages.push(text);},showWarningMessage:async()=> 'Restart'},
  languages:{createDiagnosticCollection:()=>({...disposable(),set(){}})},
  tests:{createTestController:()=>({...disposable(),items:{replace(){},add(){}},
    createRunProfile:()=>disposable()})},
  TestRunProfileKind:{Run:1},Uri:{file:uri}
};
class Session {
  constructor(config){this.config=config;this.running=true;this.calls=[];this.replies=[];this.pending=new Set();instances.push(this);}
  async run(source,{signal,onText,onAsk}){
    this.calls.push(source);onText?.('streamed');
    if(source==='ask'){
      const stopped=deferred();const stop=()=>stopped.resolve(null);
      this.pending.add(stop);signal?.addEventListener('abort',stop,{once:true});
      const reply=await Promise.race([onAsk({id:'1',prompt:'value?',why:'actual support'}),stopped.promise]);
      this.pending.delete(stop);signal?.removeEventListener('abort',stop);this.replies.push(reply);
    }
    return {success:!signal?.aborted,failed:false,text:'done',draws:[],error:'cancelled'};
  }
  async close(){this.running=false;for(const stop of this.pending)stop();this.pending.clear();}
}
globalThis.__expertVSCode=vscode;globalThis.__expertSession=Session;
const hooks=registerHooks({
  resolve(specifier,context,next){
    if(specifier==='vscode')return {url:'expert-test:vscode',shortCircuit:true};
    if(specifier.endsWith('/nlp/expert/notebook/host.mjs')||
      specifier.endsWith('/resources/expert/notebook/host.mjs'))return {url:'expert-test:session',shortCircuit:true};
    return next(specifier,context);
  },
  load(url,context,next){
    if(url==='expert-test:vscode')return {format:'commonjs',source:'module.exports=globalThis.__expertVSCode;',shortCircuit:true};
    if(url==='expert-test:session')return {format:'module',source:'export const NotebookSession=globalThis.__expertSession;',shortCircuit:true};
    return next(url,context);
  }
});
const check=async(name,fn)=>{await fn();count++;console.log('PASS '+name);};
const document=name=>({uri:uri(resolve(project,name)),isClosed:false});
const cell=text=>({kind:2,document:{getText:()=>text}});
const a=document('test-a.kbnb'),b=document('test-b.kbnb');
const submit=(doc,text)=>{
  const promise=controller.executeHandler([cell(text)],doc),e=executions.at(-1);return {promise,e};
};
const subscriptions=[];
try {
  await createRequire(import.meta.url)(resolve(extensionRoot,'extension.cjs')).activate({subscriptions});
  await check('activation does not create a VM',()=>assert.equal(instances.length,0));
  await check('untrusted execution refuses before session acquisition',async()=>{
    const {promise,e}=submit(a,'fact');await promise;assert.equal(e.success,false);assert.equal(instances.length,0);
  });
  trusted=true;
  await check('source-only notebook serialization',()=>{
    const bytes=events.serializer.serializeNotebook({cells:[{kind:2,languageId:'micro-expert-kb',value:'p(a,b)',outputs:['discard']}]});
    assert.deepEqual(JSON.parse(bytes),{version:1,cells:[{kind:'code',language:'micro-expert-kb',source:'p(a,b)'}]});
  });
  await check('two notebooks acquire separate configured sessions',async()=>{
    await submit(a,'fact-a').promise;await submit(b,'fact-b').promise;
    assert.equal(instances.length,2);assert.notEqual(instances[0],instances[1]);
    assert.ok(instances.every(s=>s.config.expertRoot===expertRoot),'Extension resolved the wrong Lisp library');
    const fixtures=existsSync(resolve(extensionRoot,'resources/fixtures'))?
      resolve(extensionRoot,'resources/fixtures'):resolve(project,'dev/nlp/expert');
    assert.ok(instances.every(s=>s.config.fixturesRoot===fixtures),'Extension resolved the wrong fixtures');
    assert.deepEqual(instances.map(s=>s.calls),[['fact-a'],['fact-b']]);
  });
  await check('cross-notebook and wrong-ID answers cannot settle an ask',async()=>{
    const {promise,e}=submit(a,'ask'),ask=await e.ask.promise;
    events.message({editor:{notebook:b},message:{...ask,type:'answer',value:'wrong-notebook'}});
    events.message({editor:{notebook:a},message:{...ask,type:'answer',id:'stale',value:'wrong-id'}});
    events.message({editor:{notebook:a},message:{...ask,type:'answer',value:'bad\nreply'}});
    assert.deepEqual(instances[0].replies,[]);
    events.message({editor:{notebook:a},message:{...ask,type:'answer',value:'carol'}});
    await promise;assert.deepEqual(instances[0].replies,['carol']);assert.equal(e.success,true);
    events.message({editor:{notebook:a},message:{...ask,type:'answer',value:'late'}});
    assert.deepEqual(instances[0].replies,['carol']);
  });
  await check('Skip resolves with null',async()=>{
    const {promise,e}=submit(b,'ask'),ask=await e.ask.promise;
    events.message({editor:{notebook:b},message:{...ask,type:'answer',value:null}});
    await promise;assert.deepEqual(instances[1].replies,[null]);
  });
  await check('cancellation settles an active ask',async()=>{
    const {promise,e}=submit(a,'ask');await e.ask.promise;e.cancel();await promise;
    assert.equal(e.success,false);assert.equal(instances[0].replies.at(-1),null);
  });
  await check('configuration change closes old sessions and jobs',async()=>{
    const {promise,e}=submit(b,'ask');await e.ask.promise;
    events.config({affectsConfiguration:()=>true});await promise;
    assert.ok(instances.every(s=>!s.running));await submit(a,'fresh').promise;
    assert.equal(instances.length,3);
  });
  await check('Stop refuses silent VM recreation',async()=>{
    vscode.window.activeNotebookEditor={notebook:a};
    await commands.get('wdosExpert.stopNotebook')();
    const before=instances.length,{promise,e}=submit(a,'after-stop');await promise;
    assert.equal(e.success,false);assert.equal(instances.length,before);
  });
  await check('explicit confirmed Restart creates fresh session',async()=>{
    await commands.get('wdosExpert.restartNotebook')();await submit(a,'after-restart').promise;
    assert.equal(instances.length,4);assert.deepEqual(instances.at(-1).calls,['after-restart']);
  });
  await check('selected domain Save invalidates its snapshot',async()=>{
    raw.domain='nlp/expert/domains/family';await submit(b,'domain').promise;
    const old=instances.at(-1);events.save({uri:uri(resolve(old.config.domainRoot,'facts.kb'))});
    assert.equal(old.running,false);await submit(b,'new-domain').promise;assert.notEqual(instances.at(-1),old);
  });
  await check('notebook close resolves asks and cannot retain session',async()=>{
    const {promise,e}=submit(b,'ask');await e.ask.promise;b.isClosed=true;
    events.close(b);await promise;assert.equal(instances.at(-1).running,false);
    const before=instances.length;await submit(b,'closed').promise;assert.equal(instances.length,before);
  });
  await check('extension disposal cancels owned work',async()=>{
    const {promise,e}=submit(a,'ask');await e.ask.promise;
    for(const d of subscriptions)d.dispose();await promise;
    assert.ok(instances.every(s=>!s.running));
  });
  console.log(`phase14 production extension: ${count}/${count} checks pass; injected API/session only, no physical VS Code certification`);
} finally {
  for(const d of subscriptions)d.dispose();
  hooks.deregister();delete globalThis.__expertVSCode;delete globalThis.__expertSession;
}
