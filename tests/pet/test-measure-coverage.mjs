import {parseTiming} from './parse-timing.mjs';
import assert from 'node:assert/strict';
const sample='0.29 1.01 0.00 33 0\n';
assert.deepEqual(parseTiming(sample),{elapsedSeconds:0.29,userSeconds:1.01,systemSeconds:0,maxRssKiB:33});
assert.deepEqual(parseTiming('134.56 0.00 0.02 100000 0\n'),{elapsedSeconds:134.56,userSeconds:0,systemSeconds:0.02,maxRssKiB:100000});
assert.notEqual(parseTiming(sample),parseTiming(sample));
let n=3;
for(const bad of [null,new String(sample),sample.trim(),sample+'\n',' '+sample,sample+sample,sample.replace(' ','  '),sample.replace(' ','\t'),sample.replace('\n','\r\n'),sample.replace('0\n','1\n'),sample.replace('0\n','00\n'),...['0','-5','033','1.2','9007199254740992'].map(x=>sample.replace('33',x)),...['1','1.0','0.123','1e2','00.00','-0.00','90071992547409.92','NaN','0x29'].map(x=>sample.replace('0.29',x))]){assert.throws(()=>parseTiming(bad));n++;}
console.log(n,'timing checks passed');
import {validateCheckout, mergeReports, measurementPlan} from './measurement-plan.mjs';
const sha='a'.repeat(40);
validateCheckout('full',sha,sha,'');
validateCheckout('layout',sha,sha,' M local');
for(const args of [['full',sha,sha,'?? new'],['full',sha,sha,' M x'],['layout',sha,'b'.repeat(40),''],['layout','a','a',''],['bad',sha,sha,'']])
  assert.throws(()=>validateCheckout(...args));
assert.deepEqual(measurementPlan('layout').map(x=>[x.vm,x.mode,x.starts]),[
 ['reference','isolated',4],['reference','grouped',1],['compiled','grouped',1],['compiled','isolated',4]]);
assert.deepEqual(measurementPlan('full').map(x=>x.starts),[97,57,57,97]);
assert.throws(()=>measurementPlan(''));
const base={vm:'reference',metric:'test',points:[{id:0,filename:'pet/a.lisp',line:1,covered:true},{id:1,filename:'pet/console.lisp',line:1,covered:false}]};
const second={...base,vm:'compiled',points:base.points.map(p=>({...p,covered:!p.covered}))};
assert.equal(mergeReports(base,second).covered,2);
for(const pair of [[base,base],[second,base],[{...base,focusedSuite:'console-layout'},second],[base,{...second,points:second.points.toReversed()}]])assert.throws(()=>mergeReports(...pair));
console.log('Checkout, order and merged-report controls passed');
