/** Actual compiled script host, stdout/stdin only; all native files disposable. */
import assert from 'node:assert/strict';
import {cpSync,existsSync,mkdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
assert.equal(process.argv.length,2,'usage: check-phase5-cli.mjs (no arguments)');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const scratch=mkdtempSync('/tmp/opencode/expert-phase5-cli-');
const stage=resolve(scratch,'stage');mkdirSync(stage);
mkdirSync(resolve(stage,'nlp'));
cpSync(resolve(project,'nlp/expert'),resolve(stage,'nlp/expert'),{recursive:true});
cpSync(resolve(project,'tests/expert'),resolve(stage,'tests/expert'),{recursive:true});
const help=`Expert: one KB per VM; no automatic inference or save.
/help /quit /facts /rules /summary
/assert FACT /retract FACT /query GOAL /explain GOAL /missing GOAL /ask
/date YYYY-MM-DD /run-inference /load DIRECTORY /save NEW-DIRECTORY
/load-facts PATH /load-rules PATH /load-schema PATH
/save-facts NEW-PATH /save-rules NEW-PATH /save-schema NEW-PATH
Paths may be enclosed in double quotes. /retract removes all claims for a triple.
Saves refuse existing output; fresh writes are not atomic/durable publication.
`;
const refused='Error: command refused; state/output may be partial (no rollback).\n';
const initial='Summary: base=0 derived=0 rules=0 claims=0\n';
const cases=[
  ['quit','/quit\n',help+'Bye.\n'],
  ['eof','',help+'Bye: EOF.\n'],
  ['repeat','/summary\n/quit\n',help+initial+'Bye.\n'],
  ['recover','/bad\n/assert p(a,b\n/query (exit 9)\n/summary\n',
    help+'Error: unknown command; /help.\n'+refused+refused+initial+'Bye: EOF.\n'],
  ['oversize','x'.repeat(4100)+'\n/summary\n/quit\n',help+'Error: input too long.\n'+initial+'Bye.\n'],
  ['ask','/ask\nbad\np(a,2)\n/query p(a,?n)\n/quit\n',
    help+'Fact (.kb), blank or /cancel to stop:\nError: fact refused; no rollback promised.\n'+
    'Fact (.kb), blank or /cancel to stop:\nAsserted.\nSolutions\n((cf . 1) (?n . 2))\nBye.\n'],
  ['ask-eof','/ask\n',help+'Fact (.kb), blank or /cancel to stop:\nBye.\n'],
  ['save-refusal','/load /home/nlp/expert/domains/family\n/save /home/refused\n/summary\n/quit\n',
    help+'Loaded; inference not run.\n'+refused+'Summary: base=54 derived=0 rules=18 claims=54\nBye.\n'],
  ['fresh-save','/load /home/nlp/expert/domains/family\n/save /tmp/family-copy\n/save /tmp/family-copy\n'+
    '/load-facts /tmp/family-copy/facts.kb\n/summary\n/quit\n',
    help+'Loaded; inference not run.\nSaved fresh domain; not atomic/durable publication.\n'+refused+
    'Loaded component; inference not run.\nSummary: base=54 derived=0 rules=18 claims=54\nBye.\n'],
  ['missing','/missing p(a,b)\n/quit\n',help+'Missing facts (triple and context)\n(("a" p "b") ("a" p "b"))\nBye.\n'],
];
const records=[];
function run(name,source,input,expected,status=0) {
  writeFileSync(resolve(stage,'init.lisp'),source);
  const result=spawnSync(process.execPath,[resolve(wdos,'bin/wdos.mjs'),'--max-output','1048576',stage],{
    cwd:stage,input,encoding:'utf8',timeout:90000,maxBuffer:1048576,
  });
  writeFileSync(resolve(scratch,name+'.stdout'),result.stdout??'');
  writeFileSync(resolve(scratch,name+'.stderr'),result.stderr??'');
  assert.ifError(result.error);
  assert.equal(result.status,status,`${name}: ${result.stderr}`);
  assert.equal(result.stderr,'',`${name} stderr`);
  assert.equal(result.stdout,expected,name);
  records.push({name,status:result.status,stdoutBytes:Buffer.byteLength(result.stdout),stderrBytes:0});
}
for(const [name,input,expected] of cases)
  run(name,'(run-file "/home/nlp/expert")\n',input,expected);
assert.equal(existsSync(resolve(stage,'refused')),false,'readonly native home unchanged');
run('quiet','(require "/home/nlp/expert/init.lisp")\n','', '');
run('quiet-app','(require "/home/nlp/expert/app/init.lisp")\n','', '');
run('no-console',`(require "/home/nlp/expert/app/console.lisp")
(guard (e (#t
  (if (string-search (error-object-message e) "unbound") (raise e))
  (display "Console refused; plain text available.\\n")))
  (expert-console-report! "Test"))\n`,'','Console refused; plain text available.\n');
run('temporal','(run-file "/home/tests/expert/examples/temporal.lisp")\n','',
  'Authored inclusive clock span: endpoint 10:00 included; 10:00:01 excluded.\n'+
  'Solutions\n((cf . 1) (?n . 12))\nSolutions\n(none)\n');
assert.equal(records.length,14,'exact positive CLI check count');
writeFileSync(resolve(scratch,'results.json'),JSON.stringify({wdos,stage,records},null,2)+'\n');
console.log(`compiled CLI: ${records.length}/${records.length} exact stdout/stderr/status checks pass; captures ${scratch}`);
