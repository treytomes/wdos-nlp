/** Opt-in Pet UI feedback. Never substitutes for the unfiltered runner. */
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const suites=['console-inspect','console-layout','console-clock','console-memory'];
const vms=['reference','compiled'];
export function quick(args,run){
  const options=new Map();
  for(let i=0;i<args.length;i+=2){
    const flag=args[i],value=args[i+1];
    const allowed=flag==='--suite'?suites:flag==='--vm'?vms:[];
    if(options.has(flag)||!allowed.includes(value))
      throw new TypeError(`usage: run-quick.mjs [--vm ${vms.join('|')}] [--suite ${suites.join('|')}]`);
    options.set(flag,value);
  }
  const vm=options.get('--vm'),suite=options.get('--suite');
  let total=0;
  for(const name of suite?[suite]:suites){
    const result=run(['--suite',name,...(vm?['--vm',vm]:[])]);
    if(result.error)throw result.error;
    if(result.status!==0||result.stderr!=='')throw Error(`${name}: runner failed`);
    const pending=new Set(vm?[vm]:vms);
    for(const line of result.stdout.split(/\r?\n/u)){
      if(!line.includes('checks pass'))continue;
      const match=line.match(/^(reference|compiled)\/([a-z-]+): ([1-9]\d*)\/([1-9]\d*) checks pass$/u);
      if(!match||match[2]!==name||match[3]!==match[4]||!pending.delete(match[1]))
        throw Error(`${name}: unexpected summary: ${line}`);
      total+=Number(match[3]);
      if(!Number.isSafeInteger(total))throw Error('invalid check count');
    }
    if(pending.size)throw Error(`${name}: missing ${[...pending].join(', ')} result`);
  }
  return total;
}

if(import.meta.main){
  console.warn('Pet UI feedback only: no interactive host, simulation, coverage, survival or replay qualification.');
  const runner=fileURLToPath(new URL('./run-tests.mjs',import.meta.url));
  try{
    const total=quick(process.argv.slice(2),args=>{
      const result=spawnSync(process.execPath,[runner,...args],{encoding:'utf8'});
      if(result.stdout)process.stdout.write(result.stdout);
      if(result.stderr)process.stderr.write(result.stderr);
      return result;
    });
    console.log(`Focused Pet UI: ${total} checks passed`);
  }catch(error){console.error(error.message);process.exitCode=1;}
}
