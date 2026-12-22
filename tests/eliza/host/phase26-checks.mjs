/** Bounded Phase26 contracts in both actual evaluators; no native certification. */
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {PROJECT,readElizaSources,stageElizaSources} from './files.mjs';
const WDOS=resolve(process.env.WDOS_ROOT??resolve(PROJECT,'../wdos'));
const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);
export async function runPhase26Checks() {
  const [{typeLines},{createRoot},{seedRoot},{COG_LIBRARY}]=await Promise.all([
    'tools/cog-transcripts.mjs','src/fs/root.js','src/fs/seed.js','src/cog/kernel.js',
  ].map(load));
  for(const compiled of [false,true]) {
    const vfs=createRoot();
    seedRoot(vfs,COG_LIBRARY.map(path=>['/'+path,readFileSync(resolve(WDOS,path),'utf8')]));
    seedRoot(vfs,Object.entries(readElizaSources()).map(([path,text])=>['/home/nlp/eliza/'+path,text]));
    const text=await typeLines([
      '(require "/home/nlp/eliza/app/chat-state.lisp")',
      '(unless (guard (e ((error-object? e) #t)) eliza-read-evaluation #f) (error "state imported evaluator"))',
      '(unless (guard (e ((error-object? e) #t)) eliza-chat-submit! #f) (error "state imported dispatcher"))',
      '(unless (guard (e ((error-object? e) #t)) ui-write! #f) (error "model imported painter"))',
      '(unless (guard (e ((error-object? e) #t)) ui-radio-group #f) (error "model imported widgets"))',
      '(define p26 (make-eliza-chat))',
      '(define p26-constructor make-eliza-chat)',
      '(require "/home/nlp/eliza/app/chat-model.lisp")',
      '(unless (and (eq? p26-constructor make-eliza-chat) (eliza-chat? p26)) (error "compatibility import changed state identity"))',
      '(for-each (lambda (c) (eliza-chat-edit! p26 \'insert c)) (string->list "I feel sad"))',
      '(eliza-chat-submit! p26)',
      '(unless (string=? (cadr (cadr (eliza-chat-history p26))) "Why do you feel sad?") (error "baseline response"))',
      '(require "/home/nlp/eliza/app/chat.lisp")',
      '(define p26-group (ui-radio-group \'((0 . "A") (1 . "B") (2 . "C")) #f))',
      '(define p26-rect (ui-rectangle 2 2 16 2))',
      '(unless (not (ui-radio-value p26-group)) (error "default selection"))',
      '(ui-radio-dispatch! p26-group (ui-key-event \'down #f \'() \'down) p26-rect #t)',
      '(unless (= (ui-radio-value p26-group) 1) (error "arrows must select without submit"))',
      '(ui-radio-dispatch! p26-group (ui-key-event \'end #f \'() \'repeat) p26-rect #t)',
      '(unless (= (ui-radio-value p26-group) 2) (error "end/repeat selection"))',
      '(ui-radio-dispatch! p26-group (ui-key-event \'home #f \'() \'down) p26-rect #t)',
      '(define p26-before (ui-radio-state p26-group))',
      '(ui-radio-dispatch! p26-group (ui-pointer-event \'down \'primary \'(primary) \'(2 3)) p26-rect #t)',
      '(ui-radio-dispatch! p26-group (ui-pointer-event \'up \'primary \'() \'(30 3)) p26-rect #t)',
      '(unless (= (ui-radio-value p26-group) 0) (error "drag-out selected"))',
      '(ui-radio-dispatch! p26-group (ui-key-event \'space #f \'() \'down) p26-rect #t)',
      '(ui-radio-cancel! p26-group)',
      '(ui-radio-dispatch! p26-group (ui-key-event \'space #f \'() \'up) p26-rect #t)',
      '(unless (= (ui-radio-value p26-group) 0) (error "stale release selected"))',
      '(unless (equal? (map (lambda (args) (apply %eliza-chat-wheel-rows args)) \'((1 pixel 10) (80 pixel 10) (-3 line 10) (99 page 10) (0 pixel 10))) \'(-1 -2 3 -40 0)) (error "wheel units/bound"))',
      '(unless (equal? (map (lambda (args) (apply %eliza-chat-wheel-rows args)) \'((1e308 page 10) (-1e308 page 10) (1e308 line 10) (-1e308 pixel 10) (1e308 page 0))) \'(-40 40 -40 40 0)) (error "finite huge wheel overflow/bound"))',
      '(parameterize ((%eliza-chat-view-cache (vector #f #f \'() \'() #f))) (define first (%eliza-chat-projection p26 40)) (unless (eq? first (%eliza-chat-projection p26 40)) (error "cache miss")) (eliza-chat-edit! p26 \'insert #\\x) (unless (eq? first (%eliza-chat-projection p26 40)) (error "edit reflow")) (unless (not (eq? first (%eliza-chat-projection p26 20))) (error "width stale")))',
      '(define p26-row-calls 0)',
      '(define p26-rows %eliza-chat-entry-lines)',
      '(set! %eliza-chat-entry-lines (lambda (entry width) (set! p26-row-calls (+ p26-row-calls 1)) (p26-rows entry width)))',
      '(parameterize ((%eliza-chat-view-cache (vector #f #f \'() \'() #f))) (%eliza-chat-projection p26 40) (unless (= p26-row-calls 2) (error "initial row projection count")) (eliza-chat-scroll! p26 0 40 10) (unless (= p26-row-calls 4) (error "fresh public scroll baseline")) (do ((i 0 (+ i 1))) ((= i 10)) (%eliza-chat-clamp-offset! p26 (length (%eliza-chat-projection p26 40)) 10 0)) (unless (= p26-row-calls 4) (error "cached adapter scroll rewrapped")))',
      '(set! %eliza-chat-entry-lines p26-rows)',
      '(unless (and (= (eliza-chat-history-count p26) 2) (string=? (eliza-chat-draft p26) "x")) (error "presentation changed model"))',
      '(display "PHASE26_CONTRACTS_OK") (newline)',
    ],{compiled,vfs});
    assert.ok(!text.includes('error:'),text);
    assert.match(text,/PHASE26_CONTRACTS_OK/u);
    console.log(`${compiled?'Compiled':'Reference'} Phase26: cold state without evaluator/dispatcher/widgets/painter; compatibility preserves identity; standard arrows/repeat/drag-out/recovery, wheel bounds, cache invalidation and model invariants pass; fresh scroll projects2 entries, ten cached scrolls project0`);
  }
  const directory=mkdtempSync('/tmp/opencode/eliza-state-actions-cli-');
  stageElizaSources(resolve(directory,'nlp/eliza'));
  const script=resolve(directory,'state-actions.lisp');
  writeFileSync(script,`(require "nlp/eliza/app/chat-state.lisp")
    (unless (guard (e ((error-object? e) #t)) eliza-read-evaluation #f) (error "CLI state imported evaluator"))
    (unless (guard (e ((error-object? e) #t)) ui-write! #f) (error "CLI state imported painter"))
    (define cli-model (make-eliza-chat))
    (define cli-constructor make-eliza-chat)
    (require "nlp/eliza/app/chat-actions.lisp")
    (define cli-eval-count 0)
    (for-each (lambda (c) (eliza-chat-edit! cli-model 'insert c))
      (string->list "=(begin (set! cli-eval-count (+ cli-eval-count 1)) (+ 2 3))"))
    (eliza-chat-submit! cli-model)
    (require "nlp/eliza/app/chat-model.lisp")
    (unless (and (eq? cli-constructor make-eliza-chat) (eliza-chat? cli-model)
      (= cli-eval-count 1) (= (eliza-chat-history-count cli-model) 2)
      (string=? (cadr (cadr (eliza-chat-history cli-model))) "5")
      (string=? (eliza-chat-draft cli-model) "")) (error "CLI actions/compatibility changed semantics"))
    (display "PHASE26_CLI_STATE_ACTIONS_OK") (newline)\n`);
  const cli=spawnSync(process.execPath,[resolve(WDOS,'bin/wdos.mjs'),script],{encoding:'utf8',timeout:60000});
  assert.equal(cli.status,0,cli.stderr);assert.equal(cli.stderr,'');
  assert.equal(cli.stdout,'PHASE26_CLI_STATE_ACTIONS_OK\n');
  console.log('Compiled CLI Phase26: cold state without painter/evaluator, explicit one-effect USER evaluation and compatibility identity pass');
}
