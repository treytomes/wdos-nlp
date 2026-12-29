/** Explicit pinned private original-session execution, not main/test.run or live providers. */
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {blob,command,hash,here,json,revision,source,stageReference} from './phase7-common.mjs';
assert.equal(process.argv.length,2,'capture-phase8-reference takes no options');
const corpus=json('phase8-corpus.json');
assert.equal(corpus.referenceRevision,revision);
const ref=stageReference('expert-phase8-reference');
// Repl is an audited pure submodule with no imports; archive ONLY its pinned code.
const replPin='003384ab6e6550d050d4b3786f0232e1af2dc0ac';
const repl=command('git',['-C',resolve(source,'src/repl'),'show',`${replPin}:repl.ms`]);
assert.ok(!/^import /mu.test(repl));
mkdirSync(resolve(ref.stage,'src/repl'),{recursive:true});
writeFileSync(resolve(ref.stage,'src/repl/repl.ms'),repl);
// Audited session imports only repl/mermaid/providers; providers has no imports or top-level requests.
assert.deepEqual(blob('src/session.ms').match(/^import .+$/gmu),['import "repl/repl"','import "mermaid"','import "providers"']);
assert.ok(!/^import /mu.test(blob('src/providers.ms')));
const ms=text=>'"'+text.replaceAll('"','""')+'"';
const records=[];
for(const c of corpus.cases) {
  const driver=`import "triples"
import "knowledge"
import "rule"
import "schema"
import "rete"
import "repl/repl"
import "session"
t = globals["triples"]
k = globals["knowledge"]
r = globals["rule"]
h = globals["session"]
t.today = {"year":2026,"month":12,"day":16}
script = [${c.script.map(ms).join(',')}]
control = {"at":0}
reader = function(prompt)
  print "P8 ASK " + prompt
  if control.at >= script.len then return null
  control.at = control.at + 1
  return script[control.at - 1]
end function
writer = function(line)
  print "P8 SAY " + line
end function
types = k.parseSchema((${ms(c.schema)}).split(char(10)))
s = {"triples":t,"Rule":r.Rule,"facts":[],"rules":[],"depth":8,"minConfidence":0,
  "verbose":0,"nlp":0,"style":null,"schema":globals["schema"],"types":types,
  "paths":{},"knowledge":k,"rete":globals["rete"],"providers":null,"offline":1,
  "io":{"read":@reader,"say":@writer}}
h.run(s)
rows = []
for f in s.facts
  rows.push(t.termText(f.subject) + "," + f.predicate + "," + t.termText(f.object))
end for
print "P8 FACTS " + rows.join(";")
print "P8 RULES " + s.rules.len
print "P8 END"
`;
  const path=resolve(ref.stage,'phase8-case.ms');writeFileSync(path,driver);
  const stdout=command(ref.executable,[path],{cwd:ref.stage,env:ref.env,input:'',timeout:5000,maxBuffer:65536});
  writeFileSync(resolve(ref.output,c.id+'.stdout'),stdout);
  assert.equal((stdout.match(/^P8 END$/gmu)??[]).length,1,stdout);
  assert.equal(stdout.match(/^P8 FACTS (.*)$/mu)?.[1],c.facts,stdout);
  assert.equal(stdout.match(/^P8 RULES (.*)$/mu)?.[1],String(c.rules),stdout);
  assert.ok(stdout.includes(c.referenceWitness),stdout);
  records.push({id:c.id,facts:c.facts,rules:c.rules,stdoutSha256:hash(stdout),driverSha256:hash(driver)});
}
writeFileSync(resolve(ref.output,'results.json'),JSON.stringify({
  referenceRevision:revision,binarySha256:hash(readFileSync(ref.executable)),
  replPin,replSha256:hash(repl),corpusSha256:hash(readFileSync(resolve(here,'phase8-corpus.json'))),records
},null,2)+'\n');
console.log(`original Phase8 session: 6/6 independent final-state/witness cases pass; captures ${ref.output}`);
