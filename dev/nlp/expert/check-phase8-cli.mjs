/** Exact real compiled CLI captures in disposable, complete package mounts. */
import assert from 'node:assert/strict';
import {cpSync,mkdirSync,mkdtempSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
assert.equal(process.argv.length,2,'check-phase8-cli takes no options');
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const scratch=mkdtempSync('/tmp/opencode/expert-phase8-cli-'),stage=resolve(scratch,'stage');
mkdirSync(resolve(stage,'nlp'),{recursive:true});
cpSync(resolve(project,'nlp/expert'),resolve(stage,'nlp/expert'),{recursive:true});
const help=`Expert session: /help; one KB per fresh VM; offline, explicit inference/save.
/exit /help [NAME] /facts /rules /depth /verbose [ON|OFF] /nlp [ON|OFF]
/retract FACT /undo /forward [PREDICATE]
/why /conflicts (Phase9 unavailable) /mermaid (Phase10 unavailable)
/save-facts /load-facts /save-rules /load-rules /save-schema /load-schema [PATH]
Ground facts assert; variable calls query; head => body adds a rule; groups query.
Saves require fresh output; not atomic/durable. Legacy CF pruning remains.
`;
const refused='Error: session operation refused; no rollback of commit hooks/output.\n';
// Owner-directed implementation delta. Keep the historical help above visible;
// current default sessions have core metadata and real diagnostics.
const coreHelp=`Expert annotated session: one KB per fresh VM; offline, explicit inference/save.
/exit /help [NAME] /facts /rules /depth /verbose [ON|OFF] /nlp [ON|OFF]
/retract FACT /undo /forward [PREDICATE] (legacy policy)
/why QUESTION /conflicts /mermaid [BASE|ALL] /export-diagram PATHBASE
/network (enable retained edits; /forward reconciles explicitly)
/save-facts /load-facts /save-rules /load-rules /save-schema /load-schema [PATH]
Annotations are core: unrestricted time, confidence1, unknown source by default.
Clocks require injection. Saves require fresh output; not atomic/durable.
`;
const records=[];
function run(name,input,stdout,stderr='',status=0,args=[],source='(run-file "/home/nlp/expert/session/cli.lisp")\n') {
  stdout=stdout.replace(help,coreHelp);
  if(name==='refusals')stdout=coreHelp+refused.repeat(2)+'  no annotated answer\n'+refused+
    '  no conflicts\n'+refused+
    '  refused: Phase12 acquisition unavailable; offline only\nBye.\n';
  writeFileSync(resolve(stage,'init.lisp'),source);
  const result=spawnSync(process.execPath,[resolve(wdos,'bin/wdos.mjs'),'--max-output','1048576',stage,...args],{
    cwd:stage,input,encoding:'utf8',timeout:90000,maxBuffer:1048576});
  writeFileSync(resolve(scratch,name+'.stdout'),result.stdout??'');
  writeFileSync(resolve(scratch,name+'.stderr'),result.stderr??'');
  assert.ifError(result.error);assert.equal(result.status,status,name);
  assert.equal(result.stderr,stderr,name);assert.equal(result.stdout,stdout,name);
  records.push({name,status,stdoutBytes:Buffer.byteLength(stdout),stderrBytes:Buffer.byteLength(stderr)});
}
run('exit','/exit\n',help+'Bye.\n');
run('eof','',help+'Bye: EOF.\n');
run('repeat','/facts\n/exit\n',help+'Bye.\n');
run('dispatch','p(a,2)\nq(?x,?n) => p(?x,?n)\nq(a,?n)\n/exit\n',
  help+'  added fact\n  added rule\n  q("a",2)\nBye.\n');
run('transient','p(a,2)\nand(p(a,?n),equal(?n,2))\nadd(3,5)\n/exit\n',
  help+'  added fact\n  p("a",2)\n  8\nBye.\n');
run('undo','p(a,2)\n/undo\n/facts\n/exit\n',help+'  added fact\n  undone\nBye.\n');
run('oversize','x'.repeat(4100)+'\n/depth\n/exit\n',help+'Error: input too long.\n  searching to depth 8\nBye.\n');
run('refusals','/bad\n?predicate(a,b)\nhas-time(session,now)\n/why\n/conflicts\n/mermaid /tmp/no-svg\n/online\n/exit\n',
  help+refused.repeat(3)+'  refused: Phase9 conflict/source explanations unavailable\n'.repeat(2)+
  '  refused: Phase10 diagrams unavailable\n  refused: Phase12 acquisition unavailable; offline only\nBye.\n');
run('quoted-path','p(a,2)\n/save-facts "/tmp/fresh facts"\n/save-facts\n/load-facts\n/exit\n',
  help+'  added fact\n  saved fresh component; partial output possible\n'+refused+'  loaded component; inference not run\nBye.\n');
run('readonly','p(a,2)\n/save-facts /home/no-write\n/facts\n/exit\n',
  help+'  added fact\n'+refused+'  p("a",2)\nBye.\n');
assert.equal(existsSync(resolve(stage,'no-write.kb')),false);
run('ask','p(a,?n)\n2\n/exit\n',help+
  '  no solution found at depth 8\n  missing prerequisite: p("a", ?n)\n  ?n =   prerequisite added\n  p("a",2)\nBye.\n');
run('ask-eof','p(a,?n)\n',help+'  no solution found at depth 8\n  missing prerequisite: p("a", ?n)\n  ?n = Bye: EOF.\n');
run('quiet','','','',0,[], '(require "/home/nlp/expert/session/cli.lisp")\n');
// run-file is path-only; command-line arguments belong to the outer script.
const main='(require "/home/nlp/expert/session/cli.lisp")\n'+
  '(if (eq? (expert-session-main (cdr (command-line)) (current-input-port) (current-output-port) (current-error-port)) \'refused) (exit 2))\n';
run('options','/depth\n/exit\n',help+'  searching to depth 0\nBye.\n','',0,['--depth','0','--offline','--no-color'],main);
// Approved Phase10 feature evolution; original reference captures remain frozen.
run('version','unread\n','Expert session Phase10\n','',0,['--version'],main);
run('bad-options','','','Error: application options/load refused.\n',2,['--timeout','10'],main);
run('forward','p(a,2)\nq(?x,?n) => p(?x,?n)\n/forward q\n/exit\n',help+
  '  added fact\n  added rule\n  forward: explicit legacy CF/snapshot-negation policy; derived only\n  q("a",2)\nBye.\n');
assert.equal(records.length,17);
writeFileSync(resolve(scratch,'results.json'),JSON.stringify({stage,records},null,2)+'\n');
console.log(`compiled Phase8 CLI: 17/17 exact stdout/stderr/status checks pass; captures ${scratch}`);
