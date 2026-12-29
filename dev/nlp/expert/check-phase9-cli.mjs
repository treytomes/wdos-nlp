/** Complete disposable package, exact real compiled CLI stdout/stderr/status, no personal writable home. */
import assert from 'node:assert/strict';
import {cpSync,mkdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
assert.equal(process.argv.length,2,'check-phase9-cli takes no options');
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const output=mkdtempSync('/tmp/opencode/expert-phase9-cli-'),stage=resolve(output,'stage');
mkdirSync(resolve(stage,'nlp'),{recursive:true});
cpSync(resolve(project,'nlp/expert'),resolve(stage,'nlp/expert'),{recursive:true});
cpSync(resolve(project,'tests/expert'),resolve(stage,'tests/expert'),{recursive:true});
const help=`Expert annotated session: one KB per fresh VM; offline, explicit inference/save.
/exit /help [NAME] /facts /rules /depth /verbose [ON|OFF] /nlp [ON|OFF]
/retract FACT /undo /forward [PREDICATE] (legacy policy)
/why QUESTION /conflicts /mermaid [BASE|ALL] /export-diagram PATHBASE
/network (enable retained edits; /forward reconciles explicitly)
/save-facts /load-facts /save-rules /load-rules /save-schema /load-schema [PATH]
Annotations are core: unrestricted time, confidence1, unknown source by default.
Clocks require injection. Saves require fresh output; not atomic/durable.
`;
const records=[];
function run(name,input,expected,source='(run-file "/home/tests/expert/parity/phase9")\n') {
  writeFileSync(resolve(stage,'init.lisp'),source);
  const result=spawnSync(process.execPath,[resolve(wdos,'bin/wdos.mjs'),'--max-output','1048576',stage],{
    cwd:stage,input,encoding:'utf8',timeout:90000,maxBuffer:1048576});
  writeFileSync(resolve(output,name+'.stdout'),result.stdout??'');
  writeFileSync(resolve(output,name+'.stderr'),result.stderr??'');
  assert.ifError(result.error);assert.equal(result.status,0,name+result.stderr);
  assert.equal(result.stderr,'',name);assert.equal(result.stdout,expected,name);
  records.push({name,status:result.status,stdoutBytes:Buffer.byteLength(result.stdout)});
}
run('quiet','','','(require "/home/tests/expert/parity/phase9/init.lisp")\n');
run('exit','/exit\n',help+'Bye.\n');
run('eof','',help+'Bye: EOF.\n');
run('weak','p(a,2) ~ 10%\nq(?x,?n) => p(?x,?n)\nq(a,?n) @ 09:00\n/exit\n',
  help+'  added fact\n  added rule\n  q("a",2) ~ 10%\nBye.\n');
run('conflicts','p(a,2) # one/read 2026-12-17\np(a,3) # two/read 2026-12-17\n/conflicts\n/exit\n',
  help+'  added fact\n  added fact\n  service-disagreement:\n  p("a",2) # one/read 2026-12-17\n  p("a",3) # two/read 2026-12-17\nBye.\n');
run('clock','has-time(session,?now)\n/exit\n',
  help+'  bindings: ((?now . "2026-12-17 23:30:00"))\nBye.\n',
  `(require "/home/nlp/expert/session/init.lisp")
(define s (expert-session-enable-phase9! (expert-session-open
  (list (cons 'clock (lambda () '("2026-12-17 23:30:00" 0 ())))))))
(expert-session-run! s (current-input-port) (current-output-port))
(expert-session-close! s)\n`);
assert.equal(records.length,6);
writeFileSync(resolve(output,'results.json'),JSON.stringify({stage,records},null,2)+'\n');
console.log(`compiled Phase9 CLI: 6/6 exact stdout/stderr/status checks pass; captures ${output}`);
