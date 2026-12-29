/** Explicit fresh-directory delivery. No test execution, install or publication. */
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,readdirSync,lstatSync,writeFileSync,existsSync,chmodSync} from 'node:fs';
import {resolve,dirname,isAbsolute,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {project} from './phase7-common.mjs';
import {checkPhase12Runtime} from './phase12-runtime.mjs';
import {runtimeManifest} from './runtime-inputs.mjs';
const args=process.argv.slice(2),options={};
for(let i=0;i<args.length;i+=2) {
  assert.ok(['--runtime','--out'].includes(args[i])&&args[i+1]&&!Object.hasOwn(options,args[i]),'--runtime ABS --out NEW-DIR');
  options[args[i]]=args[i+1];
}
assert.ok(options['--runtime']&&options['--out'],'Explicit frozen runtime and new output required');
assert.ok(isAbsolute(options['--runtime'])&&isAbsolute(options['--out']),
  'Select absolute runtime and new output paths');
const runtime=resolve(options['--runtime']),out=resolve(options['--out']);
assert.ok(!existsSync(out),'Existing output refused');checkPhase12Runtime(runtime);
const files=[],budgets={bytes:0,count:0};
// Documentation-only portable views. Runtime sources and historical evidence
// retain exact bytes; rewritten Markdown records its original hash explicitly.
function portableLinks(text,source,destination) {
  const roots=[
    ['docs/expert','extension/resources/manual'],
    ['nlp/expert','extension/resources/expert'],
    ['tests/expert','extension/tests/expert'],
    ['vscode-ext/expert','extension'],
    ['dev/nlp/expert/documentation','extension/resources/documentation'],
    ...['eliza','vader','lemma','delivery'].map(peer=>['nlp/'+peer,'extension/resources/peers/'+peer]),
  ];
  return text.replace(/(!?\[[^\]]*\]\()([^)\s]+)(\))/gu,(whole,start,href,end)=>{
    if(/^(?:https?:|mailto:|#)/u.test(href))return whole;
    const [file,anchor]=href.split('#'),original=resolve(dirname(source),file);
    for(const [from,to]of roots) {
      const root=resolve(project,from),suffix=relative(root,original);
      if(suffix==='..'||suffix.startsWith('../')||isAbsolute(suffix))continue;
      const mapped=resolve(out,to,suffix),link=relative(dirname(destination),mapped);
      return start+link+(anchor?'#'+anchor:'')+end;
    }
    return whole;
  });
}
function tree(root,target,{omit=[],portable=false}={}) {
  const stat=lstatSync(root);assert.ok(stat.isDirectory()&&!stat.isSymbolicLink(),'Directory/symlink refused');
  mkdirSync(target,{recursive:true});
  for(const e of readdirSync(root,{withFileTypes:true})) {
    if(e.name.startsWith('.')||omit.includes(e.name))continue;
    const source=resolve(root,e.name),destination=resolve(target,e.name);
    assert.ok(!e.isSymbolicLink(),'Delivery symlink refused');
    if(e.isDirectory())tree(source,destination,{omit,portable});
    else if(e.isFile()) {
      assert.ok(!/\.(?:wdimg|env)$/iu.test(e.name),'Personal image/environment refused');
      const original=readFileSync(source);
      const historical=['archive','pinned'].some(name=>
        source.startsWith(resolve(project,'dev/nlp/expert/documentation',name)+'/'));
      const data=portable&&!historical&&e.name.endsWith('.md')?
        Buffer.from(portableLinks(original.toString('utf8'),source,destination)):original;
      budgets.bytes+=data.length;budgets.count++;
      assert.ok(budgets.bytes<=268435456&&budgets.count<=8192,'Delivery bound');
      writeFileSync(destination,data,{flag:'wx'});
      files.push({path:destination.slice(out.length+1),bytes:data.length,sha256:createHash('sha256').update(data).digest('hex'),
        ...(!data.equals(original)?{sourceSha256:createHash('sha256').update(original).digest('hex'),
          adaptation:'Portable documentation links only; original source preserved in source-layout delivery.'}:{})});
    }
  }
}
mkdirSync(out);
tree(resolve(project,'nlp/expert'),resolve(out,'nlp/expert'),{omit:['editor']});
tree(resolve(project,'tests/expert'),resolve(out,'tests/expert'));
tree(resolve(project,'docs/expert'),resolve(out,'docs/expert'));
// Maintainer validators import the source-layout adapter as well as the
// separately installable extension. Keep both explicit, without recursive resources.
tree(resolve(project,'vscode-ext/expert'),resolve(out,'vscode-ext/expert'),{omit:['resources','node_modules','out']});
tree(resolve(project,'vscode-ext/expert'),resolve(out,'extension'),{omit:['resources','node_modules','out'],portable:true});
tree(resolve(project,'nlp/expert'),resolve(out,'extension/resources/expert'),{omit:['editor'],portable:true});
tree(resolve(project,'tests/expert'),resolve(out,'extension/tests/expert'),{portable:true});
tree(resolve(project,'docs/expert'),resolve(out,'extension/resources/manual'),{portable:true});
tree(resolve(project,'dev/nlp/expert/documentation'),resolve(out,'extension/resources/documentation'),{portable:true});
mkdirSync(resolve(out,'extension/resources/fixtures'),{recursive:true});
for(const name of ['phase11-corpus.json','phase11-oracles.json']) {
  const data=readFileSync(resolve(project,'dev/nlp/expert',name)),
    path='extension/resources/fixtures/'+name;
  writeFileSync(resolve(out,path),data,{flag:'wx'});
  files.push({path,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')});
}
tree(resolve(project,'dev/nlp/expert'),resolve(out,'dev/nlp/expert'));
// Preserve the exact verified runtime inventory, including its read-only contract.
const pinned=runtimeManifest(runtime),runtimeOut=resolve(out,'wdos');
assert.ok(pinned,'Verified runtime manifest required');
for(const name of [...Object.keys(pinned.files),'runtime-snapshot.json']) {
  assert.ok(!name.startsWith('/')&&!name.split('/').some(p=>p==='..'),'Runtime manifest path refused');
  const data=readFileSync(resolve(runtime,name)),target=resolve(runtimeOut,name);
  budgets.bytes+=data.length;budgets.count++;
  assert.ok(budgets.bytes<=268435456&&budgets.count<=8192,'Delivery bound');
  mkdirSync(dirname(target),{recursive:true});writeFileSync(target,data,{flag:'wx'});
  chmodSync(target,0o444);
  files.push({path:'wdos/'+name,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')});
}
function readonlyDirectories(dir) {
  for(const e of readdirSync(dir,{withFileTypes:true}))if(e.isDirectory())readonlyDirectories(resolve(dir,e.name));
  chmodSync(dir,0o555);
}
readonlyDirectories(runtimeOut);
// Coexistence inputs are copied explicitly from this repository, not another checkout.
for(const peer of ['eliza','vader','lemma','delivery']) {
  const path=resolve(project,'nlp',peer);
  if(existsSync(path)) {
    tree(path,resolve(out,'nlp',peer),{omit:['.env','node_modules']});
    tree(path,resolve(out,'extension/resources/peers',peer),{omit:['.env','node_modules']});
  }
}
const runner=resolve(project,'dev/nlp/run-expert-tests.mjs');
if(existsSync(runner)) {
  const target=resolve(out,'dev/nlp/run-expert-tests.mjs'),data=readFileSync(runner);
  mkdirSync(dirname(target),{recursive:true});writeFileSync(target,data,{flag:'wx'});
  files.push({path:'dev/nlp/run-expert-tests.mjs',bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')});
}
writeFileSync(resolve(out,'delivery-manifest.json'),JSON.stringify({
  schemaVersion:1,status:'implementation candidate; acceptance deferred',runtimeManifestSha256:
    createHash('sha256').update(readFileSync(resolve(runtime,'runtime-snapshot.json'))).digest('hex'),
  files:files.sort((a,b)=>a.path.localeCompare(b.path)),
  scope:'Copied Expert, independent editor extension, notices/fixtures and explicit frozen runtime; no personal init/environment/credentials. No tests, install, publish or clean-release certification.',
  licensing:'Owner-authored editor extension is MIT licensed; see extension/LICENSE. The private package setting prevents accidental publication. Bundled domains/services/peers/runtime retain their own licenses and notices; MIT does not relicense those components.'
},null,2)+'\n',{flag:'wx'});
console.log(`Prepared candidate delivery: ${out}; ${files.length} hashed files. No execution/publication.`);
