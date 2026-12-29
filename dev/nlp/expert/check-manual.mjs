/** Static documentation integrity, or explicit finite offline teaching examples. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync,mkdtempSync,writeFileSync} from 'node:fs';
import {resolve,dirname,relative} from 'node:path';
import {spawnSync} from 'node:child_process';
import {project,hash} from './phase7-common.mjs';
import {evidencePath} from './documentation-paths.mjs';
import {runTranscript} from './vm-host.mjs';

assert.ok(process.argv.length===2||
  (process.argv.length===3&&process.argv[2]==='--run'),'check-manual.mjs [--run]');
const archive=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/documentation/inventory.json'),'utf8'));
assert.equal(Object.keys(archive.files).length,41);
for(const [path,entry]of Object.entries(archive.files)){
  const latest=readFileSync(resolve(project,entry.archive));
  assert.equal(latest.length,entry.bytes);
  assert.equal(hash(latest),entry.sha256);
  if(!['README.md','known-gaps.md','physical-editor-acceptance.md'].includes(path.split('/').at(-1)))
    assert.ok(!existsSync(resolve(project,path)),'Completed document still live: '+path);
}
const preserved=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/phase7-preserved.json'),'utf8'));
const layers=['phase8-delta','phase9-delta','phase9-core-delta','phase9-consensus-delta',
  'phase9-cost-delta','phase9-g3-preparation-delta','phase10-delta','phase11-delta']
  .map(name=>JSON.parse(readFileSync(resolve(project,'dev/nlp/expert',name+'.json'),'utf8')));
const documentPins=new Map(Object.entries(preserved.files).filter(([path])=>path.startsWith('nlp/expert/docs/')));
for(const change of layers){
  for(const [path,record]of Object.entries(change.files)){
    if(!path.startsWith('nlp/expert/docs/'))continue;
    if(documentPins.has(path))assert.equal(record.from,documentPins.get(path),path+' broken document history');
    documentPins.set(path,record.to);
  }
  for(const [path,expected]of Object.entries(change.currentInputs??{}))
    if(path.startsWith('nlp/expert/docs/'))documentPins.set(path,expected);
}
documentPins.set('nlp/expert/docs/phase-11-progress.md','d1684239801223862519bc33eee5fb6eabe36f583f22eb05cdfb9eacddc21b34');
for(const [path,expected]of documentPins)
  assert.equal(hash(readFileSync(evidencePath(path))),expected,path+' historical document expectation drift');
const layer=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/documentation-relocation.json'),'utf8'));
const historical=JSON.parse(readFileSync(resolve(project,'dev/nlp/expert/phase11-delta.json'),'utf8'));
assert.equal(layer.previousDelta,'phase11-delta.json');
assert.deepEqual(Object.keys(layer.files).sort(),[
  'dev/nlp/expert/check-phase11.mjs','dev/nlp/expert/check-phase7.mjs',
  'dev/nlp/expert/check-phase9-core-delta.mjs'].sort());
for(const [path,change]of Object.entries(layer.files)){
  assert.equal(change.from,historical.files[path]?.to??historical.currentInputs[path]);
  assert.equal(change.from,hash(readFileSync(resolve(project,'dev/nlp/expert/documentation/prior-tools',path.split('/').at(-1)))));
  assert.equal(change.to,hash(readFileSync(resolve(project,path))));
  assert.ok(change.reason);
}
const markdown=[];
function walk(path){
  for(const e of readdirSync(path,{withFileTypes:true})){
    const p=resolve(path,e.name);
    assert.ok(!e.isSymbolicLink(),'Documentation symlink refused');
    if(e.isDirectory())walk(p);else if(e.name.endsWith('.md'))markdown.push(p);
  }
}
walk(resolve(project,'docs/expert'));
markdown.push(resolve(project,'tests/expert/README.md'));
for(const path of ['nlp/expert/README.md','nlp/expert/TODO.md','tests/expert/tours/README.md',
  'nlp/expert/docs/README.md','nlp/expert/docs/remaining-work.md',
  'nlp/expert/docs/known-gaps.md','nlp/expert/docs/physical-editor-acceptance.md',
  'vscode-ext/expert/README.md','dev/nlp/expert/documentation/README.md'])
  markdown.push(resolve(project,path));
let links=0;
for(const path of markdown){
  const text=readFileSync(path,'utf8').replace(/```[\s\S]*?```/gu,'');
  for(const match of text.matchAll(/!?\[[^\]]*\]\(([^)\s]+)\)/gu)){
    const href=match[1];if(/^(?:https?:|mailto:|#)/u.test(href))continue;
    const [file,anchor]=href.split('#'),target=resolve(dirname(path),decodeURIComponent(file));
    assert.ok(existsSync(target),relative(project,path)+' missing link: '+href);
    if(anchor&&target.endsWith('.md')){
      const headings=[...readFileSync(target,'utf8').matchAll(/^#+ (.*)$/gmu)]
        .map(m=>m[1].toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu,'').replace(/ /gu,'-'));
      assert.ok(headings.includes(anchor),relative(project,path)+' missing anchor: '+href);
    }
    links++;
  }
}
const notebook=JSON.parse(readFileSync(resolve(project,'docs/expert/examples/first-family.kbnb'),'utf8'));
assert.equal(notebook.version,1);
assert.equal(notebook.cells.filter(c=>c.kind==='code').length,6);
assert.ok(notebook.cells.some(c=>c.source==='/mermaid all'));
console.log(`Expert manual static checks: 41 exact archived documents, ${documentPins.size} unchanged historical document expectations, 3 explicit tooling deltas, ${markdown.length} Markdown files and ${links} links passed.`);

if(process.argv[2]==='--run'){
  assert.ok(process.env.WDOS_ROOT,'Explicit existing WDOS_ROOT required');
  const runtime=resolve(process.env.WDOS_ROOT),evidence=mkdtempSync('/tmp/opencode/expert-manual-');
  const result=spawnSync(process.execPath,[
    resolve(project,'nlp/expert/notebook/cli.mjs'),'--runtime',runtime,
    resolve(project,'docs/expert/examples/first-family.kbnb')],{
    cwd:project,encoding:'utf8',timeout:300000,maxBuffer:4194304,
    env:{PATH:'/usr/bin:/bin',HOME:evidence},
  });
  writeFileSync(resolve(evidence,'notebook.stdout'),result.stdout??'');
  writeFileSync(resolve(evidence,'notebook.stderr'),result.stderr??'');
  assert.ifError(result.error);assert.equal(result.status,0,result.stderr);
  assert.equal(result.stderr,'');
  const rows=result.stdout.trim().split('\n').map(line=>JSON.parse(line));
  assert.equal(rows.length,6);
  assert.ok(rows.every(r=>r.success&&!r.failed));
  assert.ok(rows[1].text.includes('is-grandparent-of("alice","carol")'));
  assert.equal(rows[3].draws.length,1);
  assert.ok(rows[3].draws[0].mime==='image/svg+xml');
  assert.ok(!rows[4].text.includes('is-parent-of("bob","carol")'));
  assert.ok(rows[5].text.includes('is-grandparent-of("alice","carol")'));
  const source=readFileSync(resolve(project,'docs/expert/examples/core-and-contexts.lisp'),'utf8');
  for(const vm of ['reference','compiled']){
    const text=await runTranscript(runtime,project,vm,[
      '(run-file "/home/expert-manual.lisp")',
      '(list (expert-base-claims) *expert-rules*)',
    ],false,{'/home/expert-manual.lisp':source});
    writeFileSync(resolve(evidence,vm+'.stdout'),text);
    assert.ok(text.includes('Expert manual: backward answer and independent contexts passed.'),vm+' example failed: '+text);
    assert.ok(text.includes('(() ())'),vm+' example cleanup failed: '+text);
  }
  writeFileSync(resolve(evidence,'manifest.json'),JSON.stringify({
    scope:'Six finite compiled offline notebook cells and core/context teaching example in both actual VMs; no full catalog or physical qualification.',
    runtime,notebookCells:6,lispVMs:['reference','compiled'],passed:true,
  },null,2)+'\n');
  console.log(`Expert manual examples: 6 compiled notebook cells and both-VM core/context cleanup passed; ${evidence}/manifest.json`);
}
