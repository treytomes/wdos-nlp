/** Version-1 .kbnb data only. No execution, filesystem access or saved outputs. */
export const LANGUAGE = 'micro-expert-kb';
export const LIMITS = Object.freeze({file:1048576,cells:128,source:65536,total:262144});
export function scalarText(value) {
  if(typeof value!=='string'||/[\u0000]/u.test(value)||!value.isWellFormed())
    throw new Error('Notebook source must be scalar text without NUL');
  return value;
}
function normalize(raw) {
  if(!raw||typeof raw!=='object'||raw.version!==1||!Array.isArray(raw.cells)||
    raw.cells.length>LIMITS.cells)throw new Error('Unsupported notebook version/shape');
  let total=0;
  const cells=raw.cells.map(cell=>{
    if(!cell||!['code','markdown'].includes(cell.kind))throw new Error('Notebook cell kind');
    const language=cell.kind==='markdown'?'markdown':LANGUAGE;
    if(cell.language!==language)throw new Error('Unsupported notebook cell language');
    const source=scalarText(Array.isArray(cell.source)&&cell.source.every(v=>typeof v==='string')
      ?cell.source.join(''):cell.source);
    const size=Buffer.byteLength(source);
    total+=size;
    if(size>LIMITS.source||total>LIMITS.total)throw new Error('Notebook source limit');
    return {kind:cell.kind,language,source};
  });
  return {version:1,cells:cells.length?cells:[{kind:'code',language:LANGUAGE,source:''}]};
}
export function readNotebook(bytes) {
  if(typeof bytes==='string')scalarText(bytes);
  if(Buffer.byteLength(bytes)>LIMITS.file)throw new Error('Notebook file limit');
  const text=typeof bytes==='string'?bytes:new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  if(!text.trim())return normalize({version:1,cells:[]});
  return normalize(JSON.parse(text));
}
export function writeNotebook(cells) {
  const result=Buffer.from(JSON.stringify(normalize({version:1,cells}),null,2)+'\n');
  if(result.length>LIMITS.file)throw new Error('Notebook file limit');
  return result;
}
