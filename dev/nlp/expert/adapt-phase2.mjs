/** Maintainer-only pinned source adaptation; never needed by runtime or runner.
 * Preserves comments/strings/quoted knowledge, case labels and defrule data.
 * Binding ownership comes from the frozen Phase 1 inventory.
 */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const inventory=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/source-inventory.json'),'utf8'));
const source=process.env.EXPERT_SOURCE ?? resolve(project,'../lisp-expert');
// --forward only writes Phase 3 artifacts; never regenerates prior phase work.
const forward=process.argv.includes('--forward');
const phase4=process.argv.includes('--phase4');
const selected=phase4?['explanation','persistence']:forward?['forward-chaining']:['knowledge-base','inference-core','names','data','backward-chaining'];
const suites=phase4?['explanation','persistence']:forward?['forward-chaining']:['knowledge-base','inference-core','names','data','temporal','backward-chaining'];
const publicMap=new Map(inventory.modules.flatMap(m=>m.definitions.filter(d=>d.exported).map(d=>[d.name,d.target])));
if(phase4) {
  publicMap.set('save-kb','expert-legacy-save-kb');
  publicMap.set('load-kb','expert-legacy-load-kb');
}
const qualified=new Map(inventory.modules.flatMap(m=>m.definitions.map(d=>[m.library[0]+':'+d.name,d.target])));
const selectors=new Map([['first','car'],['second','cadr'],['third','caddr'],['fourth','cadddr']]);
function parse(text) {
  const tokens=[...text.matchAll(/;[^\n]*|\s+|"(?:\\[\s\S]|[^"\\])*"|#\\(?:[^\s()]+|[()])|[()']|[^\s()';"]+/gu)]
    .filter(m=>!/^(?:;|\s)/u.test(m[0])).map(m=>({value:m[0],start:m.index,end:m.index+m[0].length}));
  let i=0;
  function one() {
    const t=tokens[i++];
    if(t.value==="'" ) {const child=one();return {...t,end:child.end,quote:child};}
    if(t.value!=='(') return t;
    const children=[];
    while(tokens[i]?.value!==')') {if(!tokens[i]) throw Error('unclosed form');children.push(one());}
    return {...t,end:tokens[i++].end,children};
  }
  const forms=[];while(i<tokens.length)forms.push(one());return forms;
}
function adapt(text,module,isTest=false) {
  const local=new Map(module?.definitions.map(d=>[d.name,d.target]) ?? []);
  if(phase4 && module?.path==='expert/persistence.lisp') {
    local.set('save-kb','expert-legacy-save-kb');
    local.set('load-kb','expert-legacy-load-kb');
  }
  const map=new Map([...selectors,...publicMap,...local,...qualified]);
  const edits=[];
  function walk(n,data=false) {
    if(n.quote) return; // Datum names, event tags and logic variables are not bindings.
    if(!n.children) {
      if(!data && map.has(n.value))edits.push([n.start,n.end,map.get(n.value)]);
      return;
    }
    const c=n.children,head=c[0]?.value;
    if(head==='library' || (head==='require' && c[1]?.quote?.value==='cl')) {
      edits.push([n.start,n.end,'']);return;
    }
    if(head==='quote')return;
    if(head==='define' || head==='define-syntax') {
      const name=c[1]?.children?.[0]?.value ?? c[1]?.value;
      const doc=c[2];
      if(map.has(name) && doc?.value?.startsWith('"('+name)) {
        edits.push([doc.start,doc.end,'\"('+map.get(name)+doc.value.slice(2+name.length)]);
      }
    }
    if(head==='case') {
      c.slice(0,2).forEach(x=>walk(x));
      for(const clause of c.slice(2))clause.children?.slice(1).forEach(x=>walk(x));
      return;
    }
    if(head==='defrule') {
      walk(c[0]);
      // head and body are syntax-rules data, options alone are expressions.
      let options=false;
      for(const x of c.slice(1)) {
        if(x.value?.startsWith(':'))options=true;
        if(options)walk(x);
      }
      return;
    }
    if(head==='define-test') {walk(c[0]);c.slice(2).forEach(x=>walk(x));return;}
    c.forEach(x=>walk(x,data));
  }
  const forms=parse(text);
  let deferred='';
  for(const n of forms) {
    if(isTest && !phase4 && n.children?.[0]?.value==='require' && n.children[1]?.value==='"../explanation.lisp"') {
      edits.push([n.start,n.end,';; Explanation report dependency deferred to Phase 4.']);continue;
    }
    if(isTest && n.children?.[0]?.value==='define-test' && n.children[1]?.value==='run-and-display-query-multi-var') {
      deferred=text.slice(n.start,n.end);
      edits.push([n.start,n.end,';; Three original report checks retained in deferred-explanation.lisp.']);continue;
    }
    if(isTest && n.children?.[0]?.value==='run-tests') {
      edits.push([n.start,n.end,'(when (main-module?) (run-tests/report))']);continue;
    }
    walk(n);
  }
  // Test helper bindings are owned by the suite (test labels remain unchanged).
  if(isTest) {
    const helpers=forms.filter(n=>n.children?.[0]?.value==='define').map(n=>n.children[1]?.children?.[0]?.value ?? n.children[1]?.value);
    for(const helper of helpers)map.set(helper,'%expert-test-'+helper);
    // Helpers have no quoted occurrences in the six suites.
    for(const n of forms) {
      function helperWalk(x) {
        if(x.quote)return;
        if(x.children) {
          if(x.children[0]?.value==='define-test')x.children.slice(2).forEach(helperWalk);
          else x.children.forEach(helperWalk);
        } else if(helpers.includes(x.value))edits.push([x.start,x.end,map.get(x.value)]);
      }
      helperWalk(n);
    }
  }
  for(const [start,end,value] of edits.sort((a,b)=>b[0]-a[0]))text=text.slice(0,start)+value+text.slice(end);
  return {text,deferred};
}
function blob(path) {return execFileSync('git',['show',inventory.sourceRevision+':'+path],{cwd:source,encoding:'utf8'});}
const out=resolve(project,'nlp/expert');
mkdirSync(resolve(out,'test'),{recursive:true});
for(const name of selected) {
  const path='expert/'+name+'.lisp',module=inventory.modules.find(m=>m.path===path);
  writeFileSync(resolve(out,name+'.lisp'),';;; Adapted with owner authorization from '+inventory.sourceRevision+'.\n'+adapt(blob(path),module).text);
}
for(const name of suites) {
  let text=blob('expert/test/test-'+name+'.lisp');
  if(phase4) text=text.replace('[[(smalltalk FileLocator) temp] fullName]','"/tmp"');
  const result=adapt(text,null,true);
  writeFileSync(resolve(out,'test/test-'+name+'.lisp'),';;; Pinned source expectations; only imports/binding names/entry adapted.\n'+result.text);
  if(result.deferred) {
    // Adapt the exact source test independently, retaining its three assertions.
    const report=adapt(result.deferred,{definitions:[{name:'reset-all',target:'%expert-test-reset-all'}]},false).text;
    writeFileSync(resolve(out,'test/deferred-explanation.lisp'),';;; NOT RUN in Phase 2: requires the real Phase 4 explanation report API.\n;;; Original backward suite test, three checks, no replacement stub.\n'+report+'\n');
  }
}
