/** Audit only emitted observations. No host-side physiology or decisions. */
export function verifyTrial(rows) {
  if(rows.length!==257 || rows.some((r,i)=>r.tick!==i || r.alive!==true))
    throw Error('expected 257 consecutive live observations, including tick zero');
  function completed(r,kind,duration) {
    if(r.completed!==kind || r.tick<duration || r.doneStart!==r.tick-duration || r.doneSequence<1)return false;
    return rows.slice(r.doneStart,r.tick).every(p=>p.action===kind && p.start===r.doneStart && p.sequence===r.doneSequence);
  }
  const meal=rows.find(r=>completed(r,'eat',2) && rows[r.doneStart].hungry && !r.hungry);
  if(!meal)throw Error('no supported two-tick meal clearing hunger');
  for(const end of rows) {
    if(!completed(end,'sleep',4))continue;
    const span=rows.slice(end.doneStart,end.tick+1),first=span[0];
    if(!span.every(p=>p.bed) || !first.exhausted || !first.restGoal || !first.restProof)continue;
    const i=span.findIndex(p=>!p.exhausted);
    if(i<1 || i>3 || !span.slice(i).every(p=>!p.exhausted && !p.restGoal && !p.restProof))continue;
    return {feedTick:meal.tick,sleepTick:end.tick,clearTick:span[i].tick};
  }
  throw Error('no four-tick legal sleep with supported start and ordinary early clearance');
}

export function readTrial(text) {
  if(/error:|FAIL\s|unexpected error|warning:/u.test(text)||!text.includes('PET_CLOSED #t'))
    throw Error('VM error or missing close');
  const trace=[],rows=[];
  for(const m of text.matchAll(/PET_TICK \(([^()\n]+)\) (\([^\n]+\))\r?\n/gu)) {
    const fields=m[1].split(' ');
    if(fields.length!==13 || !fields.slice(1,7).every(x=>['#t','#f'].includes(x)))throw Error('tick shape');
    const [tick,alive,hungry,exhausted,restGoal,restProof,bed,action,start,sequence,completed,doneStart,doneSequence]=
      fields.map((x,i)=>i===7||i===10?x:i>0&&i<7?x==='#t':Number(x));
    rows.push({tick,alive,hungry,exhausted,restGoal,restProof,bed,action,start,sequence,completed,doneStart,doneSequence});
    trace.push(m[0]);
  }
  if((text.match(/PET_TICK /g)??[]).length!==257)throw Error('missing or extra tick markers');
  return {trace:trace.join(''),result:verifyTrial(rows)};
}
