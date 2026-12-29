/** Exact real CLI entry/export cases in fresh disposable whole-package writable mounts. */
import assert from 'node:assert/strict';
import {cpSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {pythonExecutable} from './runtime-inputs.mjs';
assert.equal(process.argv.length,2,'check-phase10-cli takes no options');
const project=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
const scratch=mkdtempSync('/tmp/opencode/expert-phase10-cli-'),records=[];
const help=`Expert annotated session: one KB per fresh VM; offline, explicit inference/save.
/exit /help [NAME] /facts /rules /depth /verbose [ON|OFF] /nlp [ON|OFF]
/retract FACT /undo /forward [PREDICATE] (legacy policy)
/why QUESTION /conflicts /mermaid [BASE|ALL] /export-diagram PATHBASE
/network (enable retained edits; /forward reconciles explicitly)
/save-facts /load-facts /save-rules /load-rules /save-schema /load-schema [PATH]
Annotations are core: unrestricted time, confidence1, unknown source by default.
Clocks require injection. Saves require fresh output; not atomic/durable.
`;
const refused='Error: session operation refused; no rollback of commit hooks/output.\n';
const diagram='flowchart TD\n  n0["a"]\n  n1["b"]\n  n0 -->|p| n1\n';
const exportLine='  exported fresh .mmd/.svg pair; partial output possible\n';
const enable='  retained network enabled; /forward reconciles explicitly\n';
const cases=[
  {name:'empty-mermaid',input:'/mermaid\n/exit\n',tail:'flowchart TD\nBye.\n'},
  {name:'base-mermaid',input:'p(a,b)\n/mermaid\n/exit\n',tail:'  added fact\n'+diagram+'Bye.\n'},
  {name:'retained-all',input:'p(a,b)\nq(?x,?y) => p(?x,?y)\n/network\n/forward q\n/mermaid all\n/exit\n',
    tail:'  added fact\n  added rule\n'+enable+
      '  forward: explicit legacy CF/snapshot-negation policy; derived only\n  q("a","b")\n'+
      diagram+'  n0 -->|q| n1\nBye.\n'},
  {name:'no-auto-advance',input:'p(a,b)\nq(?x,?y) => p(?x,?y)\n/network\n/mermaid all\n/exit\n',
    tail:'  added fact\n  added rule\n'+enable+diagram+'Bye.\n'},
  {name:'export-fresh',input:'p(a,b)\n/export-diagram "/home/fresh graph"\n/exit\n',
    tail:'  added fact\n'+exportLine+'Bye.\n',exportBase:'fresh graph',mermaid:diagram},
  {name:'export-existing',input:'p(a,b)\n/export-diagram /home/kept\n/exit\n',
    tail:'  added fact\n'+refused+'Bye.\n',existing:true},
  {name:'local-path-refusal',input:'/export-diagram /dev/tty\n/export-diagram https://example.invalid/out\n/exit\n',
    tail:refused.repeat(2)+'Bye.\n'},
  {name:'invalid-arguments',input:'/mermaid /tmp/write\n/network bad\n/export-diagram\n/exit\n',
    tail:refused.repeat(3)+'Bye.\n'},
  {name:'unsafe-rule',input:'q(?x,?missing) => p(?x,b)\n/exit\n',tail:refused+'Bye.\n'},
  {name:'escaped-export',input:'p("a<script>&",b)\n/mermaid\n/export-diagram /home/escaped\n/exit\n',
    tail:'  added fact\nflowchart TD\n  n0["a#lt;script#gt;#amp;"]\n  n1["b"]\n  n0 -->|p| n1\n'+exportLine+'Bye.\n',
    exportBase:'escaped',mermaid:'flowchart TD\n  n0["a#lt;script#gt;#amp;"]\n  n1["b"]\n  n0 -->|p| n1\n'},
  {name:'typed-ids',input:'p(24,"24")\n/mermaid\n/exit\n',
    tail:'  added fact\nflowchart TD\n  n0["24"]\n  n1["24"]\n  n0 -->|p| n1\nBye.\n'},
  {name:'quiet-import',input:'',stdout:'',source:'(require "/home/nlp/expert/session/init.lisp")\n'},
  {name:'version',input:'',stdout:'Expert session Phase10\n',args:['--version'],
    source:'(require "/home/nlp/expert/session/cli.lisp")\n'+
      '(expert-session-main (cdr (command-line)) (current-input-port) (current-output-port) (current-error-port))\n'},
];
const xmlCheck=`import sys,math,xml.etree.ElementTree as E
r=E.fromstring(sys.stdin.read()); ns="{http://www.w3.org/2000/svg}"
assert r.tag==ns+"svg"
assert r.find(ns+"metadata") is not None
for n in r.iter():
 assert n.tag in {ns+t for t in ("svg","defs","marker","path","metadata","line","rect","text")}
 for k,v in n.attrib.items():
  assert not k.lower().startswith("on") and "href" not in k.lower()
  assert "://" not in v
  if "url(" in v: assert k=="marker-end" and v=="url(#arrow)"
  if k in ("x","y","x1","x2","y1","y2","width","height"): assert math.isfinite(float(v))
print("XML OK")
`;
for(const item of cases) {
  const stage=resolve(scratch,item.name);mkdirSync(resolve(stage,'nlp'),{recursive:true});
  cpSync(resolve(project,'nlp/expert'),resolve(stage,'nlp/expert'),{recursive:true});
  writeFileSync(resolve(stage,'keep.txt'),'unrelated\n');
  if(item.existing)writeFileSync(resolve(stage,'kept.svg'),'existing\n');
  writeFileSync(resolve(stage,'init.lisp'),item.source??'(run-file "/home/nlp/expert/session")\n');
  const start=Date.now();
  const r=spawnSync(process.execPath,[resolve(wdos,'bin/wdos.mjs'),'--writable-home','--max-output','1048576',stage,...(item.args??[])],{
    cwd:stage,input:item.input,encoding:'utf8',timeout:90000,maxBuffer:1048576});
  writeFileSync(resolve(scratch,item.name+'.stdout'),r.stdout??'');
  writeFileSync(resolve(scratch,item.name+'.stderr'),r.stderr??'');
  assert.ifError(r.error);assert.equal(r.status,0,item.name);assert.equal(r.stderr,'',item.name);
  assert.equal(r.stdout,item.stdout??help+item.tail,item.name);
  assert.equal(readFileSync(resolve(stage,'keep.txt'),'utf8'),'unrelated\n');
  if(item.existing) {
    assert.equal(readFileSync(resolve(stage,'kept.svg'),'utf8'),'existing\n');
    assert.equal(existsSync(resolve(stage,'kept.mmd')),false);
  }
  if(item.exportBase) {
    assert.equal(readFileSync(resolve(stage,item.exportBase+'.mmd'),'utf8'),item.mermaid);
    const svg=readFileSync(resolve(stage,item.exportBase+'.svg'),'utf8');
    const xml=spawnSync(pythonExecutable(wdos),['-I','-S','-B','-c',xmlCheck],{input:svg,encoding:'utf8',timeout:30000,maxBuffer:65536});
    assert.ifError(xml.error);assert.equal(xml.status,0,xml.stderr);assert.equal(xml.stderr,'');
    assert.equal(xml.stdout,'XML OK\n');
  }
  records.push({name:item.name,status:r.status,wallMs:Date.now()-start,stdoutBytes:Buffer.byteLength(r.stdout),stage});
}
assert.equal(records.length,13);
writeFileSync(resolve(scratch,'results.json'),JSON.stringify({date:new Date().toISOString(),records,
  scope:'Real standard parity entry and fresh disposable writable mounts; XML structure not physical rendering.'},null,2)+'\n');
console.log(`compiled Phase10 CLI: 13/13 exact stdout/stderr/status/export checks pass; captures ${scratch}`);
