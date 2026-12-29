/** Known suite setup copied from frozen qualification inputs; no oracle refresh. */
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {quote} from './runtime.mjs';
export function setup(file,root) {
  const required=/^test\/test-phase(?:11|12)-/u.test(file);
  if(!required)return {files:[],program:''};
  if(!root)throw new Error('Selected suite requires explicit bundled qualification fixtures.');
  const corpus=JSON.parse(readFileSync(resolve(root,'phase11-corpus.json'),'utf8'));
  const files=[],lines=[];
  if(file.startsWith('test/test-phase12-')) {
    files.push(['env-good','GEOCODE_MAPS_API_KEY="dummy-key"\nCARTO_BASEMAP_KEY=ignored\n'],
      ['env-absent','OTHER=value\n'],['env-duplicate','GEOCODE_MAPS_API_KEY=a\nGEOCODE_MAPS_API_KEY=b\n'],
      ['env-command','GEOCODE_MAPS_API_KEY="$(evil)"\n'],['transport-good','{"value":4}'],
      ['transport-bad','invalid JSON'],['transport-trailing','{} {}'],['transport-large',' '.repeat(65537)]);
    for(const [name,document] of [['geocode','geocode'],['weather','openmeteo'],['ip','ipwhois']])
      files.push(['phase12-'+name+'.json',JSON.stringify(corpus.cases.find(c=>c.document===document).reply)]);
    return {files,program:''};
  }
  if(file==='test/test-phase11-uid.lisp')return {files,program:''};
  lines.push('(require "/home/nlp/expert/services/init.lisp")');
  for(const name of ['geocode','ipwhois','openmeteo'])lines.push(
    `(define %p11-text (%svc-file-text "/home/nlp/expert/services/documents/${name}.grfon"))`,
    '(define %p11-raw (expert-service-read %p11-text))',
    `(define %p11-${name} (expert-service-resolve %p11-raw))`);
  if(file==='test/test-phase11-documents.lisp') {
    const oracles=JSON.parse(readFileSync(resolve(root,'phase11-oracles.json'),'utf8'));
    files.push(['expected.json',JSON.stringify({'geocode/resolved':oracles.records['geocode/resolved'],
      'ipwhois/resolved':oracles.records['ipwhois/resolved'],schema:oracles.records.schema})],
      ['expected-open.json',JSON.stringify({...oracles.records['openmeteo/resolved'],endpoints:{}})],
      ['bad-services/a.grfon','endpoints:{e:{path:/}}'],
      ['bad-services/z.grfon','unknown:1;endpoints:{e:{path:/}}'],['empty-services/README.txt','no documents']);
    lines.push('(define %p11-expected (json-read (%svc-file-text "/home/expected.json")))',
      '(define %p11-expected-open (json-read (%svc-file-text "/home/expected-open.json")))');
    for(const [name,endpoint] of Object.entries(oracles.records['openmeteo/resolved'].endpoints)) {
      files.push(['endpoint-'+name+'.json',JSON.stringify(endpoint)]);
      lines.push(`(hash-table-set! (%svc-get %p11-expected-open "endpoints") ${quote(name)}
        (json-read (%svc-file-text ${quote('/home/endpoint-'+name+'.json')})))`);
    }
    for(const name of ['geocode','ipwhois','openmeteo'])lines.push(
      `(define %p11-written (expert-service-write %p11-${name}))`,
      '(define %p11-again-raw (expert-service-read %p11-written))',
      `(define %p11-again-${name} (expert-service-resolve %p11-again-raw))`);
  } else {
    for(const c of corpus.cases) {
      files.push([c.id+'.json',JSON.stringify(c)]);
      lines.push(`(define %p11-case-${c.document} (json-read (%svc-file-text ${quote('/home/'+c.id+'.json')})))`);
    }
  }
  if(file==='test/test-phase11-admission.lisp')lines.push('(require "/home/nlp/expert/services/admission.lisp")');
  return {files,program:lines.join('\n')+'\n'};
}
