/** Phase23 portable snapshots across fresh compiled workers, no personal image. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const project=resolve(fileURLToPath(new URL('../../..',import.meta.url)));
const wdos=resolve(process.env.WDOS_ROOT??resolve(project,'../wdos'));
export async function runExpertImages() {
  const load=path=>import(pathToFileURL(resolve(wdos,path)).href);
  const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY}]=await Promise.all([
    'tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js','src/cog/kernel.js',
  ].map(load));
  const root=createRoot();
  seedRoot(root,COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(wdos,path),'utf8')]));
  const files=[];
  function collect(dir,virtual) {
    for(const entry of readdirSync(dir,{withFileTypes:true})) {
      if(entry.isDirectory())collect(resolve(dir,entry.name),`${virtual}/${entry.name}`);
      else if(/\.(lisp|kb)$/u.test(entry.name))files.push([`${virtual}/${entry.name}`,readFileSync(resolve(dir,entry.name),'utf8')]);
    }
  }
  collect(resolve(project,'nlp/eliza'),'/home/nlp/eliza');
  collect(resolve(project,'nlp/expert'),'/home/nlp/expert');
  seedRoot(root,files);
  const setup=await typeLines([
    '(require "/home/nlp/eliza/integrations/expert.lisp")',
    '(define x (make-eliza-expert-context (make-eliza))) (define y (make-eliza-expert-context (make-eliza)))',
    '(eliza-expert-admit! x "m1" "t1" 1 \'confirmed "gardening" \'like)',
    '(eliza-expert-admit! y "m1" "t1" 1 \'confirmed "gardening" \'avoid)',
    '(define snap-x (eliza-expert-snapshot x)) (define snap-y (eliza-expert-snapshot y))',
    '(eliza-expert-release! x) (eliza-expert-release! y) (set! x #f) (set! y #f)',
    '(save "/home/expert-snapshots.wdimg")',
  ],{compiled:true,vfs:root});
  assert.ok(!setup.includes('error:'),setup);
  assert.match(setup,/saved \/home\/expert-snapshots\.wdimg:/u);
  const restored=await typeLines([
    '(restore "/home/expert-snapshots.wdimg")',
    '(require "/home/nlp/eliza/integrations/expert.lisp")',
    '(define def (%eliza-expert-definition))',
    '(define x2 (expert-domain-context-restore %eliza-expert-version (car def) (cadr def) snap-x))',
    '(define y2 (expert-domain-context-restore %eliza-expert-version (car def) (cadr def) snap-y))',
    '(unless (equal? snap-x (expert-domain-context-snapshot x2)) (error "portable recency changed"))',
    '(unless (eq? (cdr (assq \'status (expert-domain-context-query x2 \'(?m eligible-topic ?label)))) \'complete) (error "x answer lost"))',
    '(unless (eq? (cdr (assq \'status (expert-domain-context-query y2 \'(?m eligible-topic ?label)))) \'no-answer) (error "y facts leaked"))',
    '(expert-domain-context-release! x2) (expert-domain-context-release! y2)',
    '(display "EXPERT_SNAPSHOT_FRESH_WORKER_OK") (newline)',
  ],{compiled:true,vfs:root});
  assert.ok(!restored.includes('error:'),restored);
  assert.match(restored,/EXPERT_SNAPSHOT_FRESH_WORKER_OK/u);
  console.log('Compiled image: data-only exact-version snapshots rebuild isolated contradictory contexts in a fresh worker.');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await runExpertImages();
