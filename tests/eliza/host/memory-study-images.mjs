/** Planned Phase14 fresh-VM images: no real UI, native data, emulator or personal image. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {PROJECT,readElizaSources} from './files.mjs';

export async function runMemoryStudyImageChecks() {
  const WDOS=resolve(process.env.WDOS_ROOT ?? resolve(PROJECT,'../wdos'));
  const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);
  const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY}]=await Promise.all([
    'tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js','src/cog/kernel.js',
  ].map(load));
  const root=createRoot();
  seedRoot(root,COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')]));
  seedRoot(root,Object.entries(readElizaSources()).map(([name,source])=>['/home/nlp/eliza/'+name,source]));
  seedRoot(root,['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt']
    .map(name=>['/home/nlp/vader/'+name,readFileSync(resolve(PROJECT,'nlp/vader',name),'utf8')]));
  const setup=await typeLines([
    '(require "/home/nlp/eliza/profiles/doctor-memory.lisp")',
    '(require "/home/nlp/eliza/integrations/memory-study-sentiment.lisp")',
    '(define kept-study (make-eliza-memory-study \'doctor eliza-doctor-memory-policy))',
    '(define kept-raw (make-eliza-memory-study \'doctor (map (lambda (p) (if (eq? (car p) \'storage) (cons \'storage \'raw-replay) p)) eliza-doctor-memory-policy)))',
    '(define kept-normal (make-eliza)) (eliza-reply kept-normal "I feel calm")',
    '(eliza-memory-study-enable-sentiment! kept-study)',
    '(define kept-trace (cdr (assq \'trace (eliza-memory-study-reply/trace kept-study "my notebook here"))))',
    '(eliza-memory-study-reply kept-study "table")',
    '(eliza-memory-study-reply kept-raw "my notebook here") (eliza-memory-study-reply kept-raw "table")',
    '(define kept-state (eliza-memory-study-state kept-study))',
    '(define study-aliases (vector kept-study kept-study kept-raw kept-normal))',
    '(save "/home/memory-study.wdimg")',
  ],{compiled:true,vfs:root});
  assert.ok(!setup.includes('error:'),setup);
  assert.match(setup,/saved \/home\/memory-study\.wdimg:/u);
  const restored=await typeLines([
    '(restore "/home/memory-study.wdimg")',
    '(unless (and (eliza-memory-study? kept-study) (eliza-memory-study? kept-raw) (eliza-session? kept-normal)) (error "study canonical types"))',
    '(unless (and (eq? kept-study (vector-ref study-aliases 0)) (eq? kept-study (vector-ref study-aliases 1)) (eq? kept-raw (vector-ref study-aliases 2))) (error "study alias identity"))',
    '(unless (equal? kept-state (eliza-memory-study-state kept-study)) (error "study state restored"))',
    '(unless (eq? (eliza-session-profile (%eliza-study-session kept-study)) (eliza-profile \'doctor)) (error "study profile identity"))',
    '(unless (equal? kept-trace (eliza-trace-copy kept-trace)) (error "study trace copy restored"))',
    '(unless (= 2 (cdr (assq \'turns (eliza-memory-study-sentiment-stats kept-study)))) (error "study scorer count restored"))',
    '(unless (string=? (eliza-memory-study-reply kept-study "chair") "DOES THAT HAVE ANYTHING TO DO WITH THE FACT THAT YOUR NOTEBOOK HERE") (error "study LIMIT/hash recall restored"))',
    '(unless (= 3 (cdr (assq \'turns (eliza-memory-study-sentiment-stats kept-study)))) (error "study recall scorer exactly once"))',
    '(unless (string=? (eliza-memory-study-reply kept-raw "chair") "Why do you say your notebook here?") (error "study raw replay restored"))',
    '(unless (null? (cdr (assq \'memory (eliza-memory-study-state kept-raw)))) (error "raw replay recollected"))',
    '(unless (string=? (eliza-reply kept-normal "I feel calm") "When do you feel calm?") (error "ordinary session unchanged"))',
    '(eliza-memory-study-reset! kept-study)',
    '(unless (and (= 1 (cdr (assq \'limit (eliza-memory-study-state kept-study)))) (= 0 (cdr (assq \'turns (eliza-memory-study-sentiment-stats kept-study))))) (error "study reset scorer choice"))',
    '(display "P14_FRESH_VM_IMAGE_OK") (newline)',
  ],{compiled:true,vfs:root});
  assert.ok(!restored.includes('error:'),restored);
  assert.match(restored,/restored \/home\/memory-study\.wdimg:/u);
  assert.ok(restored.includes('P14_FRESH_VM_IMAGE_OK'),restored);
  console.log('Phase14 compiled: fresh-VM study types/aliases/LIMIT/hash/queue/counters/VADER/trace and raw replay checks pass (headless)');
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url))
  await runMemoryStudyImageChecks();
