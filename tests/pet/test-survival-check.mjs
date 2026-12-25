import assert from 'node:assert/strict';
import {verifyTrial} from './survival-check.mjs';
// Synthetic audit inputs only, never simulation evidence.
const rows=Array.from({length:257},(_,tick)=>({tick,alive:true,hungry:tick<2,exhausted:tick>=3&&tick<5,restGoal:tick>=3&&tick<5,restProof:tick>=3&&tick<5,bed:true,action:tick<2?'eat':tick>=3&&tick<7?'sleep':'wait',start:tick<2?0:tick>=3&&tick<7?3:tick,sequence:tick<2?1:tick>=3&&tick<7?3:tick+1,completed:tick===2?'eat':tick===7?'sleep':'none',doneStart:tick===2?0:tick===7?3:-1,doneSequence:tick===2?1:tick===7?3:-1}));
assert.doesNotThrow(()=>verifyTrial(rows));
for(const [tick,patch] of [[5,{restProof:true}],[6,{restGoal:true}],[6,{sequence:99}],[7,{doneStart:4}],[3,{restProof:false}],[6,{bed:false}],[256,{alive:false}],[2,{hungry:true}],[2,{completed:'none'}],[6,{action:'wait'}],[7,{completed:'none'}],[22,{tick:21}]]) {
 const copy=structuredClone(rows);Object.assign(copy[tick],patch);assert.throws(()=>verifyTrial(copy),JSON.stringify(patch));
}
assert.throws(()=>verifyTrial(rows.slice(0,256)));console.log('Survival audit controls: 14/14');
