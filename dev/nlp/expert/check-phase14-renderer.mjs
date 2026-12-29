/** Production renderer with injected DOM fixtures; not browser/VS Code certification. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {project} from './phase7-common.mjs';

const NS='http://www.w3.org/2000/svg';
class Element {
  constructor(tag){this.localName=tag;this.children=[];this.attributes=[];this.namespaceURI=NS;this.textContent='';}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=children;}
  setAttribute(name,value){this.attributes.push({name,value});}
  querySelectorAll(){return this.children.flatMap(child=>[child,...child.querySelectorAll()]);}
}
const node=(tag,attrs={},children=[])=>{
  const e=new Element(tag);
  for(const [name,value] of Object.entries(attrs))e.setAttribute(name,value);
  e.append(...children);return e;
};
const fixtures=new Map();
let parses=0,imports=0,count=0;
globalThis.document={createElement:tag=>new Element(tag),importNode:root=>{imports++;return root;}};
globalThis.DOMParser=class {
  parseFromString(text,mime){
    parses++;assert.equal(mime,'image/svg+xml');
    const root=fixtures.get(text);assert.ok(root,'Missing explicit DOM fixture');
    return {documentElement:root,querySelector:()=>root.localName==='parsererror'?root:null};
  }
};
const source=readFileSync(resolve(project,'vscode-ext/expert/renderer.js'),'utf8');
const {activate}=await import('data:text/javascript;base64,'+Buffer.from(source+
  '\n//# sourceURL=expert-renderer-under-test.js\n').toString('base64'));
const messages=[],renderer=activate({postMessage:message=>messages.push(message)});
const render=(mime,text,id='output')=>{
  const target=new Element('target');
  renderer.renderOutputItem({mime,id,text:()=>text},target);return target;
};
const SVG='application/vnd.wdos.expert.svg+json',ASK='application/vnd.wdos.expert.ask+json';
const check=(name,fn)=>{fn();count++;console.log('PASS '+name);};
const svg=(name,root)=>{const key='<fixture-'+name+'/>';fixtures.set(key,root);return key;};
const refused=text=>{
  const before=imports,target=render(SVG,JSON.stringify({text}));
  assert.equal(target.children[0]?.localName,'pre');
  assert.equal(imports,before,'Rejected markup imported into presentation');
};
check('valid same-document marker',()=>{
  const root=node('svg',{xmlns:NS},[
    node('defs',{},[node('marker',{id:'arrow'},[node('path',{d:'M 0 0 L 1 1'})])]),
    node('line',{'marker-end':'url(#arrow)'})]);
  assert.equal(render(SVG,JSON.stringify({text:svg('valid',root)})).children[0],root);
});
check('generated escaped graph metadata remains inert',()=>{
  const root=node('svg',{xmlns:NS},[node('metadata',{id:'expert-metadata'}),node('rect',{width:'200',height:'80'})]);
  root.children[0].textContent='(((\"a\" \"b\")) ((\"a\" p \"b\"))) <script>plain escaped data</script>';
  assert.equal(render(SVG,JSON.stringify({text:svg('metadata',root)})).children[0],root);
});
check('metadata refuses nested SVG markup',()=>{
  refused(svg('metadata-markup',node('svg',{},[node('metadata',{},[node('g')])])));
});
check('metadata refuses nested foreign markup',()=>{
  const child=node('div');child.namespaceURI='http://www.w3.org/1999/xhtml';
  refused(svg('metadata-foreign',node('svg',{},[node('metadata',{},[child])])));
});
for(const [name,root] of [
  ['script',node('svg',{},[node('script')])],
  ['foreignObject',node('svg',{},[node('foreignObject')])],
  ['image',node('svg',{},[node('image',{href:'https://example.invalid/image'})])],
  ['style',node('svg',{},[node('style')])],
  ['event handler',node('svg',{onload:'evil()'})],
  ['inline style',node('svg',{style:'fill:red'})],
  ['external URL',node('svg',{},[node('path',{fill:'url(https://example.invalid/a)'})])],
  ['escaped CSS URL',node('svg',{},[node('path',{fill:'u\\72l(//example.invalid/a)'})])],
  ['javascript URL',node('svg',{},[node('text',{fill:'javascript:evil()'})])],
  ['unknown local reference',node('svg',{},[node('path',{fill:'url(#missing)'})])],
  ['duplicate ID',node('svg',{},[node('g',{id:'same'}),node('g',{id:'same'})])],
  ['invalid ID',node('svg',{},[node('g',{id:'bad id'})])],
  ['attribute bound',node('svg',{width:'1'.repeat(65537)})],
  ['parser error',node('parsererror')],
  ['non-SVG root',node('g')],
  ['node bound',node('svg',{},Array.from({length:8192},()=>node('g')))]
])check(name,()=>refused(svg(name,root)));
check('foreign namespace',()=>{
  const root=node('svg',{},[node('g')]);root.children[0].namespaceURI='urn:foreign';
  refused(svg('namespace',root));
});
for(const text of ['<!DOCTYPE svg><svg/>','<!ENTITY x "bad"><svg/>','<?xml version="1.0"?><svg/>'])
  check('declaration rejected before DOM parse',()=>{
    const before=parses;refused(text);assert.equal(parses,before);
  });
check('SVG text bound',()=>refused('x'.repeat(1048577)));
check('malformed JSON',()=>assert.equal(render(ASK,'{').children[0]?.localName,'pre'));
for(const value of [null,0,true,'text',[],{}])
  check('invalid ask envelope '+JSON.stringify(value),()=>assert.doesNotThrow(()=>render(ASK,JSON.stringify(value))));
check('JSON envelope bound',()=>assert.equal(render(ASK,' '.repeat(8388609)).children[0]?.localName,'pre'));
for(const [name,changes] of [
  ['nonce bound',{nonce:'x'.repeat(129)}],['ID bound',{id:'x'.repeat(129)}],
  ['prompt bound',{prompt:'x'.repeat(65537)}],['context bound',{why:'x'.repeat(65537)}],
  ['invalid scalar',{prompt:'\ud800'}],['NUL',{why:'\0'}]
])check('ask '+name,()=>{
  const target=render(ASK,JSON.stringify({nonce:'bounded',id:'1',prompt:'value?',why:'',...changes}));
  assert.equal(target.children[0]?.localName,'pre');
});
check('Answer sends once, then disables',()=>{
  const target=render(ASK,JSON.stringify({nonce:'nonce',id:'1',prompt:'value?',why:'actual support'}),'answer');
  const [why,label,answer,skip]=target.children[0].children,input=label.children[0];
  assert.equal(why.textContent,'actual support');input.value='carol';
  answer.onclick();skip.onclick();
  assert.deepEqual(messages.at(-1),{type:'answer',id:'1',nonce:'nonce',value:'carol'});
  assert.equal(messages.length,1);assert.equal(input.disabled,true);
});
check('Skip sends null',()=>{
  const target=render(ASK,JSON.stringify({nonce:'other',id:'2',prompt:'value?',why:''}),'skip');
  target.children[0].children[3].onclick();assert.equal(messages.at(-1).value,null);
});
check('disposed output cannot submit',()=>{
  const target=render(ASK,JSON.stringify({nonce:'late',id:'3',prompt:'value?',why:''}),'late');
  renderer.disposeOutputItem('late');const before=messages.length;
  target.children[0].children[3].onclick();assert.equal(messages.length,before);
});
check('replacement disables old controls without consuming new ask',()=>{
  const ask={nonce:'old',id:'4',prompt:'value?',why:''};
  const old=render(ASK,JSON.stringify(ask),'same-output');
  const fresh=render(ASK,JSON.stringify({...ask,nonce:'fresh'}),'same-output');
  const before=messages.length;
  old.children[0].children[3].onclick();assert.equal(messages.length,before);
  assert.equal(old.children[0].children[1].children[0].disabled,true);
  fresh.children[0].children[3].onclick();assert.equal(messages.length,before+1);
  assert.equal(messages.at(-1).nonce,'fresh');
});
renderer.disposeOutputItem();
console.log(`phase14 production renderer: ${count}/${count} checks pass; injected DOM only, no physical rendering certification`);
