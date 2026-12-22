/** Native adapter for a separately isolated Tauri page. No DOM, home mount,
 * environment lookup, native filesystem bridge, audio, session-image UI or REPL.
 * The embedding host supplies copied sources, Wasm and optional credential TEXT.
 */
import {NotebookController} from './controller.mjs';
import {scalarText} from './file.mjs';
const encoder=new TextEncoder(),size=text=>encoder.encode(text).length;
const quote=text=>'"'+Array.from(text,c=>c==='"'||c==='\\'?'\\'+c:
  c.codePointAt(0)<32?'\\x'+c.codePointAt(0).toString(16)+';':c).join('')+'"';

class ProtocolPort {
  constructor(STATUS,OPEN,input,onOutput) {
    Object.assign(this,{STATUS,OPEN,input,onOutput});
    this.handles=new Set();this.next=1;this.data=new Uint8Array();this.pending=null;this.disposed=false;
  }
  open(path,flags=this.OPEN.read) {
    if(this.disposed)return this.STATUS.invalid;
    if(path!==''&&path!=='/')return this.STATUS.notFound;
    if(this.input?flags!==this.OPEN.read:(flags&(this.OPEN.read|this.OPEN.write))!==this.OPEN.write)
      return this.STATUS.invalid;
    const fd=this.next++;this.handles.add(fd);return fd;
  }
  close(fd) {
    if(!this.handles.delete(fd))return this.STATUS.badHandle;
    if(this.pending?.fd===fd){this.pending.resolve(this.STATUS.invalid);this.pending=null;}
    return 0;
  }
  feed(text) {
    const bytes=encoder.encode(text);
    if(this.disposed||this.data.length+bytes.length>131072)throw new Error('Notebook input queue limit');
    const next=new Uint8Array(this.data.length+bytes.length);
    next.set(this.data);next.set(bytes,this.data.length);this.data=next;this.settle();
  }
  read(fd,buffer) {
    if(!this.handles.has(fd))return this.STATUS.badHandle;
    if(!this.input||this.pending)return this.STATUS.invalid;
    if(!buffer.length)return 0;
    return new Promise(resolve=>{this.pending={fd,buffer,resolve};this.settle();});
  }
  settle() {
    if(!this.pending||!this.data.length)return;
    const {buffer,resolve}=this.pending,n=Math.min(buffer.length,this.data.length);
    buffer.set(this.data.subarray(0,n));this.data=this.data.slice(n);this.pending=null;resolve(n);
  }
  write(fd,bytes) {
    if(!this.handles.has(fd))return this.STATUS.badHandle;
    if(this.input||this.disposed)return this.STATUS.invalid;
    try {this.onOutput(bytes.slice());return bytes.length;} catch {return this.STATUS.invalid;}
  }
  stat() {return {kind:'file',size:0};}
  seek() {return this.STATUS.invalid;}
  scan() {return this.STATUS.notDirectory;}
  mkdir() {return this.STATUS.readOnly;}
  remove() {return this.STATUS.readOnly;}
  control() {return this.STATUS.invalid;}
  dispose() {
    this.disposed=true;this.data=new Uint8Array();this.handles.clear();
    if(this.pending){this.pending.resolve(this.STATUS.invalid);this.pending=null;}
    this.onOutput=()=>{};
  }
}
export class NativeNotebookSession extends NotebookController {
  constructor({dependencies,nativeSelected,isolated,runtime,compiler,sources,spawn,
    stream,day=false,options=[],credentialText,offline=false,timeout=300000,maxOutput=4194304}={}) {
    super();
    // These are trusted embedding/test capabilities, not options from a cell.
    if(nativeSelected!==true||isolated!==true||!dependencies||typeof spawn!=='function'||
      !(runtime instanceof Uint8Array)||!(compiler instanceof Uint8Array)||!Array.isArray(sources)||
      runtime.length===0||compiler.length===0||runtime.length>8388608||compiler.length>8388608||
      sources.length>1024||!Array.isArray(options)||options.length>32||
      options.some(s=>typeof s!=='string'||size(s)>1024)||typeof offline!=='boolean'||
      !Number.isInteger(timeout)||timeout<1||timeout>2147483647||
      !Number.isInteger(maxOutput)||maxOutput<1||maxOutput>67108864)
      throw new Error('Native notebook trusted isolated host required');
    options.forEach(scalarText);
    const hard=offline||options.includes('--offline');
    if(!hard&&(typeof stream!=='function'||stream.redirectError!==true))
      throw new Error('Native notebook requires no-redirect transport');
    if(day!==false&&(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/u.test(day)))
      throw new Error('Native notebook explicit calendar day');
    if(credentialText!==undefined) {
      scalarText(credentialText);
      if(hard||size(credentialText)>65536)throw new Error('Native notebook credential selection');
    }
    let total=0;const paths=new Set();
    const copied=sources.map(([path,text])=>{
      if(typeof path!=='string'||size(path)>1024||
        !/^\/(?:lib|usr|home\/nlp\/expert|home\/notebook\/domain)\//u.test(path)||
        path.split('/').slice(1).some(part=>!part||part.startsWith('.'))||
        /[\u0000-\u001f\\]/u.test(path)||paths.has(path))throw new Error('Native notebook source path');
      scalarText(path);paths.add(path);
      scalarText(text);total+=size(text);
      if(size(text)>4194304||total>33554432)throw new Error('Native notebook source budget');
      return [path,text];
    });
    this.config={dependencies,runtime:runtime.slice(),compiler:compiler.slice(),sources:copied,
      spawn,stream,day,options:[...options],credentialText,hard,timeout,maxOutput};
    this.start();
  }
  start() {
    const c=this.config,d=c.dependencies,ports=new Set();
    const epoch=++this.epoch;let stopped=false,bytes=0,rest='';
    let timer,deadline,finish;
    const done=new Promise(resolve=>{finish=resolve;});
    const input=new ProtocolPort(d.STATUS,d.OPEN,true);
    const decoder=new TextDecoder('utf-8',{fatal:true});
    const output=new ProtocolPort(d.STATUS,d.OPEN,false,chunk=>{
      if(epoch!==this.epoch)return;
      bytes+=chunk.length;
      if(bytes>c.maxOutput){this.break('Native notebook output limit');return;}
      try {rest+=decoder.decode(chunk,{stream:true});}
      catch {this.break('Native notebook UTF8 refused');return;}
      let at;
      while((at=rest.indexOf('\n'))!==-1) {
        const line=rest.slice(0,at).replace(/\r$/u,'');rest=rest.slice(at+1);
        try {this.line(line);} catch {this.break('Native notebook protocol refused');return;}
        if(epoch!==this.epoch)return;
      }
      if(size(rest)>32768)this.break('Native notebook line limit');
    });
    const errors=new ProtocolPort(d.STATUS,d.OPEN,false,()=>{
      if(epoch===this.epoch)this.break('Native notebook engine failed');
    });
    class ReadonlyHome extends d.MemoryProvider {
      open(path,flags) {
        if(this.locked&&(flags&(d.OPEN.write|d.OPEN.create|d.OPEN.truncate)))return d.STATUS.readOnly;
        return super.open(path,flags);
      }
      write(...args) {return this.locked?d.STATUS.readOnly:super.write(...args);}
      mkdir(...args) {return this.locked?d.STATUS.readOnly:super.mkdir(...args);}
      remove(...args) {return this.locked?d.STATUS.readOnly:super.remove(...args);}
    }
    const home=new ReadonlyHome();
    const vfs=d.createRoot({home,seed:false,net:c.hard?null:{stream:c.stream}});
    const args=[...c.options];
    if(c.hard&&!args.includes('--offline'))args.push('--offline');
    const source=[...c.sources];
    if(c.credentialText!==undefined) {
      source.push(['/home/notebook/selected-credentials',c.credentialText]);
      args.push('--credentials','/home/notebook/selected-credentials');
    }
    source.push(['/home/notebook/init.lisp',
      '(require "/home/nlp/expert/notebook/native.lisp")\n'+
      '(when (eq? (expert-notebook-native-main (list '+args.map(quote).join(' ')+') #t '+
      (c.day===false?'#f':quote(c.day))+' (current-input-port) (current-output-port) '+
      '(current-error-port)) \'refused) (exit 2))\n']);
    const seeded=d.seedRoot(vfs,[...d.SEED_FILES,...source]);
    if(seeded.failed)throw new Error('Native notebook source seeding refused');
    home.locked=true;
    for(const [name,provider] of [['stdin',input],['stdout',output],['stderr',errors]])
      vfs.mount('/dev/'+name,provider);
    const kernel=d.createReplWorkerKernel({runtime:c.runtime,compiler:c.compiler,config:d.config,
      init:null,interactive:false,script:encoder.encode('("/home/notebook/init.lisp")'),
      spawn:()=>{
        const raw=c.spawn();
        const port={post:m=>raw.post(m),listen:cb=>raw.listen(cb),terminate:()=>{
          ports.delete(port);return raw.terminate();
        }};
        ports.add(port);return port;
      },onFault:()=>{if(epoch===this.epoch)this.break('Native notebook worker failed');}});
    const terminal={print(){throw new Error('Notebook has no console UI');},clear(){}};
    const machine=new d.Machine({terminal,kernel,vfs});
    const stop=()=>{
      if(stopped)return;stopped=true;clearInterval(timer);clearTimeout(deadline);
      try {
        // Public virtual exit marks Host halted BEFORE late opens can publish.
        if(!machine.host.halted)machine.host.syscall(d.SYSCALL.exit,0);
        else machine.host.closeFiles();
      } catch {this.cleanupRefused=true;} finally {
        input.dispose();output.dispose();errors.dispose();
        const pending=[...ports].map(p=>Promise.resolve().then(()=>p.terminate()));
        Promise.allSettled(pending).then(results=>{
          if(results.some(r=>r.status==='rejected'))this.cleanupRefused=true;
          finish({cleanupRefused:!!this.cleanupRefused});
        });
      }
    };
    this.transport={write:text=>input.feed(text),stop};this.exit=done;this.machine=machine;this.problem=null;
    try {
      machine.boot();
      if(stopped)return;
      timer=setInterval(()=>{
        if(stopped)return;
        try {
          if(machine.status==='running')machine.tick();
          else if(epoch===this.epoch)this.break('Native notebook engine ended');
        } catch {if(epoch===this.epoch)this.break('Native notebook machine failed');}
      },4);
      deadline=setTimeout(()=>{if(epoch===this.epoch)this.break('Native notebook deadline');},c.timeout);
    } catch {this.break('Native notebook boot refused');}
  }
}
export async function createNativeNotebook({runtimeBase,isolated,...options}) {
  const base=new URL(runtimeBase);
  if(!base.pathname.endsWith('/')||
    (globalThis.location&&base.origin!==globalThis.location.origin))
    throw new Error('Native notebook runtime must be a same-origin directory');
  const load=path=>import(new URL(path,base).href);
  const native=await load('src/os/native.js');
  if(isolated!==true||!native.isTauri())throw new Error('A separately isolated Tauri host is required');
  const [root,seed,memory,status,os,worker,programs,config]=await Promise.all([
    'src/fs/root.js','src/fs/seed.js','src/fs/providers/memory.js','src/fs/status.js',
    'src/os/index.js','src/wasm/repl-worker-kernel.js','src/cog/programs.js','src/config.js',
  ].map(load));
  const spawn=()=>{
    const worker=new Worker(new URL('src/wasm/repl-worker.js',base),{type:'module'});
    return {post:m=>worker.postMessage(m),listen:cb=>{
      worker.onmessage=e=>cb(e.data);
      worker.onerror=e=>{e.preventDefault();cb({type:'fault',message:'Native notebook worker failed'});};
    },terminate:()=>worker.terminate()};
  };
  return new NativeNotebookSession({...options,isolated:true,nativeSelected:true,spawn,
    stream:native.httpStream,dependencies:{...root,...seed,...memory,...status,...os,...worker,...programs,
      config:config.readAppConfig({name:'Expert notebook',version:'0.1.0'})}});
}
