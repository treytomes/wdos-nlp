import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, mkdir, readFile, writeFile, rm, symlink, lstat } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { stageEliza } from './publish-eliza.mjs';

const marker = '.wdos-app-publish.json';
async function fixture(run) {
  const preferred = await lstat('/tmp/opencode').then(() => '/tmp/opencode', () => tmpdir());
  const root = await mkdtemp(join(preferred,'publish-eliza-test-')), site = join(root, 'site'), repo = join(root, 'pages');
  await mkdir(join(site, 'assets/wasm'), { recursive: true }); await mkdir(repo);
  for (const path of ['index.html','app.js','application.json','sw.js',
    'assets/wasm/wdos-runtime.wasm','assets/wasm/wdos-compiler.wasm'])
    await writeFile(join(site,path), `test ${path}`);
  await mkdir(join(repo,'games')); await writeFile(join(repo,'games/keep.html'),'game');
  await writeFile(join(repo,'index.html'),'homepage');
  try { await run({root,site,repo}); }
  finally { await rm(root,{recursive:true,force:true}); }
}

test('new and identical managed releases preserve homepage/other apps and deterministic inventory',async()=>{
  await fixture(async({site,repo})=>{
    const first=await stageEliza(site,repo);assert.equal(first.addedNoJekyll,true);assert.equal(first.files,6);
    const original=await readFile(join(repo,'eliza',marker),'utf8');
    await stageEliza(site,repo);
    assert.equal(await readFile(join(repo,'eliza',marker),'utf8'),original);
    assert.equal(await readFile(join(repo,'index.html'),'utf8'),'homepage');
    assert.equal(await readFile(join(repo,'games/keep.html'),'utf8'),'game');
  });
});
test('a managed release can update files and remove only previously managed stale content',async()=>{
  await fixture(async({site,repo})=>{
    await writeFile(join(site,'old.txt'),'old');await stageEliza(site,repo);
    await rm(join(site,'old.txt'));await writeFile(join(site,'app.js'),'new');
    await stageEliza(site,repo);
    await assert.rejects(readFile(join(repo,'eliza/old.txt')),/ENOENT/);
    assert.equal(await readFile(join(repo,'eliza/app.js'),'utf8'),'new');
    assert.equal(await readFile(join(repo,'index.html'),'utf8'),'homepage');
  });
});
test('manually changed published content is refused without overwriting it',async()=>{
  await fixture(async({site,repo})=>{
    await stageEliza(site,repo);await writeFile(join(repo,'eliza/app.js'),'manual');
    await assert.rejects(stageEliza(site,repo),/Manually changed/);
    assert.equal(await readFile(join(repo,'eliza/app.js'),'utf8'),'manual');
  });
});
test('unmanaged additions and empty directories are refused',async()=>{
  await fixture(async({site,repo})=>{
    await stageEliza(site,repo);await writeFile(join(repo,'eliza/personal.txt'),'keep');
    await assert.rejects(stageEliza(site,repo),/unmanaged additions/);
    assert.equal(await readFile(join(repo,'eliza/personal.txt'),'utf8'),'keep');
    await rm(join(repo,'eliza/personal.txt'));await mkdir(join(repo,'eliza/personal'));
    await assert.rejects(stageEliza(site,repo),/unmanaged additions/);
  });
});
test('an existing unmarked app directory and symlink destinations are refused',async()=>{
  await fixture(async({root,site,repo})=>{
    await mkdir(join(repo,'eliza'));await writeFile(join(repo,'eliza/keep'),'keep');
    await assert.rejects(stageEliza(site,repo),/unmanaged/);
    assert.equal(await readFile(join(repo,'eliza/keep'),'utf8'),'keep');
    await rm(join(repo,'eliza'),{recursive:true});await symlink(site,join(repo,'eliza'));
    await assert.rejects(stageEliza(site,repo),/actual directory/);
  });
});
test('traversing inventories and unsafe root markers refuse before app replacement',async()=>{
  await fixture(async({site,repo})=>{
    await stageEliza(site,repo);
    const original=await readFile(join(repo,'eliza',marker),'utf8'), inventory=JSON.parse(original);
    inventory.files[0].path='../index.html';await writeFile(join(repo,'eliza',marker),JSON.stringify(inventory));
    await assert.rejects(stageEliza(site,repo),/Unsafe publication path/);
    assert.equal(await readFile(join(repo,'index.html'),'utf8'),'homepage');
    await writeFile(join(repo,'eliza',marker),original);await rm(join(repo,'.nojekyll'));
    await mkdir(join(repo,'.nojekyll'));await assert.rejects(stageEliza(site,repo),/not a regular file/);
    assert.equal(await readFile(join(repo,'eliza/app.js'),'utf8'),'test app.js');
  });
});
