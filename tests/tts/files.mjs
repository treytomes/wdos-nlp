/** Actual source/test layout for isolated VMs; no personal home or downloads. */
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export const PROJECT=fileURLToPath(new URL('../../',import.meta.url));
function lispFiles(relative){
  return readdirSync(resolve(PROJECT,relative),{withFileTypes:true}).flatMap(entry=>{
    const name=relative+'/'+entry.name;
    if(entry.isDirectory())return lispFiles(name);
    return entry.name.endsWith('.lisp')
      ?[['/home/'+name,readFileSync(resolve(PROJECT,name),'utf8')]]:[];
  });
}
export const TTS_FILES=[...lispFiles('nlp/tts'),...lispFiles('tests/tts')];
