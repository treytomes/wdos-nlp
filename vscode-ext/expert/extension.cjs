const vscode=require('vscode');
const {resolve,dirname}=require('node:path');
const {existsSync}=require('node:fs');
const {pathToFileURL}=require('node:url');
const {randomUUID}=require('node:crypto');
const TYPE='wdos-expert-notebook',ASK='application/vnd.wdos.expert.ask+json',SVG='application/vnd.wdos.expert.svg+json';

async function activate(context) {
  const expertRoot=existsSync(resolve(__dirname,'resources/expert'))?resolve(__dirname,'resources/expert'):resolve(__dirname,'../../nlp/expert');
  const load=p=>import(pathToFileURL(resolve(__dirname,p)).href);
  const notebook=p=>import(pathToFileURL(resolve(expertRoot,'notebook',p)).href);
  const [{NotebookSession},file,runtime,tests,authoring]=await Promise.all([
    notebook('host.mjs'),notebook('file.mjs'),load('runtime.mjs'),load('tests.mjs'),load('authoring.mjs')]);
  const sessions=new Map(),jobs=new Set(),waiting=new Map(),locks=new Map();
  let disposed=false,order=0;
  const trust=()=>{if(disposed||!vscode.workspace.isTrusted)throw new Error('Trust this workspace before running Expert source.');};
  const configuration=uri=>{
    trust();
    const base=vscode.workspace.getWorkspaceFolder(uri)?.uri.fsPath||dirname(uri.fsPath);
    const c=vscode.workspace.getConfiguration('wdosExpert',uri);
    const result=runtime.config(Object.fromEntries(['runtimeRoot','nodePath','projectDir','domain','timeoutMs','maxOutputBytes']
      .map(k=>[k,c.get(k)])),base,expertRoot);
    result.peerRoots=Object.fromEntries(['eliza','vader','lemma','delivery'].map(name=>
      [name,resolve(__dirname,'resources/peers',name)]).filter(([,path])=>existsSync(path)));
    const bundled=resolve(__dirname,'resources/fixtures'),local=resolve(expertRoot,'../../dev/nlp/expert');
    result.fixturesRoot=existsSync(bundled)?bundled:existsSync(local)?local:undefined;
    return result;
  };
  const settle=key=>{
    for(const [nonce,ask] of waiting)if(ask.key===key){waiting.delete(nonce);ask.resolve(null);}
  };
  const close=async key=>{
    const s=sessions.get(key);sessions.delete(key);settle(key);
    if(s)await s.close();
  };
  const locked=(key,work)=>{
    const previous=locks.get(key)||Promise.resolve();
    const next=previous.then(work,work),tail=next.then(()=>{},()=>{});
    locks.set(key,tail);tail.finally(()=>{if(locks.get(key)===tail)locks.delete(key);});
    return next;
  };
  const output=text=>new vscode.NotebookCellOutput([vscode.NotebookCellOutputItem.stdout(text)]);
  const jsonOutput=(data,mime)=>new vscode.NotebookCellOutput([
    new vscode.NotebookCellOutputItem(Buffer.from(JSON.stringify(data)),mime)]);
  context.subscriptions.push(vscode.workspace.registerNotebookSerializer(TYPE,{
    deserializeNotebook(bytes) {
      return new vscode.NotebookData(file.readNotebook(bytes).cells.map(cell=>
        new vscode.NotebookCellData(cell.kind==='markdown'?vscode.NotebookCellKind.Markup:vscode.NotebookCellKind.Code,cell.source,cell.language)));
    },
    serializeNotebook(data) {
      return file.writeNotebook(data.cells.map(cell=>({kind:cell.kind===vscode.NotebookCellKind.Markup?'markdown':'code',
        language:cell.languageId,source:cell.value})));
    }
  },{transientOutputs:true}));
  const controller=vscode.notebooks.createNotebookController('wdos-expert-offline',TYPE,'wdos Expert (offline)');
  controller.supportedLanguages=[file.LANGUAGE];controller.supportsExecutionOrder=true;
  const messaging=vscode.notebooks.createRendererMessaging('wdos-expert-safe-output');
  context.subscriptions.push(controller,messaging,messaging.onDidReceiveMessage(event=>{
    const m=event.message;
    if(!vscode.workspace.isTrusted||!event.editor||m?.type!=='answer'||typeof m.nonce!=='string')return;
    const ask=waiting.get(m.nonce);
    if(!ask||ask.key!==event.editor.notebook.uri.toString()||m.id!==ask.id)return;
    if(m.value!==null&&(typeof m.value!=='string'||m.value.includes('\0')||/[\r\n]/u.test(m.value)||
      !m.value.isWellFormed()||Array.from(m.value).length>4096))return;
    waiting.delete(m.nonce);ask.resolve(m.value);
  }));
  async function sessionFor(doc) {
    const key=doc.uri.toString(),c=configuration(doc.uri);
    return locked(key,async()=>{
      trust();if(doc.isClosed)throw new Error('Notebook closed.');
      let session=sessions.get(key);const fingerprint=JSON.stringify(c);
      if(session&&session.fingerprint!==fingerprint){await close(key);session=null;}
      if(!session) {
        session=new NotebookSession(c);session.fingerprint=fingerprint;sessions.set(key,session);
      }
      if(!session.running)throw new Error('Session stopped; explicitly restart to discard unsaved state.');
      return session;
    });
  }
  async function execute(cell,doc) {
    const e=controller.createNotebookCellExecution(cell),abort=new AbortController();
    const cancel=e.token.onCancellationRequested(()=>abort.abort());jobs.add(abort);
    let print='',box=null,ended=false,updates=Promise.resolve(),revision=0,painted=0,scheduled=false;
    const redraw=()=>{
      if(ended)return;revision++;
      if(scheduled)return;scheduled=true;
      updates=updates.then(async()=>{
        while(!ended&&painted!==revision) {
          painted=revision;const out=print?[output(print)]:[];
          if(box)out.push(jsonOutput(box,ASK));await e.replaceOutput(out);
        }
      }).catch(()=>{painted=revision;}).finally(()=>{
        scheduled=false;if(!ended&&painted!==revision)redraw();
      });
    };
    e.executionOrder=++order;e.start(Date.now());
    try {
      if(e.token.isCancellationRequested)abort.abort();
      if(abort.signal.aborted){e.end(false,Date.now());ended=true;return;}
      const session=await sessionFor(doc);
      const result=await session.run(cell.document.getText(),{
        signal:abort.signal,onText:text=>{print=text;redraw();},
        onAsk:ask=>new Promise(resolveAsk=>{
          const key=doc.uri.toString(),nonce=randomUUID();
          if(abort.signal.aborted||disposed||!vscode.workspace.isTrusted){resolveAsk(null);return;}
          box={...ask,nonce};
          waiting.set(nonce,{key,owner:e,id:ask.id,resolve:value=>{box=null;redraw();resolveAsk(value);}});
          redraw();
        })
      });
      for(const [nonce,ask] of waiting)if(ask.owner===e){waiting.delete(nonce);ask.resolve(null);}
      ended=true;await updates;
      const out=result.text?[output(result.text)]:[];
      for(const draw of result.draws)if(draw.mime==='image/svg+xml')out.push(jsonOutput({text:draw.text},SVG));
      if(!result.success)out.push(new vscode.NotebookCellOutput([vscode.NotebookCellOutputItem.error(new Error(result.error))]));
      await e.replaceOutput(out);e.end(result.success&&!result.failed,Date.now());
    } catch {
      ended=true;await updates;
      await e.replaceOutput([new vscode.NotebookCellOutput([vscode.NotebookCellOutputItem.error(
        new Error('Expert run refused. Check workspace trust and explicit runtime/domain configuration; restart a stopped session.'))])]);
      e.end(false,Date.now());
    } finally {
      ended=true;for(const [nonce,ask] of waiting)if(ask.owner===e){waiting.delete(nonce);ask.resolve(null);}
      cancel.dispose();jobs.delete(abort);
    }
  }
  controller.executeHandler=async(cells,doc)=>{
    // Submit immediately so the protocol controller's bounded queue and cancellation apply.
    await Promise.all(cells.filter(c=>c.kind===vscode.NotebookCellKind.Code).map(c=>execute(c,doc)));
  };
  const active=()=>vscode.window.activeNotebookEditor?.notebook;
  function command(name,fn) {
    context.subscriptions.push(vscode.commands.registerCommand(name,async(...args)=>{
      try {return await fn(...args);} catch {vscode.window.showErrorMessage('Expert action refused; select a trusted workspace and explicit runtime configuration.');}
    }));
  }
  command('wdosExpert.newNotebook',async()=>{
    const doc=await vscode.workspace.openNotebookDocument(TYPE,new vscode.NotebookData([
      new vscode.NotebookCellData(vscode.NotebookCellKind.Markup,'Offline Expert notebook. Run facts, rules, or questions; Answer/Skip supplies guided facts. Restart discards unsaved state.','markdown'),
      new vscode.NotebookCellData(vscode.NotebookCellKind.Code,'p(a,b)\np(a,?value)',file.LANGUAGE)]));
    await vscode.window.showNotebookDocument(doc);
  });
  command('wdosExpert.stopNotebook',async()=>{
    const doc=active();if(!doc)return;trust();
    // Retain a stopped marker so the next run never silently recreates discarded state.
    await locked(doc.uri.toString(),async()=>{
      await close(doc.uri.toString());
      sessions.set(doc.uri.toString(),{running:false,fingerprint:JSON.stringify(configuration(doc.uri)),close:async()=>{}});
    });
  });
  command('wdosExpert.restartNotebook',async()=>{
    const doc=active();if(!doc)return;trust();
    const answer=await vscode.window.showWarningMessage('Restart discards unsaved Expert session state. Notebook source is retained.',{modal:true},'Restart');
    if(answer!=='Restart')return;
    await locked(doc.uri.toString(),async()=>{await close(doc.uri.toString());});
    await sessionFor(doc);
  });
  const diagnostics=vscode.languages.createDiagnosticCollection('wdos-expert-services');
  context.subscriptions.push(diagnostics);
  const withJob=async fn=>{const abort=new AbortController();jobs.add(abort);try{return await fn(abort.signal);}finally{jobs.delete(abort);}};
  command('wdosExpert.describeService',async()=>{
    const uri=vscode.window.activeTextEditor?.document.uri||active()?.uri;if(!uri)return;
    const text=await withJob(signal=>authoring.serviceSchema(configuration(uri),signal));
    const doc=await vscode.workspace.openTextDocument({language:'markdown',content:text});
    await vscode.window.showTextDocument(doc,{preview:true});
  });
  command('wdosExpert.validateService',async()=>{
    const doc=vscode.window.activeTextEditor?.document;if(!doc||doc.languageId!=='wdos-expert-grfon')return;
    const version=doc.version;
    const result=await withJob(signal=>authoring.validateService(configuration(doc.uri),doc.getText(),signal));
    if(doc.isClosed||doc.version!==version||result.cancelled)return;
    diagnostics.set(doc.uri,result.ok?[]:[new vscode.Diagnostic(new vscode.Range(0,0,0,1),result.message,vscode.DiagnosticSeverity.Error)]);
    if(result.ok)vscode.window.showInformationMessage('Selected service declaration validated offline.');
  });
  const testController=vscode.tests.createTestController('wdos-expert-tests','wdos Expert Lisp');
  context.subscriptions.push(testController);
  const testItems=new Map();
  const refresh=async()=>{
    testController.items.replace([]);testItems.clear();
    const uri=vscode.workspace.workspaceFolders?.[0]?.uri;
    if(!uri)return;
    const c=configuration(uri),items=tests.discover(expertRoot);
    for(const item of items) {
      const t=testController.createTestItem(item.id,item.name,vscode.Uri.file(resolve(runtime.testSourcesRoot(expertRoot),item.file)));
      t.range=new vscode.Range(item.line,0,item.line,1);testItems.set(item.id,item);testController.items.add(t);
    }
    return c;
  };
  command('wdosExpert.refreshTests',refresh);
  testController.resolveHandler=()=>refresh().catch(()=>{
    const item=testController.createTestItem('discovery-error','Expert discovery/configuration refused');
    item.error='No matching tests, untrusted workspace, or invalid explicit runtime configuration.';
    testController.items.add(item);
  });
  context.subscriptions.push(testController.createRunProfile('Run in fresh offline compiled VM',vscode.TestRunProfileKind.Run,
    async(request,token)=>{
      const run=testController.createTestRun(request),abort=new AbortController();
      const cancel=token.onCancellationRequested(()=>abort.abort());jobs.add(abort);
      try {
        const uri=vscode.workspace.workspaceFolders?.[0]?.uri;if(!uri)throw new Error('Workspace required');
        const c=configuration(uri);
        const selected=request.include||[...testItems.keys()].map(id=>testController.items.get(id));
        const exclude=new Set((request.exclude||[]).map(t=>t.id));
        const items=selected.filter(t=>t&&!exclude.has(t.id));
        if(!items.length)throw new Error('No matching tests.');
        for(const t of items)run.enqueued(t);
        for(const t of items) {
          if(abort.signal.aborted){run.skipped(t);continue;}
          trust();run.started(t);
          const result=await tests.runCase(c,testItems.get(t.id),abort.signal);
          // Preserve bounded test stdout, never display raw stderr/host paths.
          run.appendOutput(result.stdout.replace(/\n/gu,'\r\n'),undefined,t);
          if(result.cancelled)run.skipped(t);
          else if(result.pass)run.passed(t);
          else run.failed(t,new vscode.TestMessage('Nonzero/missing/mismatched test summary or runtime refusal.'));
        }
      } catch {
        const selected=request.include||[];
        if(selected.length)for(const t of selected)run.errored(t,new vscode.TestMessage('Test selection/runtime refused.'));
        else {
          const failure=testController.createTestItem('selection-error','Expert test selection refused');
          testController.items.add(failure);run.errored(failure,new vscode.TestMessage('No matching tests or explicit runtime/trust refused.'));
        }
      }
      finally {cancel.dispose();jobs.delete(abort);run.end();}
    },true));
  context.subscriptions.push(vscode.workspace.onDidCloseNotebookDocument(doc=>{void close(doc.uri.toString());}),
    vscode.workspace.onDidChangeConfiguration(event=>{
      if(event.affectsConfiguration('wdosExpert')) {
        for(const abort of jobs)abort.abort();
        for(const key of sessions.keys())void close(key);
      }
    }),
    vscode.workspace.onDidSaveTextDocument(doc=>{
      for(const [key,s] of sessions)if(s.config?.domainRoot&&
        ['schema.kb','facts.kb','rules.kb'].some(n=>doc.uri.fsPath===resolve(s.config.domainRoot,n)))void close(key);
    }),
    {dispose(){disposed=true;for(const job of jobs)job.abort();for(const key of sessions.keys())void close(key);}});
}
module.exports={activate};
