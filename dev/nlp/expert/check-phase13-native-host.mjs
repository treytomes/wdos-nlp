/** Actual compiled isolated native-host implementation with injected HTTP only.
 * No Tauri launch, native OS access, live HTTP or real credentials.
 */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {NativeNotebookSession,createNativeNotebook} from '../../../nlp/expert/notebook/native-host.mjs';
import {project} from './phase7-common.mjs';
assert.ok(process.env.WDOS_ROOT);
const root=resolve(process.env.WDOS_ROOT),load=p=>import(pathToFileURL(resolve(root,p)).href);
const [vfs,seed,memory,status,os,worker,programs,cog,spawner,config]=await Promise.all([
  'src/fs/root.js','src/fs/seed.js','src/fs/providers/memory.js','src/fs/status.js','src/os/index.js',
  'src/wasm/repl-worker-kernel.js','src/cog/programs.js','src/cog/kernel.js','tools/repl-worker-node.mjs',
  'tools/app-config.mjs',
].map(load));
const dependencies={...vfs,...seed,...memory,...status,...os,...worker,...programs,config:config.APP_CONFIG};
const sources=cog.COG_LIBRARY.map(p=>['/'+p,readFileSync(resolve(root,p),'utf8')]);
function tree(dir,path) {
  for(const e of readdirSync(dir,{withFileTypes:true})) {
    assert.ok(!e.isSymbolicLink());
    if(e.isDirectory())tree(resolve(dir,e.name),path+'/'+e.name);
    else if(/\.(lisp|grfon|json|kb)$/u.test(e.name))sources.push([path+'/'+e.name,readFileSync(resolve(dir,e.name),'utf8')]);
  }
}
tree(resolve(project,'nlp/expert'),'/home/nlp/expert');
const corpus=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/phase11-corpus.json'),'utf8'));
let count=0;
function check(name,fn){fn();count++;console.log('PASS '+name);}
function deferred(){let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j;});
  return {promise,resolve,reject};}
const receipts=[],ready=deferred();
let pendingMode=false;
const stream=Object.assign(request=>{
  const record={redirect:request.redirect,cancelled:0,cancelCalls:0,host:new URL(request.url).hostname};
  receipts.push(record);
  let sent=false;
  const result=record.host==='geocode.maps.co'
    ?[{...corpus.cases.find(c=>c.document==='geocode').reply[0],name:'Eiffel Tower',
      lat:'48.8584',lon:'2.2945',address:{city:'Paris',country:'France'}}]
    :{results:[{id:2988507,name:'Paris',country:'France',latitude:48.85341,longitude:2.3488}]};
  const encoded=new TextEncoder().encode(JSON.stringify(result));
  if(pendingMode) {
    const head=deferred();ready.resolve(record);
    return {head:head.promise,next:()=>Promise.resolve(null),cancel:()=>{
      record.cancelCalls++;
      if(record.cancelled)return;
      record.cancelled++;head.reject(new Error('cancelled'));
    }};
  }
  return {head:Promise.resolve({status:200,headers:[]}),next:async()=>{
    if(sent)return null;sent=true;return encoded;
  },cancel:()=>{record.cancelled++;}};
},{redirectError:true});
const common={dependencies,nativeSelected:true,isolated:true,runtime:new Uint8Array(readFileSync(resolve(root,'assets/wasm/wdos-runtime.wasm'))),
  compiler:new Uint8Array(readFileSync(resolve(root,'assets/wasm/wdos-compiler.wasm'))),sources,
  spawn:spawner.spawnNodeWorker,stream,day:'2026-12-20',options:[
    '--providers','/home/nlp/expert/services/providers','--current-user','notebook-user',
  ]};
const sessions=[],evidence=mkdtempSync('/tmp/opencode/expert-phase13-native-host-');
const open=options=>{const s=new NativeNotebookSession({...common,...options});sessions.push(s);return s;};
try {
  check('unsupported native selection before host creation',()=>assert.throws(()=>open({nativeSelected:false})));
  check('isolation required before host creation',()=>assert.throws(()=>open({isolated:false})));
  check('no-redirect capability required',()=>assert.throws(()=>open({stream:()=>{}})));
  check('hard offline rejects credential ingress',()=>assert.throws(()=>open({offline:true,credentialText:'dummy'})));
  check('source paths refuse ambiguity and ambient files',()=>{
    for(const invalid of [
      [['/home/.env','dummy']], [['/home/nlp/expert/../init.lisp','dummy']],
      [['/home/nlp/expert/a.lisp','a'],['/home/nlp/expert/a.lisp','b']],
      [['/home/nlp/expert/\ud800.lisp','dummy']],
    ])assert.throws(()=>open({sources:invalid}));
  });
  await assert.rejects(createNativeNotebook({runtimeBase:pathToFileURL(root+'/').href,isolated:true}),/Tauri/u);
  check('actual factory rejects Node/browser identity',()=>{});
  const a=open(),b=open();
  const before=await a.run('keep(a,b)');
  check('fresh actual compiled native-host VM',()=>assert.equal(before.text,'  added fact'));
  check('no automatic HTTP',()=>assert.equal(receipts.length,0));
  const enabled=await a.run('/online on\n/providers');
  check('explicit attachment without HTTP',()=>{assert.equal(enabled.failed,false);assert.equal(receipts.length,0);
    assert.ok(enabled.text.includes('open-meteo'));});
  const local=await a.run('has-user-name(session,?name)');
  check('local callback not network',()=>{assert.equal(local.failed,false);assert.ok(local.text.includes('notebook-user'));
    assert.equal(receipts.length,0);});
  const publicResult=await a.run('has-latitude(Paris,?latitude)');
  writeFileSync(resolve(evidence,'public.json'),JSON.stringify(publicResult,null,2));
  check('actual worker provider admission',()=>{assert.equal(publicResult.success,true);assert.equal(publicResult.failed,false);
    assert.ok(publicResult.text.includes('48.85341'));assert.ok(publicResult.text.includes('2026-12-20'));});
  check('all HTTP explicitly refuses redirects',()=>{assert.equal(receipts.length,1);
    assert.ok(receipts.every(r=>r.redirect==='error'));});
  const repeat=await a.run('has-latitude(Paris,?latitude)');
  check('held reading and attempts suppress repeat HTTP',()=>{assert.equal(repeat.failed,false);assert.equal(receipts.length,1);});
  const separate=await b.run('has-latitude(Paris,?latitude)',{onAsk:()=>null});
  check('separate native notebook has no provider/facts',()=>{assert.equal(separate.failed,true);assert.equal(receipts.length,1);});
  const undo=await a.run('/undo\n/facts');
  check('provider undo preserves authored baseline',()=>{assert.ok(undo.text.includes('undone'));
    assert.ok(undo.text.includes('keep("a","b")'));assert.ok(!undo.text.includes('48.85341'));});
  const off=await a.run('/online off\nhas-latitude(Paris,?latitude)',{onAsk:()=>null});
  check('online off prevents new HTTP',()=>{assert.equal(off.failed,true);assert.equal(receipts.length,1);});
  const hard=open({offline:true});
  const hardResult=await hard.run('/online on\nkeep(hard,safe)');
  check('hard offline cannot be overridden in native worker',()=>{assert.equal(hardResult.failed,true);
    assert.ok(hardResult.text.endsWith('  added fact'));assert.equal(receipts.length,1);});
  const readonly=await a.run('/save-facts /home/forbidden.kb');
  check('native source home refuses writes',()=>assert.equal(readonly.failed,true));
  await a.restart();
  const reset=await a.run('/facts');
  check('native restart starts empty/offline',()=>{assert.equal(reset.text,'');assert.equal(receipts.length,1);});
  const keyed=open({credentialText:'GEOCODE_MAPS_API_KEY=phase13-dummy-key\n'});
  await keyed.run('has-country("Eiffel Tower",France)\n/online on');
  const keyedResult=await keyed.run('has-latitude("Eiffel Tower",?latitude)');
  check('selected dummy credential acquisition',()=>{assert.equal(keyedResult.failed,false);
    assert.ok(keyedResult.text.includes('48.8584'));assert.ok(!keyedResult.text.includes('phase13-dummy-key'));});
  check('credential goes only to declared keyed destination',()=>assert.equal(receipts.at(-1).host,'geocode.maps.co'));
  pendingMode=true;
  await a.run('/online on');
  const cancel=new AbortController();
  const pending=a.run('has-latitude(Lyon,?latitude)',{signal:cancel.signal});
  const pendingRecord=await ready.promise;
  const queued=a.run('keep(queued,never)');
  cancel.abort();
  const cancelled=await pending,queuedResult=await queued;
  await a.exit;
  // The cancelled provider head must not publish a descriptor after virtual exit.
  await Promise.resolve();
  check('pending HTTP cancellation settles actual worker cell',()=>assert.equal(cancelled.success,false));
  check('pending HTTP cancellation cancels queued cell',()=>assert.equal(queuedResult.success,false));
  check('native provider request closed/cancelled on teardown',()=>assert.equal(pendingRecord.cancelled,1));
  check('native cleanup has no refusal',()=>{
    assert.ok(!a.cleanupRefused);assert.equal(a.machine.host._fds.size,0);
  });
  pendingMode=false;
  await a.restart();
  const recovery=await a.run('keep(recovered,safe)');
  check('fresh worker works after native pending cancellation',()=>assert.equal(recovery.failed,false));
  const lastReady=deferred(),late=deferred();
  const waiting=b.run('p(close,?value)',{onAsk:ask=>{lastReady.resolve(ask);return late.promise;}});
  await lastReady.promise;await b.close();late.resolve('late');
  const closed=await waiting;
  check('native close settles outstanding ask',()=>assert.equal(closed.success,false));
} finally {await Promise.all(sessions.map(s=>s.close()));}
console.log(`phase13 native host: ${count}/${count} checks pass; injected HTTP only; ${evidence}`);
