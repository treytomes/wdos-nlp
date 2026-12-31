import assert from 'node:assert/strict';
import {summarize} from './coverage-summary.mjs';

export function measurementPlan(scope) {
  assert.ok(scope==='layout' || scope==='full','explicit layout or full scope required');
  return [['reference','isolated'],['reference','grouped'],['compiled','grouped'],['compiled','isolated']]
    .map(([vm,mode])=>({vm,mode,starts:mode==='isolated' ? (scope==='full'?97:4) : (scope==='full'?57:1)}));
}

export function validateCheckout(scope, expected, head, status) {
  measurementPlan(scope);
  assert.match(expected,/^[a-f0-9]{40}$/u);
  assert.equal(head,expected,'checkout revision changed');
  if(scope==='full') assert.equal(status,'','full measurements require a clean checkout');
}

// Build CLI-style merged evidence outside the timed processes. The comparator
// independently checks the flags against the individual fixture hit vectors.
export function mergeReports(reference,compiled) {
  assert.deepEqual([reference.vm,compiled.vm],['reference','compiled']);
  const ids=new Set(), results=[];
  for(const {points,...rest} of [reference,compiled]) {
    assert.ok(!Object.hasOwn(rest,'focusedSuite'));
    assert.deepEqual(points.map(({covered,...p})=>p),reference.points.map(({covered,...p})=>p));
    for(const p of points) if(p.covered) ids.add(p.id);
    results.push(rest);
  }
  const {covered,total,percent,groups}=summarize(reference.points,ids);
  return {metric:reference.metric,covered,total,percent,groups,results};
}
