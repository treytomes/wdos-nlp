/** Explicit offline .kbnb batch runner. JSON-lines results, no persisted outputs. */
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readNotebook} from './file.mjs';
import {NotebookSession} from './host.mjs';
export async function notebookMain(arguments_,output=process.stdout,errors=process.stderr) {
  let session;
  try {
    let runtimeRoot,domainRoot,file;
    for(let i=0;i<arguments_.length;i++) {
      const flag=arguments_[i];
      if(['--runtime','--domain'].includes(flag)) {
        const value=arguments_[++i];
        if(!value)throw new Error('Missing option value');
        if(flag==='--runtime') {
          if(runtimeRoot)throw new Error('Duplicate runtime');
          runtimeRoot=value;
        } else {
          if(domainRoot)throw new Error('Duplicate domain');
          domainRoot=value;
        }
      } else if(flag==='--offline')continue;
      else if(flag.startsWith('-')||file)throw new Error('Unknown option/extra file');
      else file=flag;
    }
    if(!runtimeRoot||!file)throw new Error('Usage: node cli.mjs --runtime ROOT [--domain ROOT] [--offline] FILE.kbnb');
    const notebook=readNotebook(readFileSync(file));
    session=new NotebookSession({runtimeRoot,domainRoot});
    let failed=false;
    for(const [index,cell] of notebook.cells.entries()) {
      if(cell.kind==='markdown')continue;
      const result=await session.run(cell.source);
      output.write(JSON.stringify({index,...result})+'\n');
      failed ||= !result.success||result.failed;
      if(!result.success)break;
    }
    return failed?1:0;
  } catch {
    errors.write('Notebook refused: check explicit runtime, file, domain and supported limits.\n');
    return 2;
  } finally {await session?.close();}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
  process.exitCode=await notebookMain(process.argv.slice(2));
