/** Continuous compiled M3 trials. No synthetic state, cached step or clock input to cognition. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {runDatums} from './datum-host.mjs';
import {readTrial} from './survival-check.mjs';
import {replayTurns} from './replay-turns.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const archived='1aeac505cf8aef2e21613fa3b777a8270d0e1467e2fd33965b4a57d6b7964fb2';
export async function replayChild(runtime,root,files,name,limit=256){
  const [width,speed,path]=name.split('-'),headless=name==='headless',paint=path==='paint',fast=speed==='fast';
  const w=Number(width),h=w===80?25:12;
  const lines=['(load "/home/tests/pet/test-console-replay.lisp")'];
  let device=null,writeCount=0,prior='',buf='';const touched=new Set(),frames=[],expected=[];
  if(headless){
    for(let t=0;t<=limit;t++)lines.push(`(survival-row replay-sim ${t})`);
    lines.push('(replay-end (pet-simulation-state replay-sim))');
  }else{
    const load=p=>import(pathToFileURL(resolve(runtime,p)).href);
    const [{DisplayManager},{TextDisplay},{SolidColorDisplay},{ATLAS,makeKeyboard,pageOf}]=await Promise.all([
      'src/display/manager.js','src/display/text.js','src/display/solid-color.js','tools/paces-fixtures.mjs'].map(load));
    const manager=new DisplayManager(),keyboard=makeKeyboard();
    manager.registerType(1,o=>new SolidColorDisplay(o));manager.registerType(2,o=>new TextDisplay({...o,atlas:ATLAS,window:keyboard.window}));
    manager.reset({3:2,7:1});manager.layout(pageOf(w*8,h*12));device=manager.display(3);
    const put=device.setConsoleCell.bind(device);
    device.setConsoleCell=(x,y,...args)=>{writeCount++;touched.add(x+y*w);return put(x,y,...args);};
    lines.push(`(replay-begin ${w} ${h} ${paint?'#t':'#f'})`);expected.push(['initial',0,1,1]);
    let group=[],last=0,flush=1;
    for(const [event,dt,tick,running] of replayTurns(fast,limit)){
      group.push(`(replay-turn '${event} ${dt} ${tick} ${running?'#t':'#f'})`);
      if(event!=='quit'){
        flush++;
        if(event!=='advance'||tick!==last)expected.push([event,tick,expected.length+1,flush]);
      }
      if(event!=='advance'||tick!==last){lines.push(`(begin ${group.join(' ')})`);group=[];}
      last=tick;
    }
    lines.push('(replay-end (car (replay-status)))');
  }
  function onFrame(m){
    const [event,tick,draw,flush]=[m[1],...m.slice(2).map(Number)];
    assert.deepEqual([event,tick,draw,flush],expected[frames.length]);
    if(paint){
      const row=y=>Array.from({length:w},(_,x)=>device.cell(x,y)).join('');
      assert.ok(writeCount>0,'no real paint');
      assert.ok(row(1).includes(w===80?`Tick ${tick} `:`T${tick} `),row(1));
      assert.ok(row(h-1).includes('Q Quit'),row(h-1));
      assert.ok(row(0).includes(['initial','recovery'].includes(event)?'RECOVERING':
        ['advance','run'].includes(event)?'RUNNING':'PAUSED'),row(0));
      // Independent presentation oracles, not just equality of model traces.
      if(event==='advance'&&(tick===46||tick===99)){
        const wide=w===80,feed=tick===46,y=wide?10:5;
        assert.match(row(wide?4:2),feed?/Hunger.*660/u:/Hunger.*390/u);
        assert.match(row(wide?6:3),feed?/Energy.*552/u:/Energy.*451/u);
        assert.match(row(wide?8:4),/Health.*1000/u);
        assert.match(row(y),feed?/Goal +feed/u:/Goal +none/u);
        assert.match(row(y+1),feed?/Action +move/u:/Action +sleep/u);
        assert.match(row(y+2),feed?/Due +47/u:/Due +100/u);
        if(wide&&feed){
          assert.equal(device.cell(18,8),'@');assert.equal(device.cell(16,8),'%');
          assert.match(row(21),/feed +score 3080 .*move \(3 2\) -> \(2 2\) +due 47/u);
        }
        if(wide&&!feed)assert.match(row(20),/Rest need cleared.*Finishing/u);
      }
      if(event==='initial'||event==='recovery')assert.equal(touched.size,w*h);
      if((tick%16===15&&event==='advance')||event==='recovery'){
        const grid=JSON.stringify(Array.from({length:h-1},(_,i)=>[row(i+1),Array.from({length:w},(_,x)=>device.getCellColor(x,i+1))]));
        if(event==='recovery')assert.ok(grid===prior,'recovery altered body cells or attributes');else prior=grid;
      }
    }else assert.equal(writeCount,0,'count path wrote cells');
    frames.push([event,tick,draw,flush,writeCount,touched.size]);touched.clear();writeCount=0;
  }
  await runDatums(runtime,root,files,lines,chunk=>{
    process.stdout.write(chunk);buf+=chunk;
    for(let n;(n=buf.indexOf('\n'))>=0;){const line=buf.slice(0,n);buf=buf.slice(n+1);
      const m=line.match(/FRAME \((\w+) (\d+) (\d+) (\d+)\)/u);if(m)onFrame(m);}
  },device);
  assert.equal(frames.length,expected.length);assert.equal(writeCount,0);
  console.log('REPLAY_METRICS',JSON.stringify({frames,peakRSSKiB:process.resourceUsage().maxRSS}));
}
export function replayMatrix(runtime,evidence,runs,record){
  const names=['headless'];
  for(const w of [80,40])for(const speed of ['normal','fast'])for(const path of ['count','paint'])names.push(`${w}-${speed}-${path}`);
  let baseline,final;
  console.log('Replay evidence:',evidence);
  for(const name of names){
    const started=Date.now();const child=spawnSync(process.execPath,[process.argv[1],'--vm','compiled','--suite','console-replay'],{
      cwd:process.cwd(),encoding:'utf8',timeout:180000,maxBuffer:1048576,env:{...process.env,WDOS_ROOT:runtime,PET_TEST_CHILD:'1',PET_REPLAY:name}});
    const text=child.stdout??'',row={suite:name,vm:'compiled',status:child.status,signal:child.signal,wallMs:Date.now()-started,
      observed:(text.match(/PET_TICK /gu)??[]).length,verified:false};
    writeFileSync(resolve(evidence,name+'.stdout'),text);writeFileSync(resolve(evidence,name+'.stderr'),child.stderr??'');
    runs.push(row);record();console.log(name,row.wallMs+'ms',row.observed,'projections');
    assert.ifError(child.error);assert.equal(child.status,0,child.stderr.slice(0,700));assert.equal(child.stderr,'');
    const {trace,result}=readTrial(text);assert.equal(hash(trace),archived);
    const states=[...text.matchAll(/FINAL (\(.*\))$/gmu)];assert.equal(states.length,1);
    const state=states[0][1];if(name==='headless'){baseline=trace;final=state;}
    assert.ok(trace===baseline&&state===final,'ordered trace or complete final state mismatch');
    const {frames,peakRSSKiB}=JSON.parse(text.match(/REPLAY_METRICS (.*)$/mu)[1]);
    Object.assign(row,result,{traceSHA256:hash(trace),stateSHA256:hash(state),peakRSSKiB});
    if(name!=='headless'){
      const count=e=>frames.filter(f=>f[0]===e).length;
      assert.equal(count('initial'),1);assert.equal(count('recovery'),16);assert.equal(count('empty'),17);
      assert.equal(count('run'),17);assert.equal(count('advance'),256);assert.equal(count('pause'),1);
      Object.assign(row,{renders:frames.length,barriers:frames.at(-1)[3],runs:count('run'),recoveries:count('recovery'),
        writes:frames.reduce((a,f)=>a+f[4],0),presents:frames.filter(f=>f[4]>0).length});
      assert.equal(row.presents,name.endsWith('paint')?row.renders:0);
    }
    row.verified=true;record();
  }
  console.log('Verified eight continuous UI trials and matched headless state');
}
