/** Maintainer VM checks for NLP scripts, with finite file-backed input. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const PROJECT=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const WDOS=resolve(process.env.WDOS_ROOT ?? resolve(PROJECT,'../wdos'));
const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);
const [{typeLines},{createRoot},{COG_LIBRARY},{SEED_FILES}]=await Promise.all([
  'tools/cog-transcripts.mjs','src/fs/root.js','src/cog/kernel.js','src/cog/programs.js',
].map(load));
for(const compiled of [false,true]) {
  const root=createRoot({seed:[...SEED_FILES,...COG_LIBRARY.map(path=>
    ['/'+path,readFileSync(resolve(WDOS,path),'utf8')])]});
  root.mkdir('/home/nlp');
  const files={
    '/home/greetings.txt':'Good morning, friend!\nother words\n',
    '/home/date.txt':'2026-12-13\n',
    '/home/word.txt':'flour\n',
  };
  for(const name of ['chatbot','cosine-similarity','english-stop-words','regex-demo','treebank-tokenizer','typo-correction'])
    files['/home/nlp/'+name+'.lisp']=readFileSync(resolve(PROJECT,'nlp',name+'.lisp'),'utf8');
  const text=await typeLines([
    '(with-input-from-file "/home/greetings.txt" (lambda () (load "/home/nlp/chatbot.lisp")))',
    '(unless (string=? (chatbot-greeting "Good evening!") "Good evening!") (error "chatbot greeting"))',
    '(with-input-from-file "/home/date.txt" (lambda () (load "/home/nlp/regex-demo.lisp")))',
    '(with-input-from-file "/home/word.txt" (lambda () (load "/home/nlp/cosine-similarity.lisp")))',
    '(unless (< (abs (- (cos-word "coat" "taco") 1)) 0.000001) (error "cosine anagram"))',
    '(with-input-from-file "/home/word.txt" (lambda () (load "/home/nlp/typo-correction.lisp")))',
    '(unless (and (= (typo-distance "cat" "cat") 0) (> (typo-distance "cat" "car") 0)) (error "typo distance"))',
    '(require "/home/nlp/english-stop-words.lisp")',
    '(unless (and (= (length *english-stop-words*) 198) (member "the" *english-stop-words*)) (error "stop words"))',
    '(require "/home/nlp/treebank-tokenizer.lisp")',
    '(unless (equal? (treebank-tokenize "They can\'t go.") \'("They" "ca" "n\'t" "go" ".")) (error "Treebank tokens"))',
    '(display "NLP_SCRIPTS_OK") (newline)',
  ],{compiled,lib:true,vfs:root,files});
  assert.ok(!text.includes('error:'),text);
  assert.ok(text.includes('Good morning!'),text);
  assert.ok(text.includes('other words'),text);
  assert.ok(text.includes('Year 2026, month 12, day 13.'),text);
  assert.ok(text.includes('13/12/2026'),text);
  assert.ok(text.includes('NLP_SCRIPTS_OK'),text);
  console.log(`${compiled?'Compiled':'Reference'}: relocated NLP scripts pass with finite input`);
}
