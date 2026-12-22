/** Phase20/29 original task strategies; both actual VMs and scoped compiled CLI. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {PROJECT,readElizaSources,createElizaDirectories,stageElizaSources,checkElizaBoundaries} from './host/files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const load=p=>import(pathToFileURL(resolve(WDOS,p)).href);
const [{typeLines},{createRoot},{SEED_FILES},{COG_LIBRARY},{seedRoot}]=await Promise.all([
  'tools/cog-transcripts.mjs','src/fs/root.js','src/cog/programs.js','src/cog/kernel.js','src/fs/seed.js',
].map(load));
checkElizaBoundaries();
// An independent table oracle: only authored bands and declared candidate order.
// Separate VM datums keep the reference evaluator's existing budgets unchanged.
const matrix=[];
const winner=candidates=>candidates.reduce((a,b)=>b[1]>a[1]?b:a)[0];
for(const c of [0,50,100])for(const d of [0,50,100])
  for(const i of [0,50,100])for(const v of [0,50,100]) {
    const task=winner([['acknowledge',d/50*3],['clarify',c/50*4],['suggest-next-step',i/50*4]]);
    const fact=winner([['answer',d/50*3],['explain',v/50*4]]);
    matrix.push(`(eliza-personality-matrix-cell ${c} ${d} ${i} ${v} '${task} '${fact})`);
  }
for(const compiled of [false,true]) {
  const root=createRoot({seed:[...SEED_FILES,...COG_LIBRARY.map(p=>['/'+p,readFileSync(resolve(WDOS,p),'utf8')])]});
  root.mkdir('/home/nlp');root.mkdir('/home/nlp/eliza');createElizaDirectories(root);
  const files=Object.fromEntries(Object.entries(readElizaSources()).map(([p,s])=>['/home/nlp/eliza/'+p,s]));
  const text=await typeLines([
    '(run-file "/home/nlp/eliza/tests/personality.lisp")',
    '(unless (guard (e ((error-object? e) #t)) vader-polarity-scores #f) (error "personality loaded VADER"))',
    '(load "/home/nlp/eliza/examples/personality.lisp")',
    '(require "/home/nlp/eliza/tests/personality-round.lisp")',
    ...matrix,
    '(eliza-personality-round-tests)',
  ],{compiled,vfs:root,files,lib:true});
  assert.ok(!text.includes('error:'),text);
  assert.match(text,/ELIZA personality: \d+ checks passed\./u);
  assert.match(text,/ELIZA personality round: \d+ checks passed\./u);
  assert.ok(!text.includes('What is ELIZA? ->'),'example executed on load');
  console.log(`${compiled?'Compiled':'Reference'}: ${text.match(/ELIZA personality: \d+ checks passed\./u)[0]} No VADER, historical code or default changes.`);
  console.log(`${compiled?'Compiled':'Reference'}: ${text.match(/ELIZA personality round: \d+ checks passed\./u)[0]} All81 trait combinations, multi-turn and bounded two-bot studies.`);
  const extra=[];
  const collect=(dir,virtual)=>{
    for(const entry of readdirSync(dir,{withFileTypes:true})) {
      if(entry.isDirectory())collect(resolve(dir,entry.name),virtual+'/'+entry.name);
      else if(/\.(?:lisp|kb)$/u.test(entry.name))
        extra.push([virtual+'/'+entry.name,readFileSync(resolve(dir,entry.name),'utf8')]);
    }
  };
  collect(resolve(PROJECT,'nlp/expert'),'/home/nlp/expert');
  collect(resolve(PROJECT,'nlp/eliza/domains'),'/home/nlp/eliza/domains');
  for(const name of ['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt'])
    extra.push(['/home/nlp/vader/'+name,readFileSync(resolve(PROJECT,'nlp/vader',name),'utf8')]);
  seedRoot(root,extra);
  const isolation=await typeLines([
    '(require "/home/nlp/eliza/tests/personality-isolation.lisp")',
    '(eliza-personality-isolation-tests)',
    '(run-file "/home/nlp/eliza/tests/response-policy.lisp")',
  ],{compiled,vfs:root,files,lib:true});
  assert.ok(!isolation.includes('error:'),isolation);
  assert.match(isolation,/ELIZA personality isolation: \d+ checks passed\./u);
  assert.match(isolation,/ELIZA response policy: \d+ checks passed\./u);
  console.log(`${compiled?'Compiled':'Reference'}: ${isolation.match(/ELIZA personality isolation: \d+ checks passed\./u)[0]} VADER, Expert and unsupported policy ownership.`);
  console.log(`${compiled?'Compiled':'Reference'}: ${isolation.match(/ELIZA response policy: \d+ checks passed\./u)[0]} Existing wording-policy and injected-selector failure regression.`);
}
const fixture=mkdtempSync('/tmp/opencode/eliza-personality-');stageElizaSources(fixture);
writeFileSync(resolve(fixture,'phase20.lisp'),'(require "tests.lisp")\n(eliza-run-tests "personality")\n(require "tests/personality-round.lisp")\n'+matrix.join('\n')+'\n(eliza-personality-round-tests)\n(run-file "examples/personality-studies.lisp")\n(require "example.lisp")\n(eliza-run-example "personality")\n(require "integrations/personality-controls.lisp")\n(eliza-personality-run (make-eliza-personality))\n');
const cli=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),resolve(fixture,'phase20.lisp')],{
  encoding:'utf8',timeout:120000,maxBuffer:1048576,
  input:'/traits begin\n/traits curiosity 100\n/traits apply\nnotes\nyes\nbye\n',
});
assert.ifError(cli.error);assert.equal(cli.status,0,cli.stdout+'\n'+cli.stderr);assert.equal(cli.stderr,'');
  assert.match(cli.stdout,/ELIZA personality: \d+ checks passed\./u);
assert.match(cli.stdout,/ELIZA personality round: \d+ checks passed\./u);
assert.match(cli.stdout,/Two fresh bots \(curious \/ active\), stop: observed-exchange-recurrence/u);
assert.match(cli.stdout,/Preview \(Apply\/Cancel\)/u);
assert.match(cli.stdout,/curiosity=100/u);assert.match(cli.stdout,/Which small part/u);
assert.match(cli.stdout,/Strategy workshop closed/u);
console.log('Compiled CLI: finite example and detached numeric controls pass; no historical software or service execution.');
