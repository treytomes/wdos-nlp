/** Compiled image data survives a fresh VM; no live UI/native certification. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {PROJECT,readElizaSources} from './files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT ?? resolve(PROJECT,'../wdos'));
const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);

export async function runImageChecks() {
  const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY}]=await Promise.all([
    'tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js','src/cog/kernel.js',
  ].map(load));
  const root=createRoot();
  seedRoot(root,COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')]));
  seedRoot(root,Object.entries(readElizaSources()).map(([name,source])=>['/home/nlp/eliza/'+name,source]));
  seedRoot(root,['vader.lisp','constants.lisp','vader_lexicon.txt','emoji_utf8_lexicon.txt']
    .map(name=>['/home/nlp/vader/'+name,readFileSync(resolve(PROJECT,'nlp/vader',name),'utf8')]));
  const setup=await typeLines([
    '(require "/home/nlp/eliza/app/chat.lisp")',
    '(require "/home/nlp/eliza/app/workbench.lisp")',
    '(require "/home/nlp/eliza/integrations/sentiment.lisp")',
    '(require "/home/nlp/eliza/diagnostics/trace.lisp")',
    '(require "/home/nlp/eliza/profiles/workshop.lisp")',
    '(require "/home/nlp/eliza/profiles/doctor.lisp")',
    '(define original-session (make-eliza)) (define study-session (make-eliza \'doctor))',
    '(eliza-enable-sentiment! study-session) (define kept-chat (make-eliza-chat study-session)) (eliza-chat-set-sentiment-detail! kept-chat #t) (eliza-chat-set-tracing! kept-chat #t)',
    '(for-each (lambda (c) (eliza-chat-edit! kept-chat \'insert c)) (string->list "my cat")) (eliza-chat-submit! kept-chat)',
    '(eliza-reply original-session "I feel sad")',
    '(for-each (lambda (c) (eliza-chat-edit! kept-chat \'insert c)) (string->list "unsent draft"))',
    '(eliza-chat-toggle-explanation! kept-chat)',
    '(define shared-chat (vector kept-chat kept-chat study-session))',
    '(define saved-trace (eliza-chat-trace kept-chat)) (define saved-scores (eliza-chat-message-scores kept-chat 0))',
    '(define saved-analysis (eliza-chat-message-analysis kept-chat 0)) (define saved-id (eliza-chat-message-id kept-chat 0))',
    '(save "/home/eliza-image.wdimg")',
  ],{compiled:true,vfs:root});
  assert.ok(!setup.includes('error:'),setup);
  assert.match(setup,/saved \/home\/eliza-image\.wdimg:/u);
  // typeLines starts a new worker/kernel each call. The VFS alone is shared.
  const restored=await typeLines([
    '(define should-disappear 99)',
    '(restore "/home/eliza-image.wdimg")',
    '(unless (and (eliza-session? study-session) (eliza-chat? kept-chat) (eliza-profile? (eliza-session-profile study-session))) (error "canonical record types"))',
    '(unless %eliza-chat-workbench-loaded? (error "warm workbench readiness flag was not restored"))',
    '(require "/home/nlp/eliza/app/chat-model.lisp") (require "/home/nlp/eliza/app/chat-actions.lisp")',
    '(unless (eliza-chat? kept-chat) (error "fresh import cache replaced restored chat record type"))',
    '(unless (and (eq? kept-chat (vector-ref shared-chat 0)) (eq? kept-chat (vector-ref shared-chat 1)) (eq? study-session (vector-ref shared-chat 2)) (eq? study-session (eliza-chat-session kept-chat))) (error "shared graph identity"))',
    '(unless (eq? (eliza-session-profile study-session) (eliza-profile \'doctor)) (error "registry descriptor identity"))',
    '(unless (guard (e ((error-object? e) #t)) should-disappear #f) (error "restore merged later definitions"))',
    '(unless (and (= (eliza-memory-count study-session) 1) (= (%eliza-turns study-session) 1) (= 1 (cdr (assq \'turns (eliza-sentiment-stats study-session))))) (error "session memory clock sentiment"))',
    '(unless (and (= (eliza-chat-history-count kept-chat) 2) (string=? (eliza-chat-draft kept-chat) "unsent draft") (%eliza-chat-explaining? kept-chat) (%eliza-chat-tracing? kept-chat)) (error "retained chat data"))',
    '(unless (and (equal? saved-trace (eliza-chat-trace kept-chat)) (equal? saved-scores (eliza-chat-message-scores kept-chat 0))) (error "copied trace and message scores"))',
    '(unless (and (equal? saved-analysis (eliza-chat-message-analysis kept-chat 0)) (= saved-id (eliza-chat-message-id kept-chat 0)) (%eliza-chat-sentiment-detail? kept-chat)) (error "per-message VADER evidence identity"))',
    '(eliza-chat-select-sentiment! kept-chat saved-id) (unless (and (%eliza-chat-sentiment-open? kept-chat) (any (lambda (line) (string-search line "VADER wording analysis")) (eliza-chat-analysis-lines kept-chat 0))) (error "copied VADER query after restore"))',
    '(unless (string=? (eliza-reply original-session "I feel sad") "When do you feel sad?") (error "original rotation retained"))',
    '(eliza-reply study-session "table") (eliza-reply study-session "chair")',
    '(unless (string=? (eliza-reply study-session "lamp") "Lets discuss further why your cat.") (error "periodic recall continued"))',
    '(unless (= 4 (cdr (assq \'turns (eliza-sentiment-stats study-session)))) (error "scorer closure restored exactly once"))',
    '(unless (string=? (eliza-response "Hello" \'workshop) "Choose a project you would like to move forward.") (error "other registered profile"))',
    '(display "ELIZA_IMAGE_FRESH_VM_OK") (newline)',
  ],{compiled:true,vfs:root});
  assert.ok(!restored.includes('error:'),restored);
  assert.match(restored,/restored \/home\/eliza-image\.wdimg:/u);
  assert.ok(restored.includes('ELIZA_IMAGE_FRESH_VM_OK'),restored);
  console.log('Compiled: fresh-VM image round trip preserves profile/session identity, rotation, periodic recall, VADER closure, chat draft/history and trace data (headless)');
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) await runImageChecks();
