/** Headless notebook controller. Explicit runtime, fresh read-only home per VM.
 * No VS Code, network backend, personal home/init, dotenv or ambient credentials.
 */
import {spawn} from 'node:child_process';
import {mkdtempSync,mkdirSync,readdirSync,lstatSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {NotebookController} from './controller.mjs';
export {escapeLine,unescapeLine,frameCell} from './controller.mjs';
function copySources(source,dest) {
  const stat=lstatSync(source);
  if(!stat.isDirectory()||stat.isSymbolicLink())throw new Error('Notebook source directory');
  mkdirSync(dest,{recursive:true});
  for(const entry of readdirSync(source,{withFileTypes:true})) {
    if(entry.name.startsWith('.'))continue;
    if(entry.isSymbolicLink())throw new Error('Notebook sources refuse symlinks');
    const from=resolve(source,entry.name),to=resolve(dest,entry.name);
    if(entry.isDirectory())copySources(from,to);
    else if(entry.isFile()&&/\.(lisp|grfon|json|kb)$/u.test(entry.name)) {
      const bytes=readFileSync(from);
      if(bytes.length>1048576)throw new Error('Notebook source file limit');
      writeFileSync(to,bytes,{flag:'wx'});
    }
  }
}
export class NotebookSession extends NotebookController {
  constructor({runtimeRoot,expertRoot=resolve(dirname(fileURLToPath(import.meta.url)),'..'),
    domainRoot,options=[],timeout=300000,maxOutput=4194304,nodePath=process.execPath}={}) {
    super();
    if(typeof runtimeRoot!=='string'||!runtimeRoot||typeof nodePath!=='string'||!nodePath||!Array.isArray(options)||
      options.some(v=>typeof v!=='string')||!Number.isInteger(timeout)||timeout<1||
      timeout>2147483647||!Number.isInteger(maxOutput)||maxOutput<1||maxOutput>67108864)
      throw new Error('Notebook host configuration');
    this.config={runtimeRoot:resolve(runtimeRoot),expertRoot:resolve(expertRoot),
      domainRoot:domainRoot&&resolve(domainRoot),options:[...options],timeout,maxOutput,nodePath};
    this.start();
  }
  start() {
    const config=this.config;
    const stage=mkdtempSync('/tmp/opencode/expert-notebook-');
    copySources(config.expertRoot,resolve(stage,'nlp/expert'));
    const options=[...config.options];
    if(config.domainRoot) {
      if(lstatSync(config.domainRoot).isSymbolicLink())throw new Error('Notebook domain symlink');
      mkdirSync(resolve(stage,'domain'));
      for(const name of ['schema.kb','facts.kb','rules.kb']) {
        const path=resolve(config.domainRoot,name),stat=lstatSync(path);
        if(!stat.isFile()||stat.isSymbolicLink()||stat.size>65536)
          throw new Error('Notebook domain file');
        writeFileSync(resolve(stage,'domain',name),readFileSync(path),{flag:'wx'});
      }
      options.push('--domain','/home/domain');
    }
    // This generated entry only imports the owned protocol; no user init executes.
    writeFileSync(resolve(stage,'init.lisp'),
      '(require "/home/nlp/expert/notebook/protocol.lisp")\n'+
      '(when (eq? (expert-notebook-main (cdr (command-line)) (current-input-port) '+
      '(current-output-port) (current-error-port)) \'refused) (exit 2))\n',{flag:'wx'});
    const child=spawn(config.nodePath,[resolve(config.runtimeRoot,'bin/wdos.mjs'),
      '--timeout',String(config.timeout),'--max-output',String(config.maxOutput),stage,...options],
      {cwd:stage,env:{PATH:'/usr/bin:/bin',HOME:stage,NO_COLOR:'1'},stdio:['pipe','pipe','pipe']});
    this.stage=stage;this.child=child;this.problem=null;
    this.transport={write:line=>child.stdin.write(line),stop:()=>child.kill('SIGTERM')};
    const epoch=++this.epoch;
    let rest='',stderr='',bytes=0;
    this.exit=new Promise(resolveExit=>{
      child.once('close',(code,signal)=>{
        if(epoch===this.epoch) {
          this.problem=stderr?'Notebook engine failed (stderr recorded).':
            `Notebook engine ended (${signal??code}).`;
          this.fail(this.problem);
        }
        resolveExit({code,signal,stderr});
      });
    });
    child.stdout.setEncoding('utf8');
    child.stdout.on('data',chunk=>{
      if(epoch!==this.epoch)return;
      bytes+=Buffer.byteLength(chunk);rest+=chunk;
      if(bytes>config.maxOutput) {this.break('Notebook output limit');return;}
      let at;
      while((at=rest.indexOf('\n'))!==-1) {
        const line=rest.slice(0,at).replace(/\r$/u,'');rest=rest.slice(at+1);
        try {this.line(line);}
        catch {this.break('Notebook protocol/output refused');return;}
      }
      if(Buffer.byteLength(rest)>32768)this.break('Notebook protocol line limit');
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data',chunk=>{
      stderr+=chunk;
      if(stderr.length>65536)this.break('Notebook stderr limit');
    });
    child.stdin.on('error',()=>{if(epoch===this.epoch)this.break('Notebook input failed');});
    child.once('error',()=>{if(epoch===this.epoch)this.break('Notebook engine launch failed');});
  }
}
