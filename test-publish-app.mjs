import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, mkdir, readFile, writeFile, rm, symlink } from 'node:fs/promises';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { appSlug, repositoryName, parseArguments, stageApp, publishApp } from './publish-app.mjs';

async function fixture(run) {
  const root = await mkdtemp('/tmp/opencode/publish-app-test-');
  const site = join(root,'my-app'), repo = join(root,'pages');
  await mkdir(site); await mkdir(repo);
  await writeFile(join(site,'index.html'),'<h1>Static app</h1>');
  await writeFile(join(repo,'index.html'),'homepage');
  await mkdir(join(repo,'other')); await writeFile(join(repo,'other/keep'),'keep');
  try { await run({root,site,repo}); }
  finally { await rm(root,{recursive:true,force:true}); }
}

test('folder stem/default name, explicit name, repo and source options parse safely',()=>{
  const implicit=parseArguments(['/tmp/opencode/my-app/','--repo','owner/site']);
  assert.equal(implicit.slug,'my-app');assert.equal(implicit.folder,'/tmp/opencode/my-app');
  const explicit=parseArguments(['--repo','owner/site','./source','My App','--manifest','app.json','--wdos','../wdos','--dry-run','--wait']);
  assert.equal(explicit.slug,'my-app');assert.equal(explicit.manifest,'app.json');
  assert.equal(explicit.dryRun,true);assert.equal(explicit.wait,true);
  assert.equal(appSlug('ELIZA'),'eliza');
  assert.equal(repositoryName('owner/project.github.io'),'owner/project.github.io');
  for(const name of ['','..','../home','/','a/b','.git','a\\b','a\nb','x'.repeat(81)])
    assert.throws(()=>appSlug(name));
  for(const repo of ['owner','https://github.com/owner/repo','owner/../repo','owner/repo.git','-owner/repo'])
    assert.throws(()=>repositoryName(repo));
  for(const args of [[],['folder'],['folder','--repo'],['folder','--repo','o/r','--repo','o/r'],
    ['a','b','c','--repo','o/r'],['a','--repo','o/r','--force']])
    assert.throws(()=>parseArguments(args));
});

test('generic static apps have independent inventories and cannot overwrite unrelated content',async()=>{
  await fixture(async({site,repo})=>{
    const result=await stageApp(site,repo,'My App');
    assert.equal(result.files,1);
    assert.equal(JSON.parse(await readFile(join(repo,'my-app/.wdos-app-publish.json'),'utf8')).app,'my-app');
    await stageApp(site,repo,'second');
    await writeFile(join(site,'index.html'),'updated');
    await stageApp(site,repo,'My App');
    assert.equal(await readFile(join(repo,'second/index.html'),'utf8'),'<h1>Static app</h1>');
    assert.equal(await readFile(join(repo,'index.html'),'utf8'),'homepage');
    assert.equal(await readFile(join(repo,'other/keep'),'utf8'),'keep');
    await writeFile(join(repo,'my-app/index.html'),'manual');
    await assert.rejects(stageApp(site,repo,'My App'),/Manually changed/u);
    await assert.rejects(stageApp(site,repo,'other'),/unmanaged/u);
  });
});

test('missing index, hidden files, symlinks and copied ownership markers refuse',async()=>{
  await fixture(async({root,site,repo})=>{
    await rm(join(site,'index.html'));
    await assert.rejects(stageApp(site,repo,'app'),/index.html/u);
    await writeFile(join(site,'index.html'),'okay');
    await symlink(join(site,'index.html'),join(site,'link'));
    await assert.rejects(stageApp(site,repo,'app'),/symlink/u);
    await rm(join(site,'link'));
    await writeFile(join(site,'.secret'),'secret');
    await assert.rejects(stageApp(site,repo,'app'),/Unsafe publication path/u);
    await rm(join(site,'.secret'));
    await writeFile(join(site,'.wdos-app-publish.json'),'{}');
    await assert.rejects(stageApp(site,repo,'app'),/reserved publication marker/u);
    await symlink(site,join(root,'linked'));
    await assert.rejects(stageApp(join(root,'linked'),repo,'app'),/actual directory/u);
  });
});

/** Offline command double: no GitHub requests or real commits/pushes. */
function commands({slug='my-app',pages={build_type:'legacy',source:{branch:'gh-pages',path:'/'},html_url:'https://owner.github.io/project'},
  outside=false,sourceBuild=false,commitOutside=false}={}) {
  const calls=[];
  const run=(program,args,cwd)=>{
    calls.push({program,args,cwd});
    if(program==='gh'&&args[0]==='api') {
      if(args[1].endsWith('/pages'))return JSON.stringify(pages);
      return JSON.stringify({commit:'abc123',status:'built'});
    }
    if(program==='gh'&&args[0]==='repo') {
      mkdirSync(args[3]);writeFileSync(join(args[3],'index.html'),'homepage');
    }
    if(program===process.execPath&&sourceBuild)
      return execFileSync(program,args,{cwd,encoding:'utf8',timeout:120000});
    if(program==='git'&&args[0]==='diff'&&args.includes('--name-only'))
      return `${outside?'index.html':slug+'/index.html'}\0.nojekyll\0`;
    if(program==='git'&&args[0]==='rev-parse')return 'abc123\n';
    if(program==='git'&&args[0]==='diff-tree')return commitOutside?'index.html\n':slug+'/index.html\n';
    return '';
  };
  return {calls,run};
}

test('dry run targets the supplied project/Pages branch and never commits or pushes',async()=>{
  await fixture(async({site})=>{
    const c=commands();
    const result=await publishApp({folder:site,repository:'owner/project',dryRun:true,run:c.run});
    try {
      assert.equal(result.published,false);
      assert.equal(result.url,'https://owner.github.io/project/my-app/');
      assert.ok(c.calls.some(c=>c.program==='gh'&&c.args[1]==='repos/owner/project/pages'));
      const clone=c.calls.find(c=>c.program==='gh'&&c.args[0]==='repo');
      assert.equal(clone.args[2],'owner/project');assert.equal(clone.args[clone.args.indexOf('--branch')+1],'gh-pages');
      assert.ok(!c.calls.some(c=>c.program===process.execPath));
      assert.ok(!c.calls.some(c=>['commit','push'].includes(c.args[0])));
      assert.deepEqual(c.calls.find(c=>c.args[0]==='add').args,['add','-f','--','my-app','.nojekyll']);
      assert.equal(await readFile(join(result.checkout,'index.html'),'utf8'),'homepage');
    } finally {await rm(result.work,{recursive:true,force:true});}
  });
});

test('explicit manifest builds real allowlisted Lisp source before staging (no remote operations)',async()=>{
  await fixture(async({root,site})=>{
    await rm(join(site,'index.html'));
    await writeFile(join(site,'init.lisp'),'(display "HELLO")');
    await writeFile(join(site,'private.txt'),'not packaged');
    const manifest=join(root,'app.json');
    await writeFile(manifest,JSON.stringify({format:1,name:'Example',version:'1',entry:'init.lisp',args:[],files:['init.lisp']}));
    const c=commands({slug:'example',sourceBuild:true});
    const result=await publishApp({folder:site,name:'Example',repository:'owner/project',manifest,
      wdos:resolve(import.meta.dirname,'../wdos'),dryRun:true,run:c.run});
    try {
      const bundle=JSON.parse(await readFile(join(result.site,'application.json'),'utf8'));
      assert.equal(bundle.files.length,1);assert.equal(bundle.files[0].path,'init.lisp');
      assert.equal(result.url,'https://owner.github.io/project/example/');
      assert.ok(c.calls.some(c=>c.program===process.execPath&&c.args.includes('--source')&&c.args.includes(site)));
      assert.ok(!c.calls.some(c=>['commit','push'].includes(c.args[0])));
    } finally {await rm(result.work,{recursive:true,force:true});}
  });
});

test('missing repo/unsupported Pages and outside staged changes refuse before a commit',async()=>{
  await fixture(async({site})=>{
    const c=commands();
    await assert.rejects(publishApp({folder:site,run:c.run}),/--repo/u);
    assert.equal(c.calls.length,0);
    for(const pages of [{build_type:'workflow',source:{branch:'main',path:'/'}},
      {build_type:'legacy',source:{branch:'main',path:'/docs'}}]) {
      const bad=commands({pages});
      await assert.rejects(publishApp({folder:site,repository:'owner/project',run:bad.run}),/not supported/u);
      assert.ok(!bad.calls.some(c=>c.args[0]==='repo'));
    }
    const bad=commands({outside:true});
    await assert.rejects(publishApp({folder:site,repository:'owner/project',run:bad.run}),/Unexpected staged path/u);
    assert.ok(!bad.calls.some(c=>['commit','push'].includes(c.args[0])));
    const clone=bad.calls.find(c=>c.args[0]==='repo');
    if(clone)await rm(resolve(clone.args[3],'..'),{recursive:true,force:true});
  });
});

test('publish/wait routing uses a normal push and matching build in the supplied repository (mock only)',async()=>{
  await fixture(async({site})=>{
    const c=commands();
    const result=await publishApp({folder:site,repository:'owner/project',wait:true,run:c.run});
    try {
      assert.equal(result.published,true);
      assert.deepEqual(c.calls.find(c=>c.args[0]==='push').args,['push','origin','HEAD:gh-pages']);
      assert.ok(c.calls.some(c=>c.args[1]==='repos/owner/project/pages/builds/latest'));
    } finally {await rm(result.work,{recursive:true,force:true});}
    const bad=commands({commitOutside:true});
    await assert.rejects(publishApp({folder:site,repository:'owner/project',run:bad.run}),/nothing pushed/u);
    assert.ok(!bad.calls.some(c=>c.args[0]==='push'));
    const clone=bad.calls.find(c=>c.args[0]==='repo');
    if(clone)await rm(resolve(clone.args[3],'..'),{recursive:true,force:true});
  });
});
