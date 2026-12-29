/** Temporary capability-scoped loopback fault fixture. No files, credentials or external HTTP. */
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {pathToFileURL} from 'node:url';

export async function createNetworkFixture({ttlMs=20*60*1000}={}) {
  const token=randomBytes(16).toString('hex'),runs=new Map(),timers=new Set();
  let base,crossBase;
  const marker='wdos-phase12-network-fixture';
  const trace=()=>({marker,version:1,redirects:0,same_targets:0,cross_targets:0,
    pending_seen:0,active:0,completed:0,cancelled:0,phase:'',headers_sent:false});
  const send=(res,status,data)=>{
    if(res.destroyed||res.writableEnded)return;
    const text=JSON.stringify(data);
    res.writeHead(status,{'content-type':'application/json','content-length':Buffer.byteLength(text),'connection':'close'});
    res.end(text);
  };
  function handler(cross) {
    return (req,res)=>{
      const expected=new URL(cross?crossBase:base).host;
      if(req.method!=='GET'||req.headers.host!==expected){send(res,400,{error:'fixture request refused'});return;}
      const parts=(req.url??'').split('/');
      if(parts[1]!==token||parts.some(p=>p.includes('?')||p.includes('%'))){send(res,404,{error:'fixture route refused'});return;}
      if(!cross&&parts.length===3&&parts[2]==='new'){
        if(runs.size>=64){send(res,429,{error:'fixture run limit'});return;}
        const id=randomBytes(8).toString('hex');runs.set(id,{stats:trace(),jobs:new Set(),requests:0});
        send(res,200,{marker,version:1,run:id});return;
      }
      const run=runs.get(parts[2]),route=parts.slice(3).join('/');
      if(!run||++run.requests>512){send(res,404,{error:'fixture run refused'});return;}
      const stats=run.stats;
      if(cross){
        if(route!=='target'){send(res,404,{error:'fixture target refused'});return;}
        stats.cross_targets++;send(res,200,{marker,version:1,value:7});return;
      }
      if(route==='stats'){send(res,200,{...stats});return;}
      if(route==='release'){
        const jobs=[...run.jobs];for(const job of jobs)job.finish();
        send(res,200,{marker,version:1,released:jobs.length});return;
      }
      if(route==='good'){send(res,200,{marker,version:1,value:7});return;}
      if(route==='target'){stats.same_targets++;send(res,200,{marker,version:1,value:7});return;}
      const redirect=/^redirect-(same|cross)\/(301|302|303|307|308)$/u.exec(route);
      if(redirect){
        stats.redirects++;
        const origin=redirect[1]==='same'?base:crossBase;
        res.writeHead(Number(redirect[2]),{location:`${origin}/${parts[2]}/target`,'content-length':0,'connection':'close'});
        res.end();return;
      }
      if(route==='http-error'){send(res,503,{error:'canned HTTP refusal'});return;}
      if(route==='invalid-json'){res.writeHead(200,{'connection':'close'});res.end('{');return;}
      if(route==='large-body'){res.writeHead(200,{'connection':'close'});res.end(' '.repeat(65537));return;}
      const hold=/^(slow|pending)-(head|body)$/u.exec(route);
      if(!hold){send(res,404,{error:'fixture route refused'});return;}
      if(run.jobs.size){send(res,409,{error:'one pending request per run'});return;}
      stats.pending_seen++;stats.active++;stats.phase=hold[2];stats.headers_sent=hold[2]==='body';
      let ended=false,timer;
      const job={finish(){
        if(ended)return;ended=true;
        clearTimeout(timer);timers.delete(timer);run.jobs.delete(job);
        stats.active--;stats.completed++;
        if(hold[2]==='body')res.end('7}');
        else send(res,200,{value:7});
      }};
      run.jobs.add(job);
      if(hold[2]==='body'){
        res.writeHead(200,{'content-type':'application/json','connection':'close'});
        res.flushHeaders();res.write('{"value":');
      }
      res.once('close',()=>{
        if(ended)return;ended=true;
        clearTimeout(timer);timers.delete(timer);run.jobs.delete(job);
        stats.active--;stats.cancelled++;
      });
      timer=setTimeout(()=>hold[1]==='slow'?job.finish():res.destroy(),hold[1]==='slow'?2500:60000);
      timers.add(timer);
    };
  }
  const primary=createServer(handler(false)),secondary=createServer(handler(true));
  const listen=server=>new Promise((yes,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',yes);});
  await Promise.all([listen(primary),listen(secondary)]);
  base=`http://127.0.0.1:${primary.address().port}/${token}`;
  crossBase=`http://127.0.0.1:${secondary.address().port}/${token}`;
  let closed=false;
  async function close(){
    if(closed)return;closed=true;clearTimeout(expiry);
    for(const timer of timers)clearTimeout(timer);timers.clear();
    primary.closeAllConnections();secondary.closeAllConnections();
    await Promise.all([primary,secondary].map(server=>new Promise(resolve=>server.close(resolve))));
  }
  const expiry=setTimeout(()=>{void close();},ttlMs);
  return {base,crossBase,close,stats:id=>({...runs.get(id)?.stats}),
    active:()=>[...runs.values()].filter(r=>r.stats.active).map(r=>({...r.stats}))};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const fixture=await createNetworkFixture();
  console.log('Phase12 loopback fixture ready; expires after20 minutes. No credentials or external HTTP.');
  console.log(`FIXTURE_BASE=${fixture.base}`);
  console.log(`(expert-provider-network-acceptance! #t "${fixture.base}" (current-output-port))`);
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{void fixture.close();});
}
