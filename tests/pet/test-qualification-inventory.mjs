import assert from 'node:assert/strict';
import {verifyInventory} from './qualification-inventory.mjs';
const h='ab'.repeat(32), names=['manifest.json','result.json'];
for(const v of ['compiled','reference'])for(const m of ['isolated','grouped'])for(const ext of ['time','json','exit.json','out','err','jsonl'])names.push(`${v}-${m}.${ext}`);
const map=keys=>Object.freeze(Object.fromEntries(keys.map(k=>[k,h])));
const all=map(names), fail=map(['manifest.json','failure.json','reference-isolated.err']);
assert.deepEqual(verifyInventory(all,map(names.toReversed()),true),names.toSorted());
assert.deepEqual(verifyInventory(fail,fail,false),Object.keys(fail).sort());
let n=2;
for(const key of names){const part=map(names.filter(x=>x!==key));assert.throws(()=>verifyInventory(part,part,true));n++;}
for(const bad of ['failure.json','reference-isolated.json\n','../manifest.json','toString','__proto__','compiled-grouped.log','x/y']){const a=map([...names,bad]);assert.throws(()=>verifyInventory(a,a,true));n++;}
for(const x of [null,[],42,{},fail,{...all,'result.json':'c'.repeat(64)}]){assert.throws(()=>verifyInventory(x,all,true));assert.throws(()=>verifyInventory(all,x,true));n+=2;}
for(const digest of [h+'\n',h.toUpperCase(),h.slice(1),123]){const a={...fail,'manifest.json':digest};assert.throws(()=>verifyInventory(a,a,false));n++;}
for(const x of [all,map(['failure.json']),map(['manifest.json']),{...fail,'result.json':h}]){assert.throws(()=>verifyInventory(x,x,false));n++;}
assert.throws(()=>verifyInventory(all,all,1));console.log(n+1,'inventory controls passed');
