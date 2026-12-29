/** Pinned data-only Phase11 oracle; no loader, API transport, dotenv or parent environment. */
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {blob,command,hash,here,json,revision,source} from './phase7-common.mjs';
import {runtimeInputs} from './runtime-inputs.mjs';

assert.equal(process.argv.length,2,'capture-phase11-reference takes no options');
assert.ok(process.env.WDOS_ROOT,'explicit fixed WDOS_ROOT required');
const pins=json('phase11-pins.json'),corpus=json('phase11-corpus.json');
assert.equal(pins.referenceRevision,revision);assert.equal(corpus.referenceRevision,revision);
const wdos=resolve(process.env.WDOS_ROOT);
assert.equal(hash(readFileSync(resolve(wdos,'runtime-snapshot.json'))),pins.runtimeManifestSha256);
const runtimeBefore=runtimeInputs(wdos);
const inputs=Object.fromEntries(Object.entries(pins.files).map(([path,sha])=>{
  const bytes=blob(path);
  assert.equal(hash(bytes),sha,`pinned blob drift: ${path}`);
  assert.equal(readFileSync(resolve(source,path),'utf8'),bytes,`reference working file drift: ${path}`);
  return [path,bytes];
}));
const executable=resolve(process.env.MINISCRIPT_EXE_PATH??resolve(source,'3rd-party/miniscript-linux/miniscript'));
assert.equal(hash(readFileSync(executable)),pins.binarySha256);
const libraries=Object.fromEntries(Object.entries(pins.externalDataLibraries).map(([name,sha])=>{
  const bytes=readFileSync(resolve(dirname(executable),'lib',name),'utf8');
  assert.equal(hash(bytes),sha,`private vendor library drift: ${name}`);
  assert.equal((bytes.match(/^import .+$/gmu)??[]).length,0);
  return [name,bytes];
}));
// Only these modules are reachable from the capture entry. Function bodies mentioning
// environment/transport in declared.ms are not called; no API/client module is staged.
const imports={
  'src/services/document.ms':['import "grfon"'],
  'src/services/declared.ms':[],
  'src/uid.ms':[],
  'src/triples.ms':['import "temporal"'],
  'src/temporal.ms':[],
};
for(const [path,expected] of Object.entries(imports))
  assert.deepEqual(inputs[path].match(/^import .+$/gmu)??[],expected,path);
const output=mkdtempSync('/tmp/opencode/expert-phase11-reference-'),stage=resolve(output,'stage');
mkdirSync(stage);mkdirSync(resolve(stage,'lib'));
for(const [path,bytes] of Object.entries(inputs)) {
  if(!(Object.hasOwn(imports,path)||path.startsWith('services/')||path==='LICENSE'))continue;
  mkdirSync(dirname(resolve(stage,path)),{recursive:true});writeFileSync(resolve(stage,path),bytes);
}
for(const [name,bytes] of Object.entries(libraries))writeFileSync(resolve(stage,'lib',name),bytes);
const env={PATH:'/usr/bin:/bin',HOME:output,NO_COLOR:'1',MS_IMPORT_PATH:resolve(stage,'src')+':'+resolve(stage,'lib')};
const version=command(executable,['--version'],{cwd:stage,env}).trim();
assert.match(version,/^MiniScript 2\.0/u);
const ms=text=>'"'+text.replaceAll('"','""')+'"';
const literal=value=>value===null?'null':typeof value==='boolean'?(value?'1':'0'):
  typeof value==='string'?ms(value):typeof value==='number'?String(value):
  Array.isArray(value)?'['+value.map(literal).join(',')+']':
  '{'+Object.entries(value).map(([k,v])=>ms(k)+':'+literal(v)).join(',')+'}';
let driver=`import "temporal"
import "triples"
import "uid"
import "services/document"
import "services/declared"
import "json"
t = globals["triples"]
u = globals["uid"]
d = globals["services/document"]
r = globals["services/declared"]
j = globals["json"]
emit = function(name, value)
 print name + " " + j.toJSON(value, true)
end function
`;
for(const name of ['geocode','ipwhois','openmeteo'])driver+=`
raw = d.read(file.loadRaw("services/${name}.grfon"))
if raw isa error then
 print "FAIL document read ${name}: " + raw.message
 exit
end if
decl_${name} = d.resolve(raw)
if decl_${name} isa error then
 print "FAIL document resolve ${name}: " + decl_${name}.message
 exit
end if
emit "${name}/resolved", decl_${name}
again = d.resolve(d.read(d.text(decl_${name})))
if again isa error then
 print "FAIL document roundtrip ${name}: " + again.message
 exit
end if
emit "${name}/roundtrip", again
`;
driver+=`emit "schema", {"keys":d.keys, "lists":d.lists, "what":d.what, "paramTypes":d.paramTypes,
 "seriesKinds":d.seriesKinds, "replyModes":d.replyModes}
`;
for(const c of corpus.cases)driver+=`
answer = r.read(t, u, decl_${c.document}, ${ms(c.endpoint)}, ${literal(c.reply)}, ${literal(c.asked)})
facts = []
for fact in answer.facts
 facts.push [fact.subject, fact.predicate, fact.object, fact.at, fact.confidence, fact.source]
end for
emit ${ms(c.id)}, {"ok":answer.ok, "error":answer.error, "subject":answer.subject,
 "subjects":answer.subjects, "facts":facts, "skipped":answer.skipped}
`;
for(let i=0;i<corpus.uidCases.length;i++){
  const c=corpus.uidCases[i];
  driver+=`emit "uid/${i}", u.of(${literal(c.kind)}, ${literal(c.parts)})\n`;
}
driver+='print "P11 END"\n';
writeFileSync(resolve(stage,'capture.ms'),driver);
// One finite frozen process, no automatic retry. Preserve output before assertions.
const stdout=command(executable,['capture.ms'],{cwd:stage,env});
writeFileSync(resolve(output,'stdout.txt'),stdout);
assert.ok(stdout.endsWith('P11 END\n'),stdout);
const records={};
for(const line of stdout.trimEnd().split('\n')){
  if(line==='P11 END')continue;
  const at=line.indexOf(' ');assert.ok(at>0,line);
  const name=line.slice(0,at);assert.ok(!Object.hasOwn(records,name),'duplicate capture');
  records[name]=JSON.parse(line.slice(at+1));
}
for(const name of ['geocode','ipwhois','openmeteo'])
  assert.deepEqual(records[name+'/roundtrip'],records[name+'/resolved'],name);
for(const c of corpus.cases){
  const got=records[c.id];
  assert.equal(got.ok,1,c.id);assert.equal(got.error,null,c.id);
  assert.equal(got.subject,c.subject,c.id);
  assert.deepEqual(got.facts,c.expectedFacts,c.id);
  assert.equal(got.skipped.length,c.expectedSkippedCount,c.id);
}
for(let i=0;i<corpus.uidCases.length;i++)assert.equal(records['uid/'+i],corpus.uidCases[i].expected);
assert.deepEqual(runtimeInputs(wdos),runtimeBefore,'runtime drift during capture');
const capture={referenceRevision:revision,version,pins,corpusSha256:hash(readFileSync(resolve(here,'phase11-corpus.json'))),
  driverSha256:hash(driver),stdoutSha256:hash(stdout),records,
  safety:{networkCalls:0,environmentReads:0,apiModulesStaged:0,dotenvFilesStaged:0,
    runtimeInputs:Object.keys(runtimeBefore).length,transport:'none',qualification:'reference evidence only'}};
writeFileSync(resolve(output,'capture.json'),JSON.stringify(capture,null,2)+'\n');
console.log(JSON.stringify({output,documents:3,roundtrips:3,mappings:3,uidVectors:corpus.uidCases.length,
  facts:corpus.cases.reduce((n,c)=>n+c.expectedFacts.length,0),stdoutSha256:capture.stdoutSha256}));
