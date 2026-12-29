/** Offline trusted-adapter checks. Dummy credentials only; never reads the project .env. */
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {readProviderCredentials,prepareGeocodeSearch,providerTransport} from './provider-host.mjs';
const root=mkdtempSync('/tmp/opencode/expert-provider-host-'), env=resolve(root,'dummy.env');
let checks=0;
const check=fn=>{fn();checks++;};
writeFileSync(env,'GEOCODE_MAPS_API_KEY="dummy-key"\nCARTO_BASEMAP_KEY=ignored\nOTHER=ignored\n');
check(()=>assert.deepEqual(readProviderCredentials(env),{GEOCODE_MAPS_API_KEY:'dummy-key'}));
writeFileSync(env,'GEOCODE_MAPS_API_KEY=a\nGEOCODE_MAPS_API_KEY=b\n');
check(()=>assert.throws(()=>readProviderCredentials(env),/duplicate/u));
writeFileSync(env,'GEOCODE_MAPS_API_KEY="$(evil)"\n');
check(()=>assert.throws(()=>readProviderCredentials(env),/invalid/u));
writeFileSync(env,'GEOCODE_MAPS_API_KEY="bad\n');
check(()=>assert.throws(()=>readProviderCredentials(env),/quoted/u));
check(()=>assert.throws(()=>prepareGeocodeSearch('Paris',{}),/credential/u));
check(()=>assert.throws(()=>prepareGeocodeSearch('',{GEOCODE_MAPS_API_KEY:'dummy-key'}),/text/u));
const prepared=prepareGeocodeSearch('Eiffel Tower',{GEOCODE_MAPS_API_KEY:'dummy-key'});
check(()=>assert.ok(!prepared.url.includes('dummy-key')));
check(()=>assert.equal(new URL(prepared.request.url).searchParams.get('api_key'),'dummy-key'));
let calls=0;
const canned=async()=>{calls++;return new Response('{"value":4}',{status:200});};
let r=await providerTransport(prepared,10,{fetchImpl:canned});
check(()=>assert.deepEqual(r,{ok:true,status:200,json:{value:4}}));
check(()=>assert.equal(calls,1));
for(const url of ['https://attacker.invalid/?api_key=dummy-key',
  'https://ipwho.is/?api_key=dummy-key','https://geocode.maps.co@attacker.invalid/',
  'http://geocode.maps.co/search']) {
  r=await providerTransport({...prepared,request:{url}},10,{fetchImpl:canned});
  check(()=>assert.equal(r.ok,false));
}
check(()=>assert.equal(calls,1));
r=await providerTransport(prepared,0,{fetchImpl:canned});
check(()=>assert.equal(r.ok,false));
r=await providerTransport(prepared,10,{fetchImpl:async()=>new Response('{}',{status:503})});
check(()=>assert.equal(r.status,503));
r=await providerTransport(prepared,10,{fetchImpl:async()=>new Response('invalid')});
check(()=>assert.equal(r.ok,false));
r=await providerTransport(prepared,10,{fetchImpl:async()=>new Response('x'.repeat(65537))});
check(()=>assert.equal(r.ok,false));
r=await providerTransport(prepared,10,{fetchImpl:async()=>new Response(new Uint8Array([255]))});
check(()=>assert.equal(r.ok,false));
r=await providerTransport(prepared,10,{fetchImpl:async()=>{throw new Error('dummy-key');}});
check(()=>assert.ok(!JSON.stringify(r).includes('dummy-key')));
r=await providerTransport({method:'LOCAL',request:{url:'local://app/whoami'}},10,
  {fetchImpl:canned,currentUser:'test-user'});
check(()=>assert.equal(r.json.name,'test-user'));
r=await providerTransport({method:'LOCAL',request:{url:'local://app/whoami'}},10,{fetchImpl:canned});
check(()=>assert.equal(r.ok,false));
check(()=>assert.equal(calls,1));
let cancellationCalls=0;
const cancelled=new AbortController();cancelled.abort();
r=await providerTransport(prepared,10,{signal:cancelled.signal,fetchImpl:async()=>{cancellationCalls++;throw new Error();}});
check(()=>assert.equal(r.ok,false));check(()=>assert.equal(cancellationCalls,0));
const controller=new AbortController();
let started;const start=new Promise(resolve=>{started=resolve;});
const pending=providerTransport(prepared,10,{signal:controller.signal,fetchImpl:async(url,options)=>{
  cancellationCalls++;started();return new Promise((resolve,reject)=>{
    options.signal.addEventListener('abort',()=>reject(new Error('dummy-key cancelled')),{once:true});
  });
}});
await start;controller.abort();r=await pending;
check(()=>assert.equal(r.ok,false));check(()=>assert.equal(controller.signal.aborted,true));
check(()=>assert.equal(cancellationCalls,1));
let deadlineAborted=false;
r=await providerTransport(prepared,1,{fetchImpl:async(url,options)=>new Promise((resolve,reject)=>{
  const watchdog=setTimeout(()=>reject(new Error('test watchdog')),5000);
  options.signal.addEventListener('abort',()=>{deadlineAborted=true;clearTimeout(watchdog);reject(new Error('deadline'));},{once:true});
})});
check(()=>assert.equal(r.ok,false));
check(()=>assert.equal(deadlineAborted,true));
const bodyController=new AbortController();let pulled,cancelledBody=false;
const bodyStart=new Promise(resolve=>{pulled=resolve;});
const bodyPending=providerTransport(prepared,10,{signal:bodyController.signal,fetchImpl:async()=>{
  return new Response(new ReadableStream({pull(){pulled();},cancel(){cancelledBody=true;}}));
}});
await bodyStart;bodyController.abort();r=await bodyPending;
check(()=>assert.equal(r.ok,false));check(()=>assert.equal(cancelledBody,true));
assert.equal(checks,33);
console.log('phase12 trusted host: 33/33 offline checks pass (dummy credentials only; head/body cancellation and deadline)');
