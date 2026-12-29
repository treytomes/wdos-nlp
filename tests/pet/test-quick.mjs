import assert from 'node:assert/strict';import {quick} from './run-quick.mjs';
let checks=0;const ok=(stdout)=>({status:0,stdout,stderr:''});const label=(s,v)=>`${v}/${s}: 3/3 checks pass`;const args=Object.freeze(['--vm','compiled','--suite','console-clock']);const line=label('console-clock','compiled');const calls=[];
assert.equal(quick([],a=>{calls.push(a);return ok('note\n'+['reference','compiled'].map(v=>label(a[1],v)).join('\n')+'\nEvidence: elsewhere\n');}),24);checks++;
assert.deepEqual(calls,['console-inspect','console-layout','console-clock','console-memory'].map(s=>['--suite',s]));checks++;
assert.equal(quick(args,a=>{assert.deepEqual(a,['--suite','console-clock','--vm','compiled']);return ok(line)}),3);checks++;
for(const bad of [['--suite'],['--vm','wrong'],['--vm','compiled','--vm','compiled'],['--suite','console-clock','--suite','console-layout'],['--suite','console'],['--suite=console-layout'],['x'],['--help'],['--vm']]){let n=0;assert.throws(()=>quick(bad,()=>n++),TypeError);assert.equal(n,0);checks++;}
for(const bad of ['',line+'\n'+line,line+'\n'+label('console-clock','reference'),line.replace('clock','layout'),line.replace('3/3','3/4'),line.replace('3/3','0/0'),line.replace('3/3','01/01'),line.replace('3/3','9007199254740992/9007199254740992'),line+'!',line+'\nwrong checks pass',line.replace('compiled','reference')]){assert.throws(()=>quick(args,()=>ok(bad)));checks++;}
for(const extra of [{status:null},{status:1},{stderr:'warning'},{error:Error('x')}]){let n=0;assert.throws(()=>quick(['--vm','compiled'],a=>{n++;return {...ok(label(a[1],'compiled')),...extra}}));assert.equal(n,1);checks++;}
console.log(checks,'cases passed');
