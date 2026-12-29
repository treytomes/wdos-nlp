import {createNativeNotebook} from './expert/notebook/native-host.mjs';
import {canRunInWorker} from './wdos/src/wasm/repl-worker-kernel.js';
import {isTauri} from './wdos/src/os/native.js';
async function boot() {
const $=id=>document.getElementById(id),assert=(condition,message)=>{if(!condition)throw new Error(message);};
const invoke=(name,args)=>globalThis.__TAURI__.core.invoke(name,args);
const records=[],sessions=new Set(),passed=new Set();let a,b,c,abort,lateAnswer;
const load=async(path,json)=>{
  $('status').textContent='Loading local asset: '+path;
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),20000);
  try {const response=await fetch(path,{signal:abort.signal});assert(response.ok,'Asset '+path+' returned '+response.status);
    return await (json?response.json():response.arrayBuffer());} finally {clearTimeout(timer);}
};
const bundle=await load('sources.json',true),runtime=await load('wdos/assets/wasm/wdos-runtime.wasm'),
  compiler=await load('wdos/assets/wasm/wdos-compiler.wasm');
assert(isTauri()&&globalThis.__TAURI__?.core?.invoke,'Actual Tauri identity required');
// WebKitGTK ignores COOP/COEP on tauri://; use the unchanged runtime's native-only policy.
assert(canRunInWorker({desktop:isTauri()}),'Production native worker capability missing');
const common={runtimeBase:new URL('./wdos/',location.href).href,isolated:true,
  runtime:new Uint8Array(runtime),compiler:new Uint8Array(compiler),sources:bundle.sources,
  day:bundle.day,options:['--providers','/home/nlp/expert/services/providers'],timeout:900000};
const open=async options=>{const s=await createNativeNotebook({...common,...options});sessions.add(s);return s;};
const facts=s=>s.run('/facts'),good=r=>assert(r.success&&!r.failed,JSON.stringify(r));
const state=()=>invoke('fixture_state');
const log=(title,data)=>{$('output').textContent=title+'\n'+JSON.stringify(data,null,2);};
const update=()=>{$('status').textContent=`${passed.size}/6 native groups passed; ${7-passed.size} groups remain including final sign-off.`;};
function button(id,work){$(id).onclick=async()=>{
  $(id).disabled=true;$('result-'+id).textContent='RUNNING';$('status').textContent='Running group '+id+'; '+(7-passed.size)+' groups remain.';
  try {const data=await work();passed.add(id);records.push({group:id,pass:true,data});$('result-'+id).textContent='PASS';log(id,data);}
  catch(error){records.push({group:id,pass:false,error:String(error)});$('result-'+id).textContent='FAIL — '+error.message;log(id,{error:String(error)});}
  finally {update();}
};}
button('offline',async()=>{
  assert((await state()).public_attempts===0,'Startup issued HTTP');
  const hard=await open({offline:true});
  const refused=await hard.run('/online on\nkeep(hard,safe)');
  assert(refused.success&&refused.failed&&refused.text.includes('added fact'),'Hard-offline refusal/continuation missing');
  const home=await hard.run('/save-facts /home/forbidden.kb');assert(home.failed,'Readonly home accepted write');
  await hard.close();assert(!hard.cleanupRefused,'Hard-offline cleanup refused');
  a=await open({});const baseline=await a.run('keep(notebook,safe)');good(baseline);
  assert((await state()).public_attempts===0,'Offline baseline contacted network');
  return {hard:refused,readonly:home,baseline,native:await state(),crossOriginIsolated,
    workerPolicy:'Production canRunInWorker with verified native identity'};
});
button('public',async()=>{
  assert(passed.has('offline'),'Run group1 first');await invoke('fixture_arm',{mode:'public'});
  const enabled=await a.run('/online on');good(enabled);assert((await state()).public_attempts===0,'Online enable issued HTTP');
  const result=await a.run('has-latitude(Paris,?latitude)');good(result);
  assert(result.text.includes('has-latitude')&&result.text.includes(bundle.day)&&result.text.includes('open-meteo'),'Latitude/day/source metadata missing');
  const native=await state();assert(native.public_attempts===1,'Expected one public attempt');await invoke('fixture_arm',{mode:'off'});
  return {enabled,result,native};
});
button('undo',async()=>{
  assert(passed.has('public'),'Run group2 first');const held=await a.run('has-latitude(Paris,?latitude)');good(held);
  assert((await state()).public_attempts===1,'Held reading repeated HTTP');
  const undone=await a.run('/undo\n/facts');good(undone);
  assert(undone.text.includes('keep("notebook","safe")')&&!undone.text.includes('has-latitude'),'Undo baseline/group mismatch');
  const off=await a.run('/online off\nhas-latitude(Paris,?latitude)',{onAsk:()=>null});
  assert(off.failed&&(await state()).public_attempts===1,'Online-off allowed acquisition');return {held,undone,off,native:await state()};
});
button('isolation',async()=>{
  assert(passed.has('undo'),'Run group3 first');b=await open({});const empty=await facts(b);good(empty);assert(empty.text==='','Inherited facts');
  const local=await b.run('keep(second,local)');good(local);const original=await facts(a);assert(!original.text.includes('second'),'Facts leaked');
  const offline=await b.run('has-latitude(Paris,?latitude)',{onAsk:()=>null});assert(offline.failed&&(await state()).public_attempts===1,'Authority leaked');
  return {empty,local,original,offline};
});
button('pending',async()=>{
  assert(passed.has('isolation'),'Run group4 first');await invoke('fixture_arm',{mode:'pending'});c=await open({});good(await c.run('/online on'));
  abort=new AbortController();let signal;const ready=new Promise(resolve=>{signal=resolve;});
  const unlisten=await globalThis.__TAURI__.event.listen('fixture-pending-started',()=>signal());
  const pending=c.run('has-latitude(Paris,?latitude)',{signal:abort.signal});
  await Promise.race([ready,pending.then(result=>{throw new Error('Cell finished before pending readiness: '+JSON.stringify(result));})]);
  $('cancel').disabled=false;$('result-pending').textContent='Loopback-only request submitted — click Cancel pending cell';
  const queued=c.run('keep(queued,never)');
  await new Promise(resolve=>{$('cancel').onclick=()=>{abort.abort();$('cancel').disabled=true;resolve();};});
  const result=await pending,queue=await queued;await c.exit;unlisten();
  assert(!result.success&&!queue.success,'Running/queued cancellation failed');assert(!c.cleanupRefused,'Cleanup refused');
  const native=await state();assert(native.public_attempts===1&&native.pending_attempts===1&&native.active_streams===0,'Pending transport not cleaned up');
  assert(native.cancel_calls>0,'Native cancellation not issued');await invoke('fixture_arm',{mode:'off'});return {result,queue,native};
});
button('close',async()=>{
  assert(passed.has('pending'),'Run group5 first');await c.restart();const empty=await facts(c);good(empty);assert(empty.text==='','Restart retained facts');
  const offline=await c.run('has-latitude(Paris,?latitude)',{onAsk:()=>null});assert(offline.failed,'Restart retained online authority');
  let signal;const ready=new Promise(resolve=>{signal=resolve;});
  const waiting=b.run('p(close,?value)',{onAsk:()=>{signal();return new Promise(resolve=>{lateAnswer=resolve;});}});
  await Promise.race([ready,waiting.then(result=>{throw new Error('Cell finished before close/ask readiness: '+JSON.stringify(result));})]);
  await b.close();lateAnswer('late');const closed=await waiting;assert(!closed.success&&!b.cleanupRefused,'Close/late cleanup failed');
  const recovered=await c.run('keep(recovered,safe)');good(recovered);await Promise.all([...sessions].map(s=>s.close()));
  assert([...sessions].every(s=>!s.cleanupRefused),'Final cleanup refused');return {empty,offline,closed,recovered,native:await state()};
});
$('report').onclick=async()=>log('Acceptance evidence',{records,remaining:7-passed.size,day:bundle.day,
  sourceManifest:bundle.manifest,locationOrigin:location.origin,userAgent:navigator.userAgent,native:await state()});
addEventListener('beforeunload',()=>{abort?.abort();for(const s of sessions)void s.close();});
for(const id of ['offline','public','undo','isolation','pending','close','report'])$(id).disabled=false;
update();
}
globalThis.expertBootPromise=boot().catch(error=>globalThis.expertStartupFailure(error.stack||error));
