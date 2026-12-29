/** Explicit compiled validation; source stays data, never load/eval. */
import {runProgram} from './runtime.mjs';
export async function serviceSchema(configuration,signal) {
  const result=await runProgram(configuration,
    '(require "/home/nlp/expert/services/schema.lisp")\n(display (expert-service-describe))\n(newline)\n',{signal});
  if(result.cancelled||result.code!==0||result.problem||result.stderr||!result.stdout.startsWith('| level |'))
    throw new Error('Isolated service schema description refused.');
  return result.stdout;
}
export async function validateService(configuration,text,signal) {
  if(typeof text!=='string'||!text.isWellFormed()||text.includes('\0')||Buffer.byteLength(text)>262144)
    return {ok:false,message:'Service scalar text/size refused.'};
  const result=await runProgram(configuration,
    '(require "/home/nlp/expert/services/init.lisp")\n'+
    '(guard (e (#t (display "WDOS_SERVICE_REFUSED\\n") (exit 1)))\n'+
    ' (expert-service-resolve (expert-service-read (%svc-file-text "/home/selected.grfon")))\n'+
    ' (display "WDOS_SERVICE_VALID\\n"))\n',
    {signal,files:[['selected.grfon',text]]});
  return {ok:result.code===0&&!result.problem&&!result.stderr&&result.stdout==='WDOS_SERVICE_VALID\n',
    cancelled:result.cancelled,message:'Selected service declaration refused by the compiled resolver.'};
}
