/** One actual compiled VM, bounded worker and per-tick datum boundaries. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Worker} from 'node:worker_threads';

export async function runDatums(runtime,vfs,files,lines,onPrint=()=>{},display=null) {
  const load=path=>import(pathToFileURL(resolve(runtime,path)).href);
  const [{Machine},{createReplWorkerKernel},{APP_CONFIG}]=await Promise.all([
    'src/os/index.js','src/wasm/repl-worker-kernel.js','tools/app-config.mjs',
  ].map(load));
  for(const [path,text] of Object.entries(files)) {
    const fd=vfs.open(path,2|4|8);
    assert.ok(fd>=0,'fixture file open refused: '+path);
    vfs.write(fd,new TextEncoder().encode(text));
    vfs.close(fd);
  }
  const queue=lines.slice(),workers=[];
  let printed='',bytes=0,a=NaN,drained=false,fault=null;
  const terminal={canInput:true,column:0,row:0,
    print(text) {
      // UTF-8 chunks normally end at code point boundaries. Correct the
      // running total if a surrogate pair crosses the chunk boundary.
      if(text.length){
        const b=text.charCodeAt(0);
        bytes+=Buffer.byteLength(text)-(a>=0xd800&&a<=0xdbff&&b>=0xdc00&&b<=0xdfff?2:0);
        assert.ok(bytes<=1048576,'output limit');printed+=text;a=text.charCodeAt(text.length-1);
      }
      onPrint(text);
    },
    clear() {},
    input() {
      const line=queue.shift();
      if(line!==undefined)return Promise.resolve(line);
      drained=true;
      return new Promise(()=>{});
    },
  };
  const device=display?Object.assign(display,{input:terminal.input,print:terminal.print}):terminal;
  const kernel=createReplWorkerKernel({
    runtime:new Uint8Array(readFileSync(resolve(runtime,'assets/wasm/wdos-runtime.wasm'))),
    compiler:new Uint8Array(readFileSync(resolve(runtime,'assets/wasm/wdos-compiler.wasm'))),
    config:APP_CONFIG,init:null,interactive:false,
    onFault(message) { fault=message; },
    spawn() {
      const worker=new Worker(pathToFileURL(resolve(runtime,'tools/repl-worker-node.mjs')),
        {resourceLimits:{maxOldGenerationSizeMb:256}});
      workers.push(worker);
      return {
        post:message=>worker.postMessage(message),
        listen(handler) {
          worker.on('message',handler);
          worker.on('error',error=>{ fault=error.message; });
          worker.on('exit',code=>{ if(code && !drained)fault='worker stopped: '+code; });
        },
        terminate:()=>void worker.terminate(),
      };
    },
  });
  const machine=new Machine({terminal:device,kernel,vfs});
  machine.boot();
  let timer;
  try {
    // An ordinary event-loop scheduler, not sleeping/polling tool work.
    await new Promise((done,reject)=>{
      const start=Date.now();
      timer=setInterval(()=>{
        try {
          if(fault)throw new Error(fault);
          if(Date.now()-start>=180000)throw new Error('datum host exceeded 180000 ms deadline');
          if(drained) { clearInterval(timer); done(); return; }
          if(machine.status!=='running')throw new Error('datum host halted before completion');
          machine.tick();
        } catch(error) { clearInterval(timer); reject(error); }
      },1);
    });
    assert.equal(queue.length,0,'not all datums consumed');
    return printed;
  } catch(error) {
    throw new Error((error instanceof Error?error.message:String(error))+'\n'+printed);
  } finally {
    clearInterval(timer);
    machine.host.closeFiles();
    await Promise.all(workers.map(worker=>worker.terminate()));
  }
}
