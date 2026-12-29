/** Independent finite endpoint oracles; no production mapper generates expected claims. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runTranscript} from './vm-host.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
import {checkPhase12Runtime} from './phase12-runtime.mjs';
const project=resolve(fileURLToPath(new URL('../../..',import.meta.url)));
assert.ok(process.env.WDOS_ROOT);
assert.ok(process.argv.length===3&&['reference','compiled'].includes(process.argv[2]));
const vm=process.argv[2],wdos=resolve(process.env.WDOS_ROOT),before=runtimeInputs(wdos);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
checkPhase12Runtime(wdos,{legacy:true});
function sourceInputs() {
  const out={};
  function tree(dir) {
    for(const e of readdirSync(resolve(project,dir),{withFileTypes:true})) {
      assert.ok(!e.isSymbolicLink());
      const p=dir+'/'+e.name;
      if(e.isDirectory())tree(p);
      else if(e.isFile())out[p]=hash(readFileSync(resolve(project,p)));
    }
  }
  tree('nlp/expert');tree('tests/expert');tree('dev/nlp/expert');return out;
}
const sourceBefore=sourceInputs();
const entries=[
  ['forecast','api','forecast','hourly'],
  ['clock','api','forecast','clock'],
  ['seasonal','seasonal-api','seasonal','weekly'],
  ['historical','archive-api','archive','hourly'],
  ['historical-forecast','historical-forecast-api','forecast','hourly'],
  ['previous-runs','previous-runs-api','forecast','hourly'],
  ['single-runs','single-runs-api','forecast','hourly'],
  ['ensemble','ensemble-api','ensemble','hourly'],
  ['climate','climate-api','climate','daily'],
  ['marine','marine-api','marine','hourly'],
  ['air-quality','air-quality-api','air-quality','hourly'],
  ['flood','flood-api','flood','daily'],
  ['elevation','api','elevation','elevation'],
  ['satellite','satellite-api','archive','hourly'],
  ['geocoding','geocoding-api','search','search'],
  ['geocoding-lookup','geocoding-api','get','lookup'],
  ...['dwd','gfs','meteofrance','ecmwf','jma','gem','cma','metno'].map(name=>[
    name,'api',name==='dwd'?'dwd-icon':name,'hourly']),
];
assert.equal(entries.length,24);
const cases=entries.map(([name,host,path,kind])=>{
  const request={latitude:32.75,longitude:-97.25};
  const reply={latitude:32.75,longitude:-97.25};
  const expected=[];
  const fact=(s,p,o,at=null,cf=100)=>expected.push([s,p,o,at,cf,[`open-meteo/${name}`,'2026-12-18']]);
  if(kind==='search'||kind==='lookup') {
    for(const k of Object.keys(request))delete request[k];
    Object.assign(request,kind==='search'?{name:'Fixture Place',count:1}:{id:123});
    const place={id:123,name:'Fixture Place',latitude:32.75,longitude:-97.25,country:'Fixture Country'};
    for(const k of Object.keys(reply))delete reply[k];
    Object.assign(reply,kind==='search'?{results:[place]}:place);
    // Lookup/search identity is independently pinned below, not obtained from the target.
    fact('Fixture Place','has-name','Fixture Place');
    fact('Fixture Place','has-latitude',32.75);
    fact('Fixture Place','has-longitude',-97.25);
    fact('Fixture Place','has-country','Fixture Country');
    if(kind==='search')fact('Fixture Place','was-answer-to','Fixture Place');
  } else if(kind==='elevation') {
    reply.elevation=[123];
    fact('Fixture Place','has-elevation',123);
  } else if(kind==='clock') {
    request.timezone='auto';Object.assign(reply,{timezone:'UTC',utc_offset_seconds:0});
    fact('Fixture Place','has-timezone','UTC');fact('Fixture Place','has-utc-offset',0);
  } else {
    const field=kind==='weekly'?'temperature_2m_mean':'temperature_2m';
    request[kind]=[field];
    const times=kind==='hourly'?['2026-12-18T10:00','2026-12-18T11:00']:
      kind==='weekly'?['2026-12-18','2026-12-25']:['2026-12-18','2026-12-19'];
    reply[kind]={time:times,[field]:[12,13]};
    reply[kind+'_units']={[field]:'°C'};
    fact('Fixture Place','has-'+field.replaceAll('_','-'),12,
      kind==='hourly'?'[2026-12-18 10:00, 2026-12-18 11:00]':times[0]);
    fact('Fixture Place','has-'+field.replaceAll('_','-'),13,
      kind==='hourly'?'2026-12-18 11:00':times[1]);
    fact(field,'has-unit','celsius');
    if(['historical','historical-forecast','climate'].includes(name))
      Object.assign(request,{start_date:'2026-12-18',end_date:'2026-12-19'});
    if(['climate','ensemble'].includes(name))request.models=['test_model'];
    if(name==='single-runs')request.run='2026-12-18T00:00';
  }
  return {name,url:`https://${host}.open-meteo.com/v1/${path}`,request,reply,expected};
});
const output=mkdtempSync('/tmp/opencode/expert-endpoints-evidence-');
writeFileSync(resolve(output,'cases.json'),JSON.stringify(cases,null,2)+'\n');
const capabilities=[
  ...['temperature_2m','relative_humidity_2m','precipitation','wind_speed_10m','weather_code']
    .map(variable=>['forecast',variable,'hourly']),
  ['clock','utc_offset','clock'],
  ['seasonal','temperature_2m_mean','weekly'],['seasonal','precipitation_mean','weekly'],
  ['geocoding','latitude','search'],['geocoding','longitude','search'],
].map(([name,variable,kind])=>{
  const c=cases.find(c=>c.name===name);
  const reply=structuredClone(c.reply);
  let expected,selection;
  if(kind==='search'||kind==='clock') {
    expected=c.expected;
    selection=kind==='search'?'count=1':'timezone=auto';
  } else {
    const probability=variable==='precipitation';
    reply[kind]={time:reply[kind].time,[variable]:[12,13],
      ...(probability?{precipitation_probability:[40,60]}:{})};
    reply[kind+'_units']={};
    const predicate='has-'+variable.replaceAll('_','-');
    expected=[
      ['Fixture Place',predicate,12,kind==='hourly'?'[2026-12-18 10:00, 2026-12-18 11:00]':'2026-12-18',
        probability?40:100,[`open-meteo/${name}`,'2026-12-18']],
      ['Fixture Place',predicate,13,kind==='hourly'?'2026-12-18 11:00':'2026-12-25',
        probability?60:100,[`open-meteo/${name}`,'2026-12-18']],
    ];
    selection=kind+'='+variable;
  }
  return {name,predicate:'has-'+variable.replaceAll('_','-'),reply,expected,selection};
});
assert.equal(capabilities.length,10);
writeFileSync(resolve(output,'capabilities.json'),JSON.stringify(capabilities,null,2)+'\n');
const files={'/home/phase12-endpoints.json':JSON.stringify(cases),
  '/home/phase12-capabilities.json':JSON.stringify(capabilities)};
for(const c of cases)files[`/home/p12-${c.name}.json`]=JSON.stringify(c.reply);
const text=await runTranscript(wdos,project,vm,[
  '(require "/home/tests/expert/test/test-phase12-endpoints.lisp")',
  ...cases.map(c=>`(phase12-endpoint-witness ${JSON.stringify(c.name)})`),
  ...capabilities.map((c,i)=>`(phase12-capability-witness ${i})`),
],false,files);
writeFileSync(resolve(output,'transcript.txt'),text);
assert.ok(!/error:|FAIL/u.test(text),text);
const normalized=text.replace(/^(?:> *)+/gmu,'');
assert.equal((normalized.match(/^endpoint .*: 19\/19$/gmu)??[]).length,24,text);
assert.equal((normalized.match(/^capability .*: 20\/20$/gmu)??[]).length,10,text);
for(const c of cases)assert.ok(text.includes(`endpoint ${c.name}: 19/19`),text);
for(const c of capabilities)assert.ok(text.includes(`capability ${c.name}/${c.predicate}: 20/20`),text);
assert.deepEqual(runtimeInputs(wdos),before);
assert.deepEqual(sourceInputs(),sourceBefore);
writeFileSync(resolve(output,'manifest.json'),JSON.stringify({vm,checks:656,endpoints:24,capabilities:10,
  sourceBefore,runtimeBefore:before,status:0,scope:'Canned explicit transport/admission and declared goal acquisition, not live/native certification.'},null,2)+'\n');
console.log(`${vm}: 656/656 checks (456 explicit endpoint +200 automatic acquisition); 24 endpoints/10 capabilities; ${output}`);
