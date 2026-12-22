/** Real compiled CLI with an isolated staged source root for cross-folder imports. */
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {PROJECT,TTS_FILES} from './files.mjs';
const entry=process.argv[2];
if(process.argv.length!==3||!TTS_FILES.some(([name])=>name==='/home/'+entry))
  throw Error('Usage: node tests/tts/cli.mjs nlp/tts/examples/FILE.lisp (or tests/tts/FILE.lisp)');
const folder=mkdtempSync('/tmp/opencode/tts-cli-');
try{
  for(const [name,text] of TTS_FILES){
    const target=resolve(folder,name.slice('/home/'.length));
    mkdirSync(dirname(target),{recursive:true});writeFileSync(target,text);
  }
  const wrapper=resolve(folder,'entry.lisp');
  writeFileSync(wrapper,`(run-file ${JSON.stringify('/home/'+entry)})\n`);
  const wdos=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
  const result=spawnSync(process.execPath,[resolve(wdos,'bin/wdos.mjs'),wrapper],
    {stdio:'inherit',timeout:120000});
  if(result.error)throw result.error;
  process.exitCode=result.status??1;
}finally{
  rmSync(folder,{recursive:true,force:true});
}
