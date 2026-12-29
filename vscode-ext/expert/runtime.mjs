/** Trusted copied-source subprocesses. No environment/credential/native backend. */
import {spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readdirSync,lstatSync,readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {resolve,isAbsolute,relative,sep,basename} from 'node:path';
export const quote=text=>'"'+Array.from(text,c=>c==='"'||c==='\\'?'\\'+c:
  c.codePointAt(0)<32?'\\x'+c.codePointAt(0).toString(16)+';':c).join('')+'"';
// Exact source-layout and delivery-layout sibling, never ambient test discovery.
export const testSourcesRoot=expertRoot=>resolve(expertRoot,'../../tests/expert');
const verifiedNodes=new Map();
function verifyNode(path) {
  // Reject Electron/other executables by name before invoking anything.
  if(!/^(?:node|nodejs)(?:\.exe)?$/iu.test(basename(path)))
    throw new Error('Select a standalone Node.js executable, not Electron.');
  const stat=lstatSync(path),stamp=`${stat.size}:${stat.mtimeMs}:${stat.ctimeMs}`;
  if(verifiedNodes.get(path)===stamp)return;
  const probe=spawnSync(path,['--input-type=commonjs','--eval',
    'process.stdout.write(JSON.stringify({node:process.versions.node,electron:process.versions.electron||null}))'],
    {env:{PATH:'/usr/bin:/bin',NO_COLOR:'1'},encoding:'utf8',timeout:3000,maxBuffer:1024,windowsHide:true});
  let version;
  try {version=JSON.parse(probe.stdout);} catch {throw new Error('Selected executable is not standalone Node.js 24+.');}
  if(probe.error||probe.status!==0||probe.stderr||version.electron!==null||
    typeof version.node!=='string'||!/^([0-9]+)\.[0-9]+\.[0-9]+$/u.test(version.node)||
    Number(version.node.split('.')[0])<24)
    throw new Error('Select standalone Node.js 24+; Electron is unsupported.');
  verifiedNodes.set(path,stamp);
}
export function config(raw,base,expertRoot) {
  if(!isAbsolute(raw.runtimeRoot??'')||!isAbsolute(raw.nodePath??''))
    throw new Error('Select absolute wdos runtimeRoot and Node.js 24+ nodePath.');
  const runtimeRoot=realpathSync(raw.runtimeRoot),nodePath=realpathSync(raw.nodePath);
  if(!lstatSync(nodePath).isFile()||!lstatSync(resolve(runtimeRoot,'bin/wdos.mjs')).isFile())
    throw new Error('Explicit runtime/executable unavailable.');
  verifyNode(nodePath);
  const project=resolve(base,raw.projectDir||'.'),domainRoot=raw.domain?resolve(project,raw.domain):undefined;
  if(!Number.isInteger(raw.timeoutMs)||raw.timeoutMs<1000||raw.timeoutMs>900000||
    !Number.isInteger(raw.maxOutputBytes)||raw.maxOutputBytes<1024||raw.maxOutputBytes>67108864)
    throw new Error('Invalid bounded runtime limits.');
  return {runtimeRoot,nodePath,expertRoot,domainRoot,project,timeout:raw.timeoutMs,maxOutput:raw.maxOutputBytes};
}
export function copySources(root,dest) {
  let bytes=0,files=0;
  function walk(from,to) {
    const stat=lstatSync(from);
    if(stat.isSymbolicLink()||!stat.isDirectory())throw new Error('Source directory/symlink refused.');
    mkdirSync(to,{recursive:true});
    for(const e of readdirSync(from,{withFileTypes:true})) {
      if(e.name.startsWith('.')||e.name==='editor')continue;
      if(e.isSymbolicLink())throw new Error('Source symlink refused.');
      const a=resolve(from,e.name),b=resolve(to,e.name);
      if(e.isDirectory())walk(a,b);
      else if(/\.(lisp|kb|grfon|json)$/u.test(e.name)) {
        const data=readFileSync(a);bytes+=data.length;files++;
        if(data.length>4194304||bytes>33554432||files>2048)throw new Error('Source copy budget.');
        writeFileSync(b,data,{flag:'wx'});
      }
    }
  }
  walk(root,dest);
}
export function selectedFile(root,file) {
  const path=resolve(root,file),r=relative(root,path);
  if(!r||r.startsWith('..'+sep)||r==='..'||isAbsolute(r))throw new Error('Selected source outside Expert root.');
  let current=root;
  for(const part of r.split(sep)) {
    if(part.startsWith('.'))throw new Error('Hidden selected source refused.');
    current=resolve(current,part);
    if(lstatSync(current).isSymbolicLink())throw new Error('Selected source symlink refused.');
  }
  if(!lstatSync(path).isFile())throw new Error('Selected source is not a file.');
  return path;
}
export async function runProgram(configuration,program,{files=[],signal,selectedTest}={}) {
  if(signal?.aborted)return {code:null,cancelled:true,stdout:'',stderr:''};
  if(files.length>128||files.reduce((n,[,text])=>n+Buffer.byteLength(text),0)>4194304)
    throw new Error('Selected data fixture budget.');
  const stage=mkdtempSync('/tmp/opencode/expert-editor-');
  copySources(configuration.expertRoot,resolve(stage,'nlp/expert'));
  const testsRoot=testSourcesRoot(configuration.expertRoot);
  // Ordinary schema/service actions need runtime source only. Selected tests
  // and explicit walkthrough programs acquire the separate read-only test tree.
  if(selectedTest||program.includes('/home/tests/expert/'))
    copySources(testsRoot,resolve(stage,'tests/expert'));
  for(const [name,root] of Object.entries(configuration.peerRoots||{})) {
    if(!['eliza','vader','lemma','delivery'].includes(name))throw new Error('Unknown explicit coexistence dependency.');
    copySources(root,resolve(stage,'nlp',name));
  }
  if(selectedTest) {
    const {file,source}=selectedTest;
    if(typeof file!=='string'||!/^test\/[A-Za-z0-9_./-]+\.lisp$/u.test(file)||
      typeof source!=='string'||Buffer.byteLength(source)>1048576)
      throw new Error('Selected test snapshot refused.');
    selectedFile(testsRoot,file);
    // Only an owned copied source file is replaced; original input is read-only.
    writeFileSync(resolve(stage,'tests/expert',file),source,{flag:'w'});
  }
  for(const [name,text] of files) {
    if(typeof name!=='string'||name.split('/').some(part=>!part||part.startsWith('.')||
      !/^[A-Za-z0-9_.-]+$/u.test(part))||name.endsWith('.lisp')||Buffer.byteLength(text)>262144)
      throw new Error('Selected data file refused.');
    mkdirSync(resolve(stage,name,'..'),{recursive:true});
    writeFileSync(resolve(stage,name),text,{flag:'wx'});
  }
  writeFileSync(resolve(stage,'init.lisp'),program,{flag:'wx'});
  return new Promise(resolveResult=>{
    let stdout='',stderr='',bytes=0,cancelled=false,problem=null;
    const child=spawn(configuration.nodePath,[resolve(configuration.runtimeRoot,'bin/wdos.mjs'),
      '--timeout',String(configuration.timeout),'--max-output',String(configuration.maxOutput),stage],
      {cwd:stage,env:{PATH:'/usr/bin:/bin',HOME:stage,NO_COLOR:'1'},stdio:['ignore','pipe','pipe']});
    const abort=()=>{cancelled=true;child.kill('SIGTERM');};
    signal?.addEventListener('abort',abort,{once:true});
    const timer=setTimeout(()=>{problem='Editor runtime deadline';child.kill('SIGTERM');},configuration.timeout+1000);
    for(const [name,stream] of [['stdout',child.stdout],['stderr',child.stderr]]) {
      stream.setEncoding('utf8');stream.on('data',data=>{
        bytes+=Buffer.byteLength(data);
        if(bytes>configuration.maxOutput){problem='Editor runtime output limit';child.kill('SIGTERM');return;}
        if(name==='stdout')stdout+=data;else stderr+=data;
      });
    }
    child.once('error',()=>{problem='Explicit Node runtime launch refused';});
    child.once('close',code=>{
      clearTimeout(timer);signal?.removeEventListener('abort',abort);
      resolveResult({code,cancelled,problem,stdout,stderr,stage});
    });
    if(signal?.aborted)abort();
  });
}
