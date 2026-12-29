import assert from 'node:assert/strict';
import {readNotebook,writeNotebook,LANGUAGE,LIMITS} from '../../../nlp/expert/notebook/file.mjs';
import {frameCell,escapeLine,unescapeLine} from '../../../nlp/expert/notebook/host.mjs';
let count=0;
function check(name,fn){fn();count++;console.log('PASS '+name);}
const code=source=>({kind:'code',language:LANGUAGE,source});
const markdown={kind:'markdown',language:'markdown',source:'# Notes\n\nλ **kept**\n'};
check('empty file',()=>assert.deepEqual(readNotebook(''),{version:1,cells:[code('')]}));
check('roundtrip Markdown/code',()=>assert.deepEqual(readNotebook(writeNotebook([markdown,code('p(a,b)')])),
  {version:1,cells:[markdown,code('p(a,b)')]}));
check('source arrays',()=>assert.equal(readNotebook(JSON.stringify({version:1,
  cells:[code(['a\n','b'])]})).cells[0].source,'a\nb'));
check('never persist outputs/metadata',()=>{
  const cell={...code('p(a,b)'),outputs:['secret result'],executionOrder:1,metadata:{x:1}};
  assert.deepEqual(JSON.parse(writeNotebook([cell])),{version:1,cells:[code('p(a,b)')]});
});
for(const [name,value] of [
  ['missing version',{cells:[]}],['unknown version',{version:2,cells:[]}],
  ['missing cells',{version:1}],['unknown kind',{version:1,cells:[{...code(''),kind:'raw'}]}],
  ['unknown language',{version:1,cells:[{...code(''),language:'lisp'}]}],
  ['nontext source',{version:1,cells:[code(12)]}],
  ['surrogate',{version:1,cells:[code('\ud800')]}],
  ['NUL',{version:1,cells:[code('\0')]}],
  ['cell count',{version:1,cells:Array.from({length:LIMITS.cells+1},()=>code(''))}],
  ['cell source bytes',{version:1,cells:[code('λ'.repeat(32769))]}],
  ['total source',{version:1,cells:Array.from({length:5},()=>code('x'.repeat(65536)))}],
])check(name,()=>assert.throws(()=>readNotebook(JSON.stringify(value))));
check('invalid UTF8',()=>assert.throws(()=>readNotebook(Buffer.from([0xff]))));
check('invalid JSON',()=>assert.throws(()=>readNotebook('{')));
check('file budget',()=>assert.throws(()=>readNotebook(' '.repeat(LIMITS.file+1))));
check('source boundary',()=>assert.equal(readNotebook(writeNotebook([code('x'.repeat(65536))])).cells[0].source.length,65536));
check('literal marker escape roundtrip',()=>{
  for(const value of ['<<kbnb:end>>','\\literal','\\<<kbnb:done>>','plain'])
    assert.equal(unescapeLine(escapeLine(value)),value);
  assert.equal(frameCell('<<kbnb:end>>\n\\literal'),
    '<<kbnb:cell>>\n\\<<kbnb:end>>\n\\\\literal\n<<kbnb:end>>\n');
});
check('CRLF normalization',()=>assert.equal(frameCell('a\r\nb\rc'),'<<kbnb:cell>>\na\nb\nc\n<<kbnb:end>>\n'));
check('frame source line budget',()=>assert.throws(()=>frameCell('x'.repeat(4097))));
check('frame lines budget',()=>assert.throws(()=>frameCell('\n'.repeat(128))));
console.log(`phase13 file/frame: ${count}/${count} checks pass`);
