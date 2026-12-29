/** Explicit filtered test runner; one JSON record per case, nonzero on any refusal. */
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
import {config} from './runtime.mjs';
import {discover,runCase} from './tests.mjs';
const args=process.argv.slice(2),options={};
for(let i=0;i<args.length;i+=2) {
  if(!['--runtime','--node','--expert','--file','--name'].includes(args[i])||!args[i+1]||Object.hasOwn(options,args[i]))
    throw new Error('Usage: test-cli.mjs --runtime ABS --node ABS [--expert ABS] [--file substring] [--name substring]');
  options[args[i]]=args[i+1];
}
const extensionRoot=dirname(fileURLToPath(import.meta.url)),bundledExpert=resolve(extensionRoot,'resources/expert');
const expertRoot=resolve(options['--expert']||(existsSync(bundledExpert)?bundledExpert:
  resolve(extensionRoot,'../../nlp/expert')));
const configuration=config({runtimeRoot:options['--runtime'],nodePath:options['--node'],
  timeoutMs:300000,maxOutputBytes:4194304},expertRoot,expertRoot);
const bundledFixtures=resolve(extensionRoot,'resources/fixtures'),
  fixtures=existsSync(bundledFixtures)?bundledFixtures:resolve(expertRoot,'../../dev/nlp/expert');
if(existsSync(fixtures))configuration.fixturesRoot=fixtures;
const selected=discover(expertRoot,{file:options['--file'],name:options['--name']});
const abort=new AbortController();const cancel=()=>abort.abort();process.once('SIGINT',cancel);process.once('SIGTERM',cancel);
let failed=0;
try {
  for(const item of selected) {
    const r=await runCase(configuration,item,abort.signal);
    console.log(JSON.stringify({id:r.id,pass:r.pass,cancelled:r.cancelled,checks:r.checks,
      code:r.code,problem:r.problem||null,stdout:r.stdout}));
    if(!r.pass)failed++;
    if(abort.signal.aborted)break;
  }
} finally {process.removeListener('SIGINT',cancel);process.removeListener('SIGTERM',cancel);}
if(failed||abort.signal.aborted)process.exitCode=1;
