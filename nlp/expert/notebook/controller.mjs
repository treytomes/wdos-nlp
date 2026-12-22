/** Browser/Node-neutral framing, serial queue, asks and epoch-owned lifecycle. */
import {scalarText,LIMITS} from './file.mjs';
const size=text=>new TextEncoder().encode(text).length;
export const escapeLine=line=>line.startsWith('<<kbnb:')||line.startsWith('\\')?'\\'+line:line;
export const unescapeLine=line=>line.startsWith('\\<<kbnb:')||line.startsWith('\\\\')?line.slice(1):line;
export function frameCell(source) {
  scalarText(source);source=source.replace(/\r\n?/gu,'\n');
  const lines=source.split('\n');
  if(size(source)>LIMITS.source||lines.length>128||lines.some(line=>[...line].length>4096))
    throw new Error('Notebook cell source limit');
  return '<<kbnb:cell>>\n'+lines.map(escapeLine).join('\n')+'\n<<kbnb:end>>\n';
}
const ended=(error,text='',failed=false,draws=[])=>({success:false,error,text,failed,draws});
export class NotebookController {
  constructor() {this.queue=[];this.active=null;this.closed=false;this.epoch=0;this.transport=null;}
  get running() {return !this.closed&&!this.restarting&&!this.problem&&!!this.transport;}
  run(source,{onAsk,onText,signal}={}) {
    let frame;
    try {frame=frameCell(source);} catch(error) {return Promise.reject(error);}
    if(!this.running)return Promise.resolve(ended('Notebook requires restart'));
    if(this.queue.length>=32)return Promise.reject(new Error('Notebook queue limit'));
    return new Promise(resolveRun=>{
      const task={frame,onAsk,onText,signal,resolve:resolveRun,
        text:[],draws:[],state:'idle',failed:false,size:0,ask:null,drawing:null};
      const abort=()=>{
        if(task===this.active)this.break('Running cell cancelled; unsaved session discarded');
        else {
          const i=this.queue.indexOf(task);
          if(i!==-1){this.queue.splice(i,1);this.finish(task,ended('Queued cell cancelled'));}
        }
      };
      task.detach=()=>signal?.removeEventListener('abort',abort);
      if(signal?.aborted){resolveRun(ended('Queued cell cancelled'));return;}
      signal?.addEventListener('abort',abort,{once:true});
      this.queue.push(task);this.pump();
    });
  }
  pump() {
    if(this.active||!this.running||!this.queue.length)return;
    this.active=this.queue.shift();
    try {this.transport.write(this.active.frame);} catch {this.break('Notebook input failed');}
  }
  finish(task,result) {task.detach();task.resolve(result);}
  fail(reason) {
    const active=this.active;this.active=null;
    if(active)this.finish(active,ended(reason,active.text.join('\n'),active.failed,active.draws));
    for(const task of this.queue.splice(0))this.finish(task,ended(reason));
  }
  break(reason) {
    this.problem=reason;this.fail(reason);this.epoch++;
    this.transport?.stop();
  }
  line(line) {
    const task=this.active;
    if(!task)throw new Error('Unsolicited output');
    const bytes=size(line);task.size+=bytes+1;
    if(task.size>1048576||bytes>32768)throw new Error('Cell output limit');
    if(line==='<<kbnb:out>>'&&task.state==='idle'){task.state='out';return;}
    if(line==='<<kbnb:end-out>>'&&task.state==='out'){task.state='after';return;}
    if(line==='<<kbnb:failed>>'&&task.state==='after'&&!task.failed){task.failed=true;return;}
    if(line==='<<kbnb:draw:image/svg+xml>>'&&task.state==='after'){
      if(task.draws.length)throw new Error('Duplicate drawing');
      task.state='draw';task.drawing=[];return;
    }
    if(line==='<<kbnb:end-draw>>'&&task.state==='draw'){
      task.draws.push({mime:'image/svg+xml',text:task.drawing.join('\n')});task.state='after';return;
    }
    if(line==='<<kbnb:done>>'&&task.state==='after'){
      this.active=null;
      this.finish(task,{success:true,error:null,text:task.text.join('\n'),failed:task.failed,draws:task.draws});
      this.pump();return;
    }
    const ask=/^<<kbnb:ask:([1-9][0-9]{0,3})>>$/u.exec(line);
    if(ask&&task.state==='out'&&!task.ask) {
      if(Number(ask[1])<=(this.lastAsk??0))throw new Error('Stale ask');
      this.lastAsk=Number(ask[1]);task.ask={id:ask[1],lines:[]};task.state='ask';return;
    }
    if(line==='<<kbnb:end-ask>>'&&task.state==='ask') {
      task.state='out';const ask=task.ask,epoch=this.epoch;
      Promise.resolve().then(()=>task.onAsk?.({
        id:ask.id,prompt:ask.lines[0]??'',why:ask.lines.slice(1).join('\n'),
      })).catch(()=>null).then(value=>{
        if(epoch!==this.epoch||task!==this.active||task.ask!==ask)return;
        let reply=`<<kbnb:decline:${ask.id}>>\n`;
        if(value!==null&&value!==undefined) {
          try {
            scalarText(value);
            if(/[\r\n]/u.test(value)||[...value].length>4096)throw new Error('Ask answer limit');
            reply=`<<kbnb:answer:${ask.id}>> ${escapeLine(value)}\n`;
          } catch { /* Invalid answer declines instead of injecting a frame. */ }
        }
        task.ask=null;
        try {this.transport.write(reply);} catch {this.break('Notebook input failed');}
      });
      return;
    }
    if(line.startsWith('<<kbnb:'))throw new Error('Unexpected control mark');
    const data=unescapeLine(line);
    if(task.state==='out') {
      task.text.push(data);
      try {task.onText?.(task.text.join('\n'));} catch { /* Observer has no authority. */ }
    } else if(task.state==='ask')task.ask.lines.push(data);
    else if(task.state==='draw')task.drawing.push(data);
    else throw new Error('Text outside block');
  }
  async restart() {
    if(this.closed)throw new Error('Notebook closed');
    if(this.restarting)throw new Error('Notebook restart already in progress');
    this.restarting=true;
    try {
      this.break('Notebook restarted; unsaved session discarded');await this.exit;
      if(this.closed)throw new Error('Notebook closed');
      this.lastAsk=0;this.start();
    } finally {this.restarting=false;}
  }
  async close() {
    if(this.closed)return;
    this.closed=true;this.break('Notebook closed; unsaved session discarded');await this.exit;
  }
}
