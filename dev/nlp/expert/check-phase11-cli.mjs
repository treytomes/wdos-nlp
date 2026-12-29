/** Real compiled CLI pure preparation/mapping/group admission; fresh disposable read-only mounts. */
import assert from 'node:assert/strict';
import {cpSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {project,hash,json} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';
assert.equal(process.argv.length,2);assert.ok(process.env.WDOS_ROOT);
const wdos=resolve(process.env.WDOS_ROOT),pins=json('phase11-pins.json'),before=runtimeInputs(wdos);
assert.equal(hash(readFileSync(resolve(wdos,'runtime-snapshot.json'))),pins.runtimeManifestSha256);
const corpus=json('phase11-corpus.json'),output=mkdtempSync('/tmp/opencode/expert-phase11-cli-');
const prelude='(require "/home/nlp/expert/services/admission.lisp")\n';
const load=name=>`(define decl (expert-service-resolve (expert-service-read (%svc-file-text "/home/nlp/expert/services/documents/${name}.grfon"))))\n`;
const summary='(display "N ") (display (length (expert-base-claims))) (display " H ") (display (expert-session-history-count s)) (newline)\n';
const casedata=c=>`(define c (json-read (%svc-file-text "/home/${c.id}.json")))\n`;
const admit=c=>`(expert-service-admit! s decl "${c.endpoint}" (%svc-get c "reply") (%svc-get c "asked") #f "2026-12-18")\n`;
const cases=[
  {name:'quiet-import',source:prelude,expected:''},
  {name:'ip-prepare',source:prelude+load('ipwhois')+
    '(display (%svc-get (expert-service-prepare decl "lookup" (%svc-map "fields" #("city" "country")) (make-hash-table)) "url")) (newline)\n',
    expected:'https://ipwho.is/?fields=city%2Ccountry\n'},
  {name:'geo-prepare',source:prelude+load('geocode')+
    '(display (%svc-get (expert-service-prepare decl "reverse" (%svc-map "lat" 32.75 "lon" -97.25 "apiKey" "dummy-secret") (make-hash-table)) "url")) (newline)\n',
    expected:'https://geocode.maps.co/reverse?addressdetails=1&api_key=REDACTED&extratags=1&format=json&lat=32.75&lon=-97.25&namedetails=1\n'},
  {name:'forecast-prepare',source:prelude+load('openmeteo')+
    '(display (%svc-get (expert-service-prepare decl "forecast" (%svc-map "latitude" 32.75 "longitude" -97.25) (make-hash-table)) "url")) (newline)\n',
    expected:'https://api.open-meteo.com/v1/forecast?latitude=32.75&longitude=-97.25\n'},
  {name:'missing-key',source:prelude+load('geocode')+
    '(unless (not (%svc-get (expert-service-prepare decl "search" (%svc-map "q" "x") (make-hash-table)) "ok")) (error "missing key accepted")) (display "refused") (newline)\n',
    expected:'refused\n'},
];
for(const c of corpus.cases){
  const service=c.document==='geocode'?'geocode.maps.co':c.document==='ipwhois'?'ipwho.is':'open-meteo';
  const term=x=>typeof x==='string'?JSON.stringify(x):String(x);
  const text=c.expectedFacts.map(f=>`${f[1]}(${term(f[0])},${term(f[2])})${f[3]?' @ '+f[3]:''}${f[4]===100?'':' ~ '+f[4]+'%'} # ${service}/${c.endpoint} 2026-12-18\n`).join('');
  cases.push({name:c.id+'-core',source:prelude+load(c.document)+casedata(c)+
    '(define s (expert-session-open))\n'+admit(c)+
    '(for-each (lambda (claim) (display (%expert-domain-write-fact (cons \'domain-claim claim))) (newline)) (expert-base-claims))\n'+summary,
    expected:text+`N ${c.expectedFacts.length} H 1\n`});
}
const weather=corpus.cases[2],ip=corpus.cases[1];
cases.push({name:'unit-whole-refusal',source:prelude+load('openmeteo')+casedata(weather)+
  '(define s (expert-session-open))\n(expert-session-assert! s "has-unit(temperature_2m,fahrenheit)")\n'+
  '(guard (e (else (display "refused\\n"))) '+admit(weather).trim()+' (error "unit accepted"))\n'+summary,
  expected:'refused\nN 1 H 1\n'});
cases.push({name:'malformed-recovery',source:prelude+load('ipwhois')+casedata(ip)+'(define s (expert-session-open))\n'+
  '(guard (e (else (display "refused\\n"))) (expert-service-admit! s decl "lookup" "{" (make-hash-table) #f "2026-12-18"))\n'+admit(ip)+summary,
  expected:'refused\nN 8 H 1\n'});
const records=[];
for(const c of cases){
  const stage=resolve(output,c.name);mkdirSync(resolve(stage,'nlp'),{recursive:true});
  cpSync(resolve(project,'nlp/expert'),resolve(stage,'nlp/expert'),{recursive:true});
  for(const data of corpus.cases)writeFileSync(resolve(stage,data.id+'.json'),JSON.stringify(data).replace(/[\u007f-\uffff]/g,ch=>'\\u'+ch.charCodeAt(0).toString(16).padStart(4,'0')));
  writeFileSync(resolve(stage,'init.lisp'),c.source);writeFileSync(resolve(stage,'keep.txt'),'unchanged\n');
  const r=spawnSync(process.execPath,[resolve(wdos,'bin/wdos.mjs'),'--max-output','1048576',stage],{
    cwd:stage,input:'',encoding:'utf8',timeout:90000,maxBuffer:1048576,
  });
  writeFileSync(resolve(output,c.name+'.stdout'),r.stdout??'');writeFileSync(resolve(output,c.name+'.stderr'),r.stderr??'');
  records.push({name:c.name,status:r.status,error:r.error?.message??null});writeFileSync(resolve(output,'records.json'),JSON.stringify(records,null,2)+'\n');
  assert.ifError(r.error);assert.equal(r.status,0,r.stdout+r.stderr);assert.equal(r.stderr,'');assert.equal(r.stdout,c.expected,c.name);
  assert.equal(readFileSync(resolve(stage,'keep.txt'),'utf8'),'unchanged\n');
}
assert.equal(records.length,10);assert.deepEqual(runtimeInputs(wdos),before);
console.log(`compiled Phase11 CLI: 10/10 exact preparation/mapping/admission/status cases; ${output}`);
