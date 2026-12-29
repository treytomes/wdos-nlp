/** Static declaration discovery; each selected case runs in a fresh compiled VM. */
import {readdirSync,readFileSync,lstatSync} from 'node:fs';
import {resolve,relative} from 'node:path';
import {runProgram,selectedFile,quote,testSourcesRoot} from './runtime.mjs';
import {setup} from './fixtures.mjs';
export function declarations(text) {
  if(Buffer.byteLength(text)>1048576)throw new Error('Test source limit.');
  const result=[];let i=0,depth=0,line=0,start=0,string=false,escape=false,comment=false,block=0,current=null;
  while(i<text.length) {
    const c=text[i],next=text[i+1];
    if(c==='\n'){line++;comment=false;}
    if(block) {
      if(c==='#'&&next==='|'){block++;i+=2;continue;}
      if(c==='|'&&next==='#'){block--;i+=2;continue;}
      i++;continue;
    }
    if(comment){i++;continue;}
    if(string) {if(escape)escape=false;else if(c==='\\')escape=true;else if(c==='"')string=false;i++;continue;}
    if(c===';'){comment=true;i++;continue;}
    if(c==='#'&&next==='|'){block=1;i+=2;continue;}
    if(c==='"'){string=true;i++;continue;}
    if(c==='#'&&next==='\\') {i+=2;if(i<text.length)i++;while(i<text.length&&!/[\s()]/u.test(text[i]))i++;continue;}
    if(c==='(') {
      if(depth===0) {
        start=line;
        const match=/^\(\s*define-test\s+([A-Za-z0-9!?*+_<>=/-]+)(?=[\s)])/u.exec(text.slice(i));
          if(match){current={name:match[1],line:start,start:i,end:null};result.push(current);}
      }
      depth++;
    } else if(c===')'){
      depth--;if(depth<0)throw new Error('Unbalanced test source.');
      if(depth===0&&current){current.end=i+1;current=null;}
    }
    i++;
  }
  if(depth||string||block)throw new Error('Incomplete test source.');
  if(new Set(result.map(t=>t.name)).size!==result.length)throw new Error('Duplicate test names.');
  return result;
}
export function discover(root,{file='',name=''}={}) {
  root=testSourcesRoot(root);
  const cases=[];let visited=0;
  function walk(dir) {
    if(++visited>512)throw new Error('Test discovery directory limit.');
    for(const e of readdirSync(dir,{withFileTypes:true})) {
      if(e.name.startsWith('.'))continue;
      if(e.isSymbolicLink())throw new Error('Test source symlink refused.');
      const path=resolve(dir,e.name);
      if(e.isDirectory())walk(path);
      else if(e.name.endsWith('.lisp')) {
        if(lstatSync(path).size>1048576)throw new Error('Test source limit.');
        const source=relative(root,path).replaceAll('\\','/');
        if(file&&!source.includes(file))continue;
        for(const item of declarations(readFileSync(path,'utf8')))
          if(!name||item.name.includes(name))cases.push({...item,file:source,id:source+'#'+item.name});
        if(cases.length>4096)throw new Error('Test discovery case limit.');
      }
    }
  }
  walk(resolve(root,'test'));
  if(!cases.length)throw new Error('No matching Expert tests.');
  return cases;
}
export async function runCase(configuration,item,signal) {
  const path=selectedFile(testSourcesRoot(configuration.expertRoot),item.file);
  const source=readFileSync(path,'utf8'),names=declarations(source);
  if(!names.some(n=>n.name===item.name))throw new Error('Selected test no longer exists.');
  const fixtures=setup(item.file,configuration.fixturesRoot);
  // Rewrite only complete nonselected top-level declarations in the disposable
  // copy. Keep the real test macro, helpers, relative imports and main guard.
  let selected=source;
  for(const declaration of [...names].reverse())if(declaration.name!==item.name) {
    const lines=(source.slice(declaration.start,declaration.end).match(/\n/gu)||[]).length;
    selected=selected.slice(0,declaration.start)+'(if #f #f)'+'\n'.repeat(lines)+selected.slice(declaration.end);
  }
  const program=fixtures.program+`(require 'test)\n`+
    `(require ${quote('/home/tests/expert/'+item.file)})\n(run-tests)\n`;
  const result=await runProgram(configuration,program,{signal,files:fixtures.files,
    selectedTest:{file:item.file,source:selected}});
  if(result.cancelled)return {...result,id:item.id,pass:false,cancelled:true};
  const summaries=[...result.stdout.matchAll(/^== RESULT: (\d+)\/(\d+) checks passed ==$/gmu)];
  const pass=result.code===0&&!result.problem&&!result.stderr&&summaries.length===1&&
    Number(summaries[0][2])>0&&summaries[0][1]===summaries[0][2]&&
    !/^\s*FAIL\b|unexpected error|^error:/gmu.test(result.stdout);
  return {...result,id:item.id,pass,
    checks:summaries.length===1?{passed:Number(summaries[0][1]),total:Number(summaries[0][2])}:null};
}
