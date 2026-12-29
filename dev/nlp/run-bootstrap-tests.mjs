/** Host adapter for Lisp bootstrap policy tests; no network/device effects. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const PROJECT=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const WDOS=resolve(process.env.WDOS_ROOT ?? resolve(PROJECT,'../wdos'));
const load=path=>import(pathToFileURL(resolve(WDOS,path)).href);
const [{typeLines},{createRoot},{zipSeed}]=await Promise.all([
  'tools/cog-transcripts.mjs','src/fs/root.js','tools/zip/library.mjs',
].map(load));
for(const compiled of [false,true]) {
  const root=createRoot({seed:zipSeed(WDOS,[['/lib/net.lisp',readFileSync(resolve(WDOS,'lib/net.lisp'),'utf8')]])});
  for(const folder of ['/home/nlp','/home/nlp/tools','/home/nlp/delivery'])root.mkdir(folder);
  const files={};
  for(const name of ['upstream','dataset-delivery','store','manifest','sha256'])
    files['/home/nlp/delivery/'+name+'.lisp']=readFileSync(resolve(PROJECT,'nlp/delivery',name+'.lisp'),'utf8');
  for(const name of ['bootstrap','bootstrap-tests'])
    files['/home/nlp/tools/'+name+'.lisp']=readFileSync(resolve(PROJECT,'nlp/tools',name+'.lisp'),'utf8');
  const text=await typeLines([
    '(load "/home/nlp/tools/bootstrap.lisp")',
    '(unless (not (directory? "/home/.wdos-datasets")) (error "load started setup"))',
    '(run-file "/home/nlp/tools/bootstrap-tests.lisp")',
  ],{compiled,lib:true,vfs:root,files});
  assert.ok(!text.includes('error:'),text);
  assert.match(text,/Bootstrap: \d+ checks passed\./u);
  console.log(`${compiled?'Compiled':'Reference'}: Lisp bootstrap policy checks pass`);
}

// Actual compiled download/extract/convert/install/load flow, with independent
// tiny archives and no bundled word lists, dictionary or weights in the VM.
const fixtures=JSON.parse(readFileSync(resolve(PROJECT,'nlp/tools/upstream-fixtures.json'),'utf8'));
const cases=fixtures.cases.slice(0,2), requests=[];
const root=createRoot({seed:zipSeed(WDOS,['net','regex'].map(name=>
  ['/lib/'+name+'.lisp',readFileSync(resolve(WDOS,'lib',name+'.lisp'),'utf8')])),
  net:{stream:request=>{
    requests.push(request.url);
    const fixture=request.url.endsWith('english-pos.zip')?cases[1]:cases[0];
    return {head:Promise.resolve({status:200,body:Buffer.from(fixture.archive,'base64')}),
      next:async()=>null,cancel(){}};
  }}});
const sources=['nlp/tools/bootstrap.lisp','nlp/delivery/upstream.lisp','nlp/delivery/dataset-delivery.lisp',
  'nlp/delivery/store.lisp','nlp/delivery/manifest.lisp','nlp/delivery/sha256.lisp',
  'nlp/lemma/word-bag-pipeline.lisp','nlp/lemma/wordnet-lemma.lisp','nlp/lemma/data-reader.lisp',
  'nlp/lemma/pos/english-pos.lisp','nlp/lemma/pos/perceptron.lisp','nlp/lemma/pos/data/model.lisp',
  'nlp/treebank-tokenizer.lisp','nlp/english-stop-words.lisp','nlp/snowball/snowball-english.lisp',
  'nlp/lemma/NLTK-LICENSE.txt','nlp/lemma/pos/MODEL-LICENSE.txt'];
for(const path of sources) {
  const name='/home/'+path, parts=name.split('/').filter(Boolean).slice(0,-1);
  for(let n=1;n<=parts.length;n++)root.mkdir('/'+parts.slice(0,n).join('/'));
  const fd=root.open(name,14);assert.ok(fd>=0);
  const bytes=readFileSync(resolve(PROJECT,path));
  assert.equal(root.write(fd,bytes),bytes.length);root.close(fd);
}
const pins=cases.map(fixture=>`(vector "${fixture.id}" "bootstrap-fixture-v1"
  "https://upstream.test/${fixture.id}.zip" "${fixture.sha256}")`);
const output=await typeLines([
  '(require "/home/nlp/tools/bootstrap.lisp")',
  `(set! %ui-pin (lambda (id) (if (string=? id "wordnet") ${pins[0]} ${pins[1]})))`,
  '(define bootstrapped (nlp-bootstrap))',
  '(define reused (nlp-bootstrap))',
  '(unless (and (string=? (dataset-release-version (car bootstrapped)) (dataset-release-version (car reused))) (string=? (dataset-release-directory (cadr bootstrapped)) (dataset-release-directory (cadr reused)))) (error "bootstrap did not reuse"))',
  '(unless (and (not (file-exists? "/home/nlp/lemma/data/wordnet-noun.words")) (not (file-exists? "/home/nlp/lemma/pos/data/weights.tsv"))) (error "bundled data leaked into test"))',
  '(require "/home/nlp/lemma/word-bag-pipeline.lisp")',
  '(unless (string=? (lemmatize "fixturewords") "fixtureword") (error "installed WordNet not selected"))',
  '(unless (equal? (english-pos-tags \'("cats" "runs" "mystery")) \'("NN" "VB" "VB")) (error "installed POS not selected"))',
  '(display "BOOTSTRAP_PIPELINE_OK") (newline)',
],{compiled:true,lib:true,vfs:root});
assert.ok(!output.includes('error:'),output);
assert.ok(output.includes('BOOTSTRAP_PIPELINE_OK'),output);
assert.equal(requests.length,2,'repeat bootstrap does not redownload valid datasets');
for(const fixture of cases) {
  const parent='/home/.wdos-datasets/versions/'+fixture.id;
  const dir=root.open(parent,1), buffer=new Uint8Array(256), names=[];
  assert.ok(dir>=0);
  for(let i=0;;i++) {
    const n=root.scan(dir,i,buffer);assert.ok(n>=0);if(!n)break;
    const name=new TextDecoder().decode(buffer.subarray(0,n));
    if(name!=='.'&&name!=='..')names.push(name);
  }
  root.close(dir);assert.equal(names.length,1,'one installed version per dataset');
  for(const [name,expected] of Object.entries(fixture.expected)) {
    const fd=root.open(parent+'/'+names[0]+'/'+name,1);assert.ok(fd>=0);
    const parts=[];for(;;){const n=root.read(fd,buffer);assert.ok(n>=0);if(!n)break;parts.push(Buffer.from(buffer.subarray(0,n)));}
    root.close(fd);assert.equal(Buffer.concat(parts).toString(),expected,`independent ${fixture.id}/${name} output`);
  }
}
console.log('Compiled: fresh bootstrap downloads only once, matches independent outputs and feeds installed data into NLP');
