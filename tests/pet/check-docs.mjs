/** Finite documentation checks, not physical acceptance or a runtime substitute. */
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const files=['pet/README.md','pet/ROADMAP.md','tests/pet/README.md',
  ...readdirSync(resolve(root,'docs/pet')).filter(name=>name.endsWith('.md')).map(name=>'docs/pet/'+name)];
let links=0;
for(const file of files) {
  const path=resolve(root,file),text=readFileSync(path,'utf8');
  for(const [,target] of text.matchAll(/\]\(([^)]+)\)/gu)) {
    if(target.includes('://')||target.startsWith('#'))continue;
    assert.ok(existsSync(resolve(dirname(path),target.split('#')[0])),`${file}: ${target}`);
    links++;
  }
}
const guide=readFileSync(resolve(root,'docs/pet/04-model-and-instances.md'),'utf8');
for(const name of ['pet-model?','pet-generate','pet-model-state','pet-physiology-step',
  'pet-exploration-choice','pet-level-hysteresis','pet-instance-open','pet-instance-model',
  'pet-instance-domain','pet-instance-replace-component!','pet-instance-reconcile!',
  'pet-instance-reasoning','pet-instance-close!','call-with-pet-instance']) {
  assert.ok(guide.includes(name),`missing M1 API ${name}`);
}
for(const kind of ['schema','rules','facts']) {
  const text=readFileSync(resolve(root,`pet/domain/v1/${kind}.kb`),'utf8');
  assert.match(text,/^\/\/ /mu,'template commentary required');
}
console.log(`Pet documentation: ${links} local links, 14 M1 APIs and three commented templates verified`);
const simulation=readFileSync(resolve(root,'docs/pet/05-simulation.md'),'utf8');
for(const [module,apis] of Object.entries({world:['pet-world-create','pet-world-state','pet-world-path'],
  simulation:['pet-simulation-open','pet-simulation-step!','pet-simulation-state','pet-simulation-close!','call-with-pet-simulation']})) {
  const source=readFileSync(resolve(root,`pet/${module}.lisp`),'utf8');
  for(const api of apis){assert.ok(source.includes(`(define (${api} `),api);assert.ok(simulation.includes(api),api);}
}
console.log('Pet M2: 8 documented public APIs matched to source');
