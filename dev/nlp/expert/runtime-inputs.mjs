/** Read-only conservative snapshots of runtime code for expert VM/CLI hosts. */
import assert from 'node:assert/strict';
import {readdirSync,readFileSync,existsSync,lstatSync,realpathSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export function runtimeManifest(wdos) {
  const path=resolve(wdos,'runtime-snapshot.json');
  if(!existsSync(path))return null;
  const manifest=JSON.parse(readFileSync(path,'utf8'));
  assert.equal(manifest.kind,'wdos-private-runtime-snapshot');assert.equal(manifest.state,'verified');
  assert.ok(Array.isArray(manifest.seedInventory)&&manifest.seedInventory.length>0,'snapshot seed coverage missing');
  assert.ok(manifest.seedInventory.every(path=>Object.hasOwn(manifest.files,path)),'unverified snapshot seed');
  assert.equal(manifest.verification.allEqual,true);
  for(const key of ['before','copied','after','final'])assert.deepEqual(manifest.verification[key],manifest.files);
  assert.equal(sha(JSON.stringify(manifest.files)),manifest.inventoryDigest);
  return manifest;
}
export function runtimeOrigin(wdos) {
  const manifest=runtimeManifest(wdos);
  if(manifest)return {kind:'private-working-tree-snapshot',revision:manifest.origin.revision,
    dirty:manifest.origin.dirty,capturedAt:manifest.capturedAt,inventoryDigest:manifest.inventoryDigest,
    manifest:'runtime-snapshot.json',notCleanRelease:true};
  // Never search parents/source checkouts for a Git-less artifact.
  if(!existsSync(resolve(wdos,'.git')))return {kind:'unversioned-files',revision:null,dirty:null};
  const head=spawnSync('git',['-C',wdos,'rev-parse','HEAD'],{encoding:'utf8',timeout:30000});
  const status=spawnSync('git',['-C',wdos,'status','--porcelain'],{encoding:'utf8',timeout:30000});
  assert.ifError(head.error);assert.ifError(status.error);assert.equal(head.status,0);assert.equal(status.status,0);
  return {kind:'working-tree',revision:head.stdout.trim(),dirty:status.stdout!==''};
}
export function pythonExecutable(wdos) {
  const manifest=runtimeManifest(wdos);
  return manifest?manifest.externalDependencies.python.path:'python3';
}
export function runtimeInputs(wdos) {
  const manifest=runtimeManifest(wdos);
  if(manifest) {
    for(const key of ['NODE_OPTIONS','NODE_PATH','NODE_EXTRA_CA_CERTS','NODE_COMPILE_CACHE'])
      assert.ok(!process.env[key],`injected Node environment: ${key}`);
    const root=realpathSync(wdos),result={},found=[];
    function inventory(dir) {
      for(const entry of readdirSync(resolve(root,dir),{withFileTypes:true})) {
        const path=dir?dir+'/'+entry.name:entry.name;
        assert.ok(!entry.isSymbolicLink(),'snapshot symlink');
        if(entry.isDirectory())inventory(path);
        else {assert.ok(entry.isFile(),'snapshot nonregular entry');found.push(path);}
      }
    }
    inventory('');
    assert.deepEqual(found.sort(),[...Object.keys(manifest.files),'runtime-snapshot.json'].sort(),'snapshot inventory changed');
    assert.equal(lstatSync(root).mode&0o222,0,'snapshot root writable');
    for(const [path,expected] of Object.entries(manifest.files)) {
      const file=resolve(root,path);
      assert.ok(file.startsWith(root+sep)&&realpathSync(file).startsWith(root+sep),'snapshot path escapes');
      assert.ok(lstatSync(file).isFile()&&!lstatSync(file).isSymbolicLink(),'snapshot file is not regular');
      assert.equal(lstatSync(file).mode&0o222,0,'snapshot code/data writable');
      const actual=sha(readFileSync(file));assert.equal(actual,expected,`snapshot mutated: ${path}`);
      result[path]=actual;
    }
    const {node,python}=manifest.externalDependencies;
    assert.equal(realpathSync(process.execPath),node.path);assert.equal(process.version,node.version);
    for(const [name,file,expected] of [
      ['node-executable',node.path,node.sha256],['python-executable',python.path,python.sha256],
      ...Object.entries(python.files).map(([path,hash])=>['python/'+path,path,hash])]) {
      const actual=sha(readFileSync(file));assert.equal(actual,expected,`external runtime dependency moved: ${name}`);
      result['EXTERNAL/'+name]=actual;
    }
    result['runtime-snapshot.json']=sha(readFileSync(resolve(root,'runtime-snapshot.json')));
    return result;
  }
  const paths=['assets/wasm/wdos-runtime.wasm','assets/wasm/wdos-compiler.wasm',
    'tools/cog-transcripts.mjs','bin/wdos.mjs','package.json'];
  function tree(path,pattern) {
    for(const entry of readdirSync(resolve(wdos,path),{withFileTypes:true})) {
      assert.ok(!entry.isSymbolicLink(),`runtime source symlink: ${path}/${entry.name}`);
      const file=path+'/'+entry.name;
      if(entry.isDirectory())tree(file,pattern);
      else if(entry.isFile()&&pattern.test(file))paths.push(file);
    }
  }
  tree('src',/\.(js|mjs)$/u);tree('lib',/\.lisp$/u);
  return Object.fromEntries(paths.sort().map(path=>[path,
    createHash('sha256').update(readFileSync(resolve(wdos,path))).digest('hex')]));
}
