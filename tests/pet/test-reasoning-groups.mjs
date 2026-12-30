import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {reasoningGroups, verifyGroup} from './reasoning-groups.mjs';
import assert from 'node:assert/strict';
const expected=Object.freeze([Object.freeze({name:'one-a',checks:2}),Object.freeze({name:'two',checks:1})]);
const a='PASS  one-a: (a)',b='PASS  two: (b: 42)',c='CLEAN one-a',d='CLEAN two',r='== RESULT: 3/3 checks passed ==',p='"/home/tests/pet/test-reasoning.lisp"';
const lines=[a,a,c,b,d,r];let n=0;
for(const s of [lines.join('\n'),[...lines,p,'> '].join('\r\n'),'>   '+lines.join('  \n\n  ')+'\n> ',lines.map(x=>'> '+x).join('\n')]){assert.deepEqual(verifyGroup(s,expected),[a,a,b]);n++;}
for(const bad of [
  [],
  ...lines.map((_,i)=>lines.filter((x,j)=>i!==j)),
  ...lines.map((x,i)=>[...lines.slice(0,i),x,...lines.slice(i)]),
  [a,c,b,b,d,r],[b,d,a,a,c,r],[p,...lines],
  [...lines,p,p],
  [...lines,'error: x'],
  [...lines,'warning: x'],['FAIL  x',...lines],['> > '+a,...lines.slice(1)],['PASS one-a: x',...lines.slice(1)],['PASS  one-a: ',...lines.slice(1)],
  [...lines.slice(0,-1),r.replace('3/3','03/03')],
  [...lines.slice(0,-1),r.replace('3/3','3/4')],
  [...lines.slice(0,-1),r.replace('3/3','4/4')]
]) {
  assert.throws(() => verifyGroup(bad.join('\n'), expected));
  n++;
}
console.log(n,'cases passed');

const root = resolve(process.env.WDOS_ROOT ?? resolve(import.meta.dirname, '../../../wdos'));
const {readSource} = await import(pathToFileURL(resolve(root, 'src/cog/reader.js')).href);
const source = readFileSync(new URL('./test-reasoning.lisp', import.meta.url), 'utf8');
const groups = reasoningGroups(source, readSource);
assert.deepEqual(groups.map(g => g.expected.length), [4,4,4,4,1,1,1,1,1]);
const names = [...source.matchAll(/^\(define-test (\S+)/gmu)].map(m => m[1]);
assert.deepEqual(groups.flatMap(g => g.expected.map(e => e.name)), names);
for (const {fixture, expected} of groups) {
  assert.equal(readSource(fixture).error, null);
  assert.deepEqual([...fixture.matchAll(/^\(define-test (\S+)/gmu)].map(m => m[1]),
    expected.flatMap(e => [e.name, 'cleanup-' + e.name]));
}
for (const changed of [source.replace('entry-provenance', 'unknown'),
  source.replace('emergency-inclusive', 'entry-provenance'), source.slice(0,source.indexOf('(define-test stale-affordance')),
  source.replace('(check ', '(check-true '),source+'\n(define-test extra (check 1 1))',source+'('])
  assert.throws(() => reasoningGroups(changed, readSource));
console.log('Fixture inventory, cleanup placement and failure controls passed');
