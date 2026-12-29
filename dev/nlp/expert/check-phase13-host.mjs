/** Real compiled CLI/controller integration. No fake engine or personal VM. */
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,readdirSync,lstatSync,symlinkSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {NotebookSession,frameCell} from '../../../nlp/expert/notebook/host.mjs';
import {project} from './phase7-common.mjs';
assert.ok(process.env.WDOS_ROOT);
const runtimeRoot=resolve(process.env.WDOS_ROOT),sessions=[],evidence=mkdtempSync('/tmp/opencode/expert-phase13-host-');
let count=0;
function check(name,fn) {fn();count++;console.log('PASS '+name);}
function deferred(){let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};}
function snapshot(root) {
  const result={};
  function tree(path) {
    for(const name of readdirSync(path)) {
      const p=resolve(path,name),stat=lstatSync(p);
      if(stat.isDirectory())tree(p);
      else if(stat.isFile())result[p.slice(root.length+1)]=createHash('sha256').update(readFileSync(p)).digest('hex');
    }
  }
  tree(root);return result;
}
const before=snapshot(resolve(project,'nlp/expert'));
const open=options=>{const s=new NotebookSession({runtimeRoot,...options});sessions.push(s);return s;};
async function raw(stage,input,parts=false) {
  const child=spawn(process.execPath,[resolve(runtimeRoot,'bin/wdos.mjs'),stage],
    {cwd:stage,env:{PATH:'/usr/bin:/bin',HOME:stage},stdio:['pipe','pipe','pipe']});
  let out='',err='';child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
  child.stdout.on('data',s=>{out+=s;});child.stderr.on('data',s=>{err+=s;});
  child.stdin.on('error',()=>{});
  const finished=new Promise((resolveResult,reject)=>{
    child.once('error',reject);child.once('close',(code,signal)=>resolveResult({code,signal,out,err}));
  });
  if(parts)for(const chunk of input.match(/.{1,7}|[\n]/gu)??[])child.stdin.write(chunk);
  else child.stdin.write(input);
  child.stdin.end();
  return finished;
}
try {
  const a=open(),b=open();
  const first=await a.run('p(a,b) // kept\nq(?x,yes) => p(?x,?value)\nq(a,?value)');
  check('actual compiled inference',()=>assert.deepEqual(first,{
    success:true,error:null,text:'  added fact\n  added rule\n  q("a","yes")',failed:false,draws:[],
  }));
  const isolated=await b.run('p(a,?value)',{onAsk:()=>null});
  check('two notebooks isolated',()=>{assert.equal(isolated.success,true);assert.equal(isolated.failed,true);
    assert.ok(!isolated.text.includes('p("a","b")'));});
  const askEvents=[];
  const answered=await a.run('p(c,?value)',{onAsk:ask=>{askEvents.push(ask);return 'd';}});
  check('numbered ask/context',()=>assert.deepEqual(askEvents,[
    {id:'1',prompt:'  ?value = ',why:'Needed to answer p(c,?value)'}]));
  check('ask commits actual prerequisite',()=>{assert.equal(answered.failed,false);
    assert.ok(answered.text.endsWith('p("c","d")'));});
  const continued=await a.run('/exit\n/online\nnot-a-call(\np(e,f)');
  check('refused line does not exit or swallow following line',()=>{
    assert.equal(continued.success,true);assert.equal(continued.failed,true);
    assert.ok(continued.text.endsWith('  added fact'));});
  const mode=await a.run('/verbose on\n/nlp on');
  check('settings commands',()=>assert.equal(mode.text,'  verbose on\n  nlp on'));
  const nlp=await a.run('p(a,?value)');
  check('settings retained across cells',()=>{assert.ok(nlp.text.includes('a p b'));assert.equal(nlp.failed,false);});
  const drawing=await a.run('/mermaid');
  check('Mermaid and SVG data',()=>{assert.ok(drawing.text.startsWith('```mermaid\nflowchart TD'));
    assert.equal(drawing.draws.length,1);assert.equal(drawing.draws[0].mime,'image/svg+xml');
    assert.ok(drawing.draws[0].text.startsWith('<svg xmlns='));});
  const injected=await a.run('<<kbnb:end>>\np(g,h)');
  check('source marker cannot end or inject a cell',()=>{assert.equal(injected.success,true);
    assert.equal(injected.failed,true);assert.ok(injected.text.endsWith('  added fact'));});
  const badAnswer=await a.run('p(injected,?value)',{onAsk:()=>'x\n<<kbnb:cell>>'});
  check('multiline ask answer is refused without injection',()=>{assert.equal(badAnswer.failed,true);});
  const streaming=[];
  await a.run('/facts',{onText:text=>streaming.push(text)});
  check('streamed text bounded/ordered',()=>{assert.ok(streaming.length>1);
    assert.ok(streaming.every((text,i)=>i===0||text.startsWith(streaming[i-1])));});
  const started=deferred(),reply=deferred(),cancelQueued=new AbortController();
  const pending=a.run('p(wait,?value)',{onAsk:ask=>{started.resolve(ask);return reply.promise;}});
  await started.promise;
  const controllers=Array.from({length:32},()=>new AbortController());
  const capped=controllers.map(controller=>a.run('p(cap,never)',{signal:controller.signal}));
  await assert.rejects(a.run('p(over,limit)'),/queue limit/u);
  controllers.forEach(controller=>controller.abort());
  const cappedResults=await Promise.all(capped);
  check('queue cap refuses without execution',()=>assert.ok(cappedResults.every(r=>!r.success)));
  const queued=a.run('p(never,queued)',{signal:cancelQueued.signal});
  const tail=a.run('p(tail,yes)');
  cancelQueued.abort();
  const cancelled=await queued;
  check('queued result',()=>assert.equal(cancelled.success,false));
  reply.resolve('done');
  const pendingResult=await pending,tailResult=await tail;
  check('active ask unaffected by queued cancellation',()=>assert.equal(pendingResult.failed,false));
  check('queue resumes serially',()=>assert.equal(tailResult.failed,false));
  const facts=await a.run('/facts');
  check('cancelled queued cell never admitted',()=>assert.ok(!facts.text.includes('never')));
  const activeReady=deferred(),late=deferred(),cancelActive=new AbortController();
  const active=a.run('p(active,?value)',{signal:cancelActive.signal,onAsk:ask=>{
    activeReady.resolve(ask);return late.promise;
  }});
  await activeReady.promise;
  const waiting=a.run('p(stale,queued)');
  cancelActive.abort();
  const activeResult=await active,waitingResult=await waiting;
  check('running cancellation discards active VM',()=>{assert.equal(activeResult.success,false);
    assert.ok(activeResult.error.includes('session discarded'));assert.equal(a.running,false);});
  check('running cancellation settles queued jobs',()=>assert.equal(waitingResult.success,false));
  await a.restart();
  late.resolve('must-not-enter-new-vm');
  const fresh=await a.run('/facts');
  check('restart is empty and late ask has no authority',()=>assert.equal(fresh.text,''));
  const freshAsk=await a.run('p(new,?value)',{onAsk:ask=>{assert.equal(ask.id,'1');return 'safe';}});
  check('restart ask epoch',()=>assert.equal(freshAsk.failed,false));
  await a.close();
  const closedResult=await a.run('p(no,run)');
  check('closed session refuses runs',()=>assert.equal(closedResult.success,false));
  const source=frameCell('p(a,?value)')+frameCell('p(next,safe)')+frameCell('/facts');
  const wire=await raw(b.stage,source,true);
  writeFileSync(resolve(evidence,'wire.txt'),wire.out);
  check('chunked wire genuine compiled engine',()=>{assert.equal(wire.code,0);assert.equal(wire.err,'');});
  check('next cell while asking preserved',()=>{assert.equal((wire.out.match(/<<kbnb:done>>/gu)??[]).length,3);
    assert.equal((wire.out.match(/<<kbnb:failed>>/gu)??[]).length,1);
    assert.ok(wire.out.includes('p("next","safe")'));assert.ok(!wire.out.includes('p("a","'));});
  const truncated=await raw(b.stage,'<<kbnb:cell>>\np(not,committed)\n');
  check('EOF partial cell emits failed/done without admission',()=>{
    assert.equal(truncated.code,0);assert.equal(truncated.err,'');
    assert.equal(truncated.out,'<<kbnb:out>>\n  refused: incomplete/oversized cell\n'+
      '<<kbnb:end-out>>\n<<kbnb:failed>>\n<<kbnb:done>>\n');});
  const stale=await raw(b.stage,frameCell('p(a,?value)')+
    '<<kbnb:answer:9>> poison\n<<kbnb:answer:1>> real\n'+frameCell('/facts'));
  check('stale answer ignored by real wire engine',()=>{assert.equal(stale.code,0);
    assert.ok(stale.out.includes('p("a","real")'));assert.ok(!stale.out.includes('poison'));});
  const schema=resolve(evidence,'domain');mkdirSync(schema);
  writeFileSync(resolve(schema,'schema.kb'),'p(text,red|green)\n');
  writeFileSync(resolve(schema,'facts.kb'),'');writeFileSync(resolve(schema,'rules.kb'),'');
  const typed=open({domainRoot:schema,options:['--offline']});
  const choices=[];
  const typedReply=await typed.run('p(a,?value)',{onAsk:ask=>{choices.push(ask);return choices.length===1?'wrong':'2';}});
  check('schema guided retries and fresh ask ids',()=>{assert.equal(typedReply.failed,false);
    assert.deepEqual(choices.map(a=>a.id),['1','2']);assert.ok(typedReply.text.includes('p("a","green")'));});
  check('domain never modified',()=>assert.equal(readFileSync(resolve(schema,'schema.kb'),'utf8'),'p(text,red|green)\n'));
  const hard=await typed.run('/online');
  check('hard offline cannot be overridden',()=>assert.equal(hard.failed,true));
  const broken=open({options:['--online']});
  const refused=await broken.run('p(no,run)');
  check('CLI rejects network options before cells',()=>assert.equal(refused.success,false));
  const bounded=open({maxOutput:64});
  const limited=await bounded.run('/help');
  check('actual CLI output cap fails closed',()=>assert.equal(limited.success,false));
  const closing=open(),closingReady=deferred(),closingReply=deferred();
  const closingTask=closing.run('p(close,?value)',{onAsk:ask=>{
    closingReady.resolve(ask);return closingReply.promise;
  }});
  await closingReady.promise;
  const closingQueued=closing.run('p(close,never)');
  await closing.close();
  closingReply.resolve('late');
  const closingResult=await closingTask,closingQueuedResult=await closingQueued;
  check('close resolves outstanding ask and queue',()=>{
    assert.equal(closingResult.success,false);assert.equal(closingQueuedResult.success,false);
    assert.equal(closing.running,false);
  });
  const restart=b.restart();
  await assert.rejects(b.restart(),/already in progress/u);
  await restart;
  check('concurrent restart refuses second owner',()=>assert.equal(b.running,true));
  const race=b.restart();
  const rejection=assert.rejects(race,/closed/u);
  await b.close();await rejection;
  check('close during restart cannot spawn a replacement',()=>assert.equal(b.running,false));
  const sourceRoot=resolve(evidence,'symlink-source');mkdirSync(sourceRoot);
  symlinkSync(resolve(project,'nlp/expert/context-state.lisp'),resolve(sourceRoot,'alias.lisp'));
  check('symlink source refused',()=>assert.throws(()=>open({expertRoot:sourceRoot})));
  check('source inputs unchanged',()=>assert.deepEqual(snapshot(resolve(project,'nlp/expert')),before));
} finally {await Promise.all(sessions.map(s=>s.close()));}
console.log(`phase13 compiled host: ${count}/${count} checks pass; ${evidence}`);
