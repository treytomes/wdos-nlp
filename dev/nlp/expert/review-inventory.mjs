/** Optional maintainer inventory: read pinned Git blobs, never run original code.
 * --write regenerates only Phase 1 review artifacts and the licensed data freeze.
 */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const PROJECT=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const WDOS=resolve(process.env.WDOS_ROOT ?? resolve(PROJECT,'../wdos'));
const EXPERT=resolve(PROJECT,'../lisp-expert');
const MICRO=resolve(PROJECT,'../micro-expert');
const EXPERT_REV='9af692cc77d756cd12ad51c3f05708090f0cb6ed';
const MICRO_REV='274dda965bd1fdadc7274c6241abef9d8d3267a8';
const {readAll}=await import(pathToFileURL(resolve(WDOS,'src/cog/reader.js')).href);
const {Pair,Sym,NIL}=await import(pathToFileURL(resolve(WDOS,'src/cog/values.js')).href);
const {writeString}=await import(pathToFileURL(resolve(WDOS,'src/cog/printer.js')).href);
const git=(root,...args)=>execFileSync('git',args,{cwd:root,maxBuffer:8*1024*1024});
const blob=(root,rev,path)=>git(root,'show',`${rev}:${path}`);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const array=value=>{
  const out=[];
  while(value instanceof Pair) {out.push(value.car);value=value.cdr;}
  return out;
};
const head=value=>value instanceof Pair && value.car instanceof Sym ? value.car.name : null;
const symbols=value=>{
  if(value instanceof Sym) return [value.name];
  if(value instanceof Pair) return [...symbols(value.car),...symbols(value.cdr)];
  if(Array.isArray(value)) return value.flatMap(symbols);
  return [];
};
const walk=(value,fn)=>{
  if(value instanceof Pair) {fn(value);walk(value.car,fn);walk(value.cdr,fn);}
  else if(Array.isArray(value)) for(const item of value) walk(item,fn);
};
const moduleTags={'knowledge-base':'kb','inference-core':'core','backward-chaining':'backward','forward-chaining':'forward',
  explanation:'explanation',persistence:'persistence',names:'names',data:'data',views:'views',main:'app'};
const target=(name,module,exported)=>{
  if(exported) return name.startsWith('*') ? '*expert-'+name.slice(1) : 'expert-'+name;
  const local=name.startsWith('%')?name.slice(1):name.startsWith('*')?'state-'+name.slice(1,-1):'internal-'+name;
  return '%expert-'+(moduleTags[module] ?? (module.startsWith('test-')?module:'app'))+'-'+local;
};
const files=git(EXPERT,'ls-tree','-r','--name-only',EXPERT_REV,'expert').toString().trim().split('\n')
  .filter(path=>path.endsWith('.lisp'));
const modules=[],suites=[],qualified=new Map();
for(const path of files) {
  const bytes=blob(EXPERT,EXPERT_REV,path),text=bytes.toString();
  // Exactly one host-specific send occurs in the ten suites; retain the finding
  // but replace it for STATIC inventory parsing only, never for execution.
  const hostSend='[[(smalltalk FileLocator) temp] fullName]';
  const parseText=text.replace(hostSend,'EXPERT_HOST_SEND_NOT_PORTABLE');
  const forms=readAll(parseText);
  const declarations=forms.filter(form=>head(form)==='library');
  const exports=declarations.flatMap(form=>array(array(form)[2]).slice(1).map(x=>x.name));
  const definitions=forms.filter(form=>['define','define-syntax','define-macro'].includes(head(form))).map(form=>{
    const parts=array(form),binding=parts[1] instanceof Pair ? parts[1].car : parts[1];
    return {name:binding.name,kind:head(form),exported:exports.includes(binding.name),
      formals:parts[1] instanceof Pair?writeString(parts[1].cdr):null,
      target:target(binding.name,path.split('/').at(-1).slice(0,-5),exports.includes(binding.name))};
  });
  const imports=forms.filter(form=>head(form)==='require').map(writeString);
  for(const form of forms) for(const name of symbols(form)) if(/^expert\/[^:]+:/u.test(name)) {
    const refs=qualified.get(name) ?? new Set();refs.add(path);qualified.set(name,refs);
  }
  if(path.startsWith('expert/test/')) {
    const tests=[];
    for(const form of forms) if(head(form)==='define-test') {
      const parts=array(form),checks=[];
      walk(form,item=>{if(/^check(?:$|-)/u.test(head(item) ?? '')) checks.push(writeString(item));});
      tests.push({name:parts[1].name,staticCheckForms:checks.length});
    }
    suites.push({path,sha256:hash(bytes),imports,definitions,tests,staticCheckForms:tests.reduce((sum,t)=>sum+t.staticCheckForms,0),
      hostSend:text.includes(hostSend)?hostSend:null,
      execution:'unavailable: no installed Pharo VM/image; static forms are not executed counts'});
  } else {
    const setters=new Set(),macros=[];
    for(const form of forms) {
      walk(form,item=>{if(head(item)==='set!') setters.add(writeString(array(item)[1]));});
      if(head(form)==='define-syntax') macros.push({name:array(form)[1].name,
        referencedSymbols:[...new Set(symbols(form))]});
    }
    modules.push({path,sha256:hash(bytes),bytes:bytes.length,lines:text.split('\n').length-1,
      library:declarations.map(form=>array(form)[1].name),exports,imports,definitions,globalSetters:[...setters],macros});
  }
}
// Examples are inventoried separately; only the ten top-level files are modules.
const examples=modules.filter(m=>m.path.includes('/examples/'));
const engine=modules.filter(m=>!m.path.includes('/examples/'));
assert.equal(engine.length,10);assert.equal(suites.length,10);
const byName=new Map();
for(const m of engine) for(const d of m.definitions) {
  const owners=byName.get(d.name) ?? [];owners.push(m.path);byName.set(d.name,owners);
}
const collisions=[...byName].filter(([,owners])=>owners.length>1).map(([name,owners])=>({name,owners}));
const qualifiedAccesses=[...qualified].map(([name,paths])=>({name,paths:[...paths]}));
const filesUnder=directory=>readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
  const path=resolve(directory,entry.name);
  return entry.isDirectory()?filesUnder(path):entry.isFile()&&entry.name.endsWith('.lisp')?[path]:[];
});
const peerNames=new Map();
for(const path of [...filesUnder(resolve(WDOS,'lib')),...filesUnder(resolve(PROJECT,'nlp')).filter(p=>!p.startsWith(resolve(PROJECT,'nlp/expert')+'/'))]) {
  // Whole datum symbol scans deliberately overapproximate local bindings and quoted data.
  for(const name of new Set(readAll(readFileSync(path,'utf8')).flatMap(symbols))) {
    const owners=peerNames.get(name) ?? [];owners.push(path.startsWith(WDOS)?'wdos/'+path.slice(WDOS.length+1):path.slice(PROJECT.length+1));
    peerNames.set(name,owners);
  }
}
// Primitive/special definitions are JS rather than library Lisp.
for(const relative of ['src/cog/builtins.js','src/cog/interpreter.js','src/cog/system.js']) {
  const text=readFileSync(resolve(WDOS,relative),'utf8');
  for(const match of text.matchAll(/\b(?:def|S\.set)\('([^']+)'/gu)) {
    const owners=peerNames.get(match[1]) ?? [];owners.push('wdos/'+relative);peerNames.set(match[1],owners);
  }
}
const peerCollisions=[...byName].filter(([name])=>peerNames.has(name))
  .map(([name,owners])=>({name,owners,peerOccurrences:peerNames.get(name)}));
const allTargets=engine.flatMap(m=>m.definitions.map(d=>d.target));
assert.equal(new Set(allTargets).size,allTargets.length,'target naming collision: '+allTargets.filter((x,i)=>allTargets.indexOf(x)!==i).join(', '));
for(const name of allTargets) assert.ok(!peerNames.has(name),'target peer collision: '+name);
const inventory={sourceRevision:EXPERT_REV,method:'Pinned Git blobs parsed by wdos readAll; no source evaluation. Top-level definitions only. Peer symbol scans are conservative occurrences, not binding resolution.',
  modules:engine,examples,suites,collisions,qualifiedAccesses,peerCollisions,
  targetNamesUnique:true,targetNamesAbsentFromScannedPeers:true};
const exportByPath=new Map(modules.map(m=>[m.path,m.exports]));
for(const item of [...modules,...suites]) item.importedNames=item.imports.map(form=>{
  const parts=array(readAll(form)[0]),arg=parts[1];
  if(parts.length>2) return {form,names:symbols(parts[3]).filter(x=>x!=='quote'),selection:'source only-list; normalize before port'};
  if(arg?.text) {
    const path=resolve('/source',dirname(item.path),arg.text).slice('/source/'.length);
    return {form,names:exportByPath.get(path) ?? [],resolution:exportByPath.has(path)?path:'external source not inventoried'};
  }
  return {form,names:[],resolution:'external Pharo library; full exports unavailable here'};
});
const normativePaths=['docs/wiki/kb-grammar.md','src/knowledge.ms','src/triples.ms','src/temporal.ms','src/schema.ms',
  'test/knowledge.ms','test/relations.ms','test/schema.ms','test/temporal.ms','test/domain.ms','test/absence.ms'];
inventory.domainReview=normativePaths.map(path=>({path,revision:MICRO_REV,sha256:hash(blob(MICRO,MICRO_REV,path))}));
const provenance={source:'micro-expert',revision:MICRO_REV,sourceDirectory:'data',license:'MIT; see LICENSE.micro-expert',
  files:Object.fromEntries(['schema.kb','facts.kb','rules.kb'].map(name=>{
    const bytes=blob(MICRO,MICRO_REV,'data/'+name);
    return [name,{sha256:hash(bytes),bytes:bytes.length}];
  }))};
const outputs=new Map([
  [resolve(PROJECT,'dev/nlp/expert/source-inventory.json'),JSON.stringify(inventory,null,2)+'\n'],
  [resolve(PROJECT,'nlp/expert/domains/family/provenance.json'),JSON.stringify(provenance,null,2)+'\n'],
  [resolve(PROJECT,'nlp/expert/domains/family/LICENSE.micro-expert'),blob(MICRO,MICRO_REV,'LICENSE')],
  ...['schema.kb','facts.kb','rules.kb'].map(name=>[resolve(PROJECT,'nlp/expert/domains/family',name),blob(MICRO,MICRO_REV,'data/'+name)]),
]);
for(const [path,content] of outputs) {
  if(process.argv.includes('--write')) {mkdirSync(dirname(path),{recursive:true});writeFileSync(path,content);}
  else assert.equal(hash(readFileSync(path)),hash(content),path);
}
console.log(`Pinned review: ${engine.length} modules, ${suites.length} suites, ${engine.reduce((n,m)=>n+m.definitions.length,0)} bindings, ${collisions.length} duplicate names; ${allTargets.length} unique peer-free target names`);
for(const suite of suites) console.log(`${suite.path}: ${suite.tests.length} test definitions, ${suite.staticCheckForms} static check forms (NOT execution totals)`);
