/** Exact two declaration origins only; no live HTTP, credentials or suffix trust. */
import assert from 'node:assert/strict';
import {providerTransport} from './provider-host.mjs';
let checks=0;
for(const host of ['previous-runs-api.open-meteo.com','single-runs-api.open-meteo.com']) {
  let calls=0;
  const fetchImpl=async()=>{calls++;return new Response('{"value":4}');};
  const invoke=url=>providerTransport({ok:true,method:'GET',request:{url}},10,{fetchImpl});
  let r=await invoke(`https://${host}/v1/forecast`);
  assert.equal(r.ok,true);checks++;
  assert.equal(calls,1);checks++;
  for(const url of [`http://${host}/v1/forecast`,`https://${host}.attacker.invalid/v1/forecast`,
    `https://${host}@attacker.invalid/v1/forecast`,`https://${host}/v1/forecast?api_key=dummy-key`]) {
    r=await invoke(url);assert.equal(r.ok,false);checks++;
  }
  assert.equal(calls,1);checks++;
}
assert.equal(checks,14);
console.log('phase12 additional origins: 14/14 exact-origin and credential-destination checks pass');
