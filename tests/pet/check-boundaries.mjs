/** Static dependency checks, not a sandbox or a substitute for runtime tests. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const {readSource}=await import(pathToFileURL(resolve(process.env.WDOS_ROOT??'../wdos','src/cog/reader.js')).href);
const frozen={
  'pet/domain/facts.kb':'c8327775cd15291042d4154b2741457fa32f05bca36a0a717cf00ed925856521',
  'pet/domain/rules.kb':'413dd437552d032abbc00a4f938baee46ad29aa1469afd3b3f3e2ecf1fae45da',
  'pet/domain/schema.kb':'1c39d87cf16e75f2f4775f9cc0314f59164d7c22547642c63f50bb91beb6a45b',
  'pet/domain/v1/facts.kb':'e070560bded1c54296e786ba8574126533851d2299def848ff11bd9a36610fae',
  'pet/domain/v1/rules.kb':'fc6b8c82b47d9ebf9e722962002d9352a928a386c0f58acdcf87c9987128f475',
  'pet/domain/v1/schema.kb':'34884cee6a169cc55d585bffa16054f548b96827bf9c4ca6cca447b8767874c4',
};
for(const [file,hash] of Object.entries(frozen))
  assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),hash,file);
const deps={'console-layout':[],'console-clock':[],'console-inspect':['console-layout.lisp'],
  console:['simulation.lisp','console-layout.lisp','console-clock.lisp','console-inspect.lisp','console-ui'],model:[],generation:['model.lisp','random'],physiology:['generation.lisp'],
  world:['model.lisp'],effects:['model.lisp'],actions:['world.lisp','effects.lisp','physiology.lisp'],
  perception:['world.lisp'],controller:['actions.lisp','perception.lisp'],
  simulation:['controller.lisp','reasoning.lisp'],
  reasoning:['perception.lisp','effects.lisp','../nlp/expert/session/network.lisp','file-data']};
function inspect(name,source) {
  const parsed=readSource(source),chars=Array.from(source);assert.equal(parsed.error,null,name);
  const text=n=>chars.slice(n.start,n.end).join('');
  const imports=[],names=new Set(),owners=new Map();
  function walk(n,fn) {
    const parts=n.children??[];
    if(!parts.length){
      const atom=text(n).replace(/^'/u,'');
      if(name.startsWith('console')) {
        assert.doesNotMatch(atom,/^(?:%pet-|%ui-|edit-|input-read-event$|read-key$|ui-run!$)/u,'lab boundary');
        if(['ui-read-events','ui-drive!','with-input-events','with-console-screen'].includes(atom))
          owners.set(atom,(owners.get(atom)??0)+1);
      }
      if(/^%?expert-/u.test(atom))assert.ok(name==='reasoning'&&!atom.startsWith('%')&&atom!=='expert-session-network-open!',`${name}: Expert ${atom}`);
      if(name!=='reasoning')assert.doesNotMatch(atom,/^(?:open-.*-file|call-with-.*-file|file-.*|delete-file|directory-list|make-directory|load|eval|read|read-line|display|newline|current-second|current-jiffy|sleep!|system|http-.*)$/u,`${name}: I/O ${atom}`);
      if(name==='controller')assert.doesNotMatch(atom,/^(?:food|bed|quantity|replenishment-tick|%pet-world-data|pet-world-state|%pet-action-cause)$/u,'controller resource truth');
      if(name==='controller'&&['%pet-plan','%pet-rank','%pet-before?','%pet-neighbor'].includes(fn))
        assert.doesNotMatch(atom,/^(?:world|configuration|%pet-start|%pet-executor|pet-exploration-choice|prng-.*)$/u,'ranker boundary');
      return;
    }
    const op=text(parts[0]);
    if(op==='require'){assert.equal(parts.length,2);imports.push(text(parts[1]).replace(/^["']|"$/gu,''));return;}
    if(op==='define'&&parts[1].children?.length){fn=text(parts[1].children[0]);names.add(fn);}
    if(['physiology','generation'].includes(name))assert.doesNotMatch(op,/^(?:write|write-.*|print|open-.*|read-.*)$/u,'pure I/O');
    for(const child of parts)walk(child,fn);
  }
  for(const form of parsed.nodes)walk(form,'');
  assert.deepEqual(imports,deps[name],name+' dependency list');
  if(name==='console')for(const owner of ['ui-read-events','ui-drive!','with-input-events','with-console-screen'])
    assert.equal(owners.get(owner),1,'one lab owner: '+owner);
  if(name.startsWith('console-'))assert.equal(owners.size,0);
  if(name==='controller')for(const k of ['%pet-plan','%pet-rank','%pet-before?'])assert.ok(names.has(k));
}
const files=Object.fromEntries(Object.keys(deps).map(name=>[name,readFileSync(`pet/${name}.lisp`,'utf8')]));
for(const [name,s] of Object.entries(files))inspect(name,s);
for(const [name,bad] of [['console-clock','(ui-read-events)'],['console-inspect','(%pet-get s key)'],
  ['console','(require "/usr/util/edit/init.lisp")'],
  ['console','(%pet-sim-exec sim)'],['console','(expert-session-query s q)'],
  ['console','(ui-read-events)'],['console','(input-read-event 0)'],
  ['simulation',"(require 'console-ui)"],['controller',"(%pet-get w 'food)"],['controller','(expert-session-query s q)'],
  ['generation','(require "ui.lisp")'],['physiology','(display 1)'],['reasoning','(expert-session-network-open! s)'],
  ['controller',"(define (%pet-plan m g p b r) (%pet-get m 'world))"]])
  assert.throws(()=>inspect(name,files[name]+'\n'+bad+'\n'),bad);
console.log('Pet boundaries: 6 frozen templates, 14 modules, 14 negative controls passed');
