/** One-shot private working-tree runtime capture. Refuse drift; never edit/retry the origin. */
import assert from 'node:assert/strict';
import {readdirSync,readFileSync,writeFileSync,mkdirSync,mkdtempSync,lstatSync,realpathSync,existsSync,chmodSync} from 'node:fs';
import {resolve,dirname,relative} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2);
const phase12=args.length===3&&args[2]==='--phase12';
assert.ok((args.length===2||phase12)&&args[0]==='--source','capture-runtime --source ABSOLUTE-DIRECTORY [--phase12]');
const source=realpathSync(args[1]),target=mkdtempSync('/tmp/opencode/wdos-runtime-');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
for(const key of ['NODE_OPTIONS','NODE_PATH','NODE_EXTRA_CA_CERTS','NODE_COMPILE_CACHE'])
  assert.ok(!process.env[key],`refuse injected Node environment: ${key}`);
const started=new Date().toISOString();
const rootFiles=['package.json','package-lock.json'];
const selection=[
  ['src',/\.(js|mjs|json|css)$/u],['lib',/\.(lisp|json|md|txt|sfx|svg|png)$/u],
  ['usr',/\.(lisp|json|md|txt|sfx|svg|png)$/u],
  ['assets',/\.(wasm|png|json|svg|sfx|txt|md)$/u],
  ['bin',/\.(mjs|js|lisp|json)$/u],['tools',/\.(mjs|js|json|lisp|out)$/u],
  ['tests/cog/transcripts',/\.(lisp|out|json)$/u],
];
if(phase12)selection.push(
  ['src-tauri',/\.(rs|toml|json|lock)$/u],
  ['docs',/\.(md|lisp|json|svg|png)$/u],
  ['public',/\.(js|json|html|css|png|txt)$/u]);
const excluded=/^(?:node_modules|\.git|dist|target|gen|coverage|cache|__pycache__)$/u;
function paths(root) {
  const result=rootFiles.filter(p=>existsSync(resolve(root,p)));
  function tree(path,pattern) {
    for(const e of readdirSync(resolve(root,path),{withFileTypes:true})) {
      if(e.name.startsWith('.')||excluded.test(e.name))continue;
      const p=path+'/'+e.name;
      if(e.isDirectory())tree(p,pattern);
      else if(pattern.test(e.name)) {
        assert.ok(e.isFile()&&!e.isSymbolicLink(),`refuse nonregular snapshot file: ${p}`);
        assert.ok(!/\.(?:wdimg|env|pem|key)$/iu.test(p),'private image/environment/key');
        result.push(p);
      }
    }
  }
  for(const [p,pattern] of selection)if(existsSync(resolve(root,p)))tree(p,pattern);
  assert.ok(result.includes('package.json'));
  return result.sort();
}
function snapshot(root) {
  const files=paths(root),hashes={},sizes={};let total=0;
  assert.ok(files.length<=10000,'runtime file inventory cap');
  for(const p of files) {
    const stat=lstatSync(resolve(root,p));
    assert.ok(stat.isFile()&&!stat.isSymbolicLink());
    assert.ok(stat.size<=33554432,`runtime file size cap: ${p}`);
    total+=stat.size;assert.ok(total<=268435456,'runtime total size cap');
    const bytes=readFileSync(resolve(root,p));
    if(/\.(?:js|mjs|json|lisp|txt|md)$/u.test(p))
      assert.ok(!/-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/u.test(bytes.toString('utf8')),`private key material: ${p}`);
    hashes[p]=sha(bytes);sizes[p]=bytes.length;
  }
  return {hashes,sizes,totalBytes:total};
}
function origin() {
  const head=spawnSync('git',['-C',source,'rev-parse','HEAD'],{encoding:'utf8',timeout:30000,maxBuffer:1048576});
  const status=spawnSync('git',['-C',source,'status','--porcelain=v1','--untracked-files=all'],{encoding:'utf8',timeout:30000,maxBuffer:1048576});
  assert.ifError(head.error);assert.ifError(status.error);assert.equal(head.status,0);assert.equal(status.status,0);
  return {directory:source,revision:head.stdout.trim(),dirty:status.stdout!=='',statusDigest:sha(status.stdout)};
}
try {
  const originBefore=origin(),before=snapshot(source);
  for(const p of Object.keys(before.hashes)) {
    const bytes=readFileSync(resolve(source,p));
    assert.equal(sha(bytes),before.hashes[p],`source moved before copy: ${p}`);
    mkdirSync(dirname(resolve(target,p)),{recursive:true});writeFileSync(resolve(target,p),bytes);
  }
  const copied=snapshot(target),after=snapshot(source),originAfter=origin();
  assert.deepEqual(copied,before,'runtime copy differs');
  assert.deepEqual(after,before,'runtime sources moved during capture');
  assert.equal(originAfter.revision,originBefore.revision,'origin revision moved');
  for(const p of ['assets/wasm/wdos-runtime.wasm','assets/wasm/wdos-compiler.wasm']) {
    assert.ok(before.hashes[p],`missing compiled seed: ${p}`);
    assert.ok(WebAssembly.validate(readFileSync(resolve(target,p))),`invalid seed: ${p}`);
  }
  assert.ok(Object.keys(before.hashes).some(p=>p.startsWith('assets/fonts/')&&p.endsWith('.png')));
  assert.ok(Object.keys(before.hashes).some(p=>p.startsWith('assets/fonts/')&&p.endsWith('.json')));
  const roots=['bin/wdos.mjs','tools/cog-transcripts.mjs','src/cog/reader.js','src/cog/printer.js',
    'src/fs/root.js','src/os/index.js','src/cog/kernel.js','src/display/index.js'];
  // Parse/link inventory only, never evaluate runtime source during capture.
  const parser=`
    const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
    const root=process.argv[1],roots=JSON.parse(process.argv[2]),seen=new Set(),builtins=new Set();
    const builtin=require('node:module').builtinModules;
    function visit(name){
      if(seen.has(name))return;seen.add(name);
      const file=path.resolve(root,name);if(!file.startsWith(root+path.sep))throw Error('import escapes snapshot');
      const text=fs.readFileSync(file,'utf8');
      const mod=new vm.SourceTextModule(text,{identifier:file});
      const extra=[...text.matchAll(/import\\s*\\(\\s*['"]([^'"]+)['"]/g),
        ...text.matchAll(/new URL\\s*\\(\\s*['"]([^'"]+)['"]\\s*,\\s*import\\.meta\\.url/g)].map(x=>x[1]);
      for(const spec of [...mod.dependencySpecifiers,...extra]){
        if(spec.startsWith('node:')||builtin.includes(spec)){builtins.add(spec);continue;}
        if(spec.startsWith('./')||spec.startsWith('../')){
          const p=path.resolve(path.dirname(file),spec);
          if(!p.startsWith(root+path.sep)||!fs.existsSync(p))throw Error('missing/escaping import '+name+' '+spec);
          if(/\\.(?:js|mjs)$/.test(p))visit(path.relative(root,p));continue;
        }
        if(spec.startsWith('http:')||spec.startsWith('https:'))throw Error('remote runtime import '+spec);
        throw Error('unverified external package '+spec);
      }
      if(text.includes(${JSON.stringify(source)}))throw Error('runtime code points back to origin: '+name);
    }
    for(const p of roots)visit(p);
    console.log(JSON.stringify({roots,modules:[...seen].sort(),builtins:[...builtins].sort(),externalPackages:[]}));
  `;
  const audit=spawnSync(process.execPath,['--experimental-vm-modules','--no-warnings','-e',parser,target,JSON.stringify(roots)],{
    encoding:'utf8',timeout:90000,maxBuffer:1048576});
  assert.ifError(audit.error);assert.equal(audit.status,0,audit.stderr);assert.equal(audit.stderr,'');
  const moduleAudit=JSON.parse(audit.stdout);
  const coverage=spawnSync(process.execPath,['--input-type=module','-e',`
    import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';import {existsSync} from 'node:fs';
    const root=process.argv[1],load=n=>import(pathToFileURL(resolve(root,'src/cog/'+n+'.js')));
    const [k,s,i,u,g]=await Promise.all(['kernel','sounds','images','utilities','games'].map(load));
    const files=[...k.COG_LIBRARY,...s.COG_SOUNDS,...i.COG_IMAGES,...u.COG_UTILITIES,...g.COG_GAMES];
    const missing=files.filter(p=>!existsSync(resolve(root,p)));
    if(missing.length)throw Error('missing CLI/VM seed data: '+JSON.stringify(missing));
    console.log(JSON.stringify(files));
  `,target],{encoding:'utf8',timeout:90000,maxBuffer:1048576});
  assert.ifError(coverage.error);assert.equal(coverage.status,0,coverage.stderr);assert.equal(coverage.stderr,'');
  const seedInventory=JSON.parse(coverage.stdout);
  for(const path of seedInventory)assert.ok(before.hashes[path],`unverified seed file: ${path}`);
  const pyCode=`import sys,os,json,xml.etree.ElementTree
base=os.path.realpath(os.path.dirname(os.__file__))
files=set()
for m in list(sys.modules.values()):
 for key in ("__file__","__cached__"):
  p=getattr(m,key,None)
  if p and os.path.isfile(p):
   p=os.path.realpath(p)
   assert os.path.commonpath((base,p))==base
   files.add(p)
print(json.dumps({"path":os.path.realpath(sys.executable),"version":sys.version,"stdlib":base,
 "isolated":sys.flags.isolated,"noUserSite":sys.flags.no_user_site,"files":sorted(files)}))`;
  const py=spawnSync('python3',['-I','-S','-B','-c',pyCode],{encoding:'utf8',timeout:30000,maxBuffer:1048576});
  assert.ifError(py.error);assert.equal(py.status,0,py.stderr);assert.equal(py.stderr,'');
  const python=JSON.parse(py.stdout);
  assert.equal(python.isolated,1);assert.equal(python.noUserSite,1);
  python.sha256=sha(readFileSync(python.path));
  python.files=Object.fromEntries(python.files.map(p=>[p,sha(readFileSync(p))]));
  const node={path:realpathSync(process.execPath),version:process.version,sha256:sha(readFileSync(realpathSync(process.execPath)))};
  // Final verification also covers time spent auditing the copy.
  const final=snapshot(source);assert.deepEqual(final,before,'runtime moved during audit');
  assert.deepEqual(snapshot(target),copied,'copied runtime moved during audit');
  const manifest={
    schemaVersion:1,kind:'wdos-private-runtime-snapshot',state:'verified',
    qualificationScope:phase12?'phase12-runtime-native-source-and-manual':'runtime-only',
    capturedAt:new Date().toISOString(),startedAt:started,
    origin:{...originBefore,afterRevision:originAfter.revision,afterDirty:originAfter.dirty},
    package:JSON.parse(readFileSync(resolve(target,'package.json'),'utf8')),
    files:before.hashes,sizes:before.sizes,totalBytes:before.totalBytes,
    inventoryDigest:sha(JSON.stringify(before.hashes)),
    verification:{before:before.hashes,copied:copied.hashes,after:after.hashes,final:final.hashes,allEqual:true},
    selection:selection.map(([root,pattern])=>({root,extensions:pattern.source})),
    exclusions:['.git','hidden/environment/private keys','home/session images','node_modules/caches','dist/target','personal home'],
    moduleAudit,seedInventory,externalDependencies:{node,python},
    authority:'Copied code/assets/seed SHA, not clean release. Origin metadata is descriptive only; never read origin during qualification.',
    hostAssumptions:'Node builtin/platform/kernel/libc/filesystem are host assumptions; no native/PWA/physical certification. No addons or user Python modules.',
  };
  writeFileSync(resolve(target,'runtime-snapshot.json'),JSON.stringify(manifest,null,2)+'\n');
  for(const p of [...Object.keys(before.hashes),'runtime-snapshot.json'])chmodSync(resolve(target,p),0o444);
  function seal(path) {
    for(const e of readdirSync(path,{withFileTypes:true}))if(e.isDirectory())seal(resolve(path,e.name));
    chmodSync(path,0o555);
  }
  seal(target);
  console.log(JSON.stringify({directory:target,manifest:resolve(target,'runtime-snapshot.json'),
    files:Object.keys(before.hashes).length,totalBytes:before.totalBytes,inventoryDigest:manifest.inventoryDigest,
    origin:manifest.origin,packageVersion:manifest.package.version,moduleCount:moduleAudit.modules.length,
    externalPackages:moduleAudit.externalPackages,node:node.path,python:python.path},null,2));
} catch(error) {
  writeFileSync(resolve(target,'capture-refusal.json'),JSON.stringify({date:new Date().toISOString(),source,
    state:'refused',error:error instanceof Error?error.message:String(error),noAutomaticRetry:true},null,2)+'\n');
  throw error;
}
