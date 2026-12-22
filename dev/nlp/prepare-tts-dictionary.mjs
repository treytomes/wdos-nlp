/** Explicit pinned data preparation; no eval, personal home or overwrites. */
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,lstatSync,statSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
export const PIN={revision:'74790861f652b15e4ac49015a90074ad62a27690',bytes:3618488,
  sha256:'81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22'};
export const CORE=`a an the i you he she it we they me him her us them my your his its our their
am is are was were be been being have has had do does did will would can could should may might must
and or but if then not no yes to of in on at for from with by as this that these those
here there where who what when why how all some any more most very good bad right wrong
hello world cat dog sip ship read record lead live close wind object present minute use
zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen
sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred
thousand million minus point percent
mister missus ms doctor professor et cetera versus
please thank thanks welcome test speech sound voice text computer program time day
today tomorrow yesterday morning evening night new old big small red blue green black white
hello goodbye hello-world
about after before between under over again together
don't can't won't isn't aren't didn't doesn't it's i'm you're we're they're i'll
a b c d e f g h j k l m n o p q r s t u v w x y z
to have has had will can the a an`.split(/\s+/u).filter(w=>/^[a-z]+(?:'[a-z]+)*$/u.test(w));
export const HOLDOUT=['bake','face','knight','phone','fish','thin','chop','hope','cute','city','queen',
  'thing','rain','boat','snow','cheese','school','wreck','write','gnome','running','boxes','wanted','robotic'];
const kinds=new Map(`AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW`.split(' ').map(p=>[p,true]));
const consonants=new Set('B CH D DH F G HH JH K L M N NG P R S SH T TH V W Y Z ZH'.split(' '));
export const hash=b=>createHash('sha256').update(b).digest('hex');
export function bucket(word){let n=0;for(const c of word)n=(33*n+c.charCodeAt(0))%256;return n;}
export function parseSource(bytes){
  if(bytes.length!==PIN.bytes || hash(bytes)!==PIN.sha256)throw Error('CMUdict pinned bytes/SHA mismatch');
  const words=new Map();let skipped=0;
  for(const raw of new TextDecoder('utf-8',{fatal:true}).decode(bytes).trimEnd().split('\n')){
    const line=raw.replace(/\s+#.*$/u,''),parts=line.trim().split(/\s+/u);
    const key=parts.shift().replace(/\(\d+\)$/u,'');
    if(!/^[a-z]+(?:'[a-z]+)*$/u.test(key)||key.length>64){skipped++;continue;}
    if(parts.length<1||parts.length>64)throw Error(`CMUdict phone budget: ${key}`);
    for(const p of parts){
      const m=/^([A-Z]+)([012]?)$/u.exec(p);
      if(!m || (kinds.has(m[1])?!m[2]:!consonants.has(m[1])||m[2]))throw Error(`CMUdict phone: ${p}`);
    }
    const values=words.get(key)??[];values.push(parts);words.set(key,values);
    if(values.length>16)throw Error(`CMUdict variants: ${key}`);
  }
  return {words,skipped};
}
export function coreSource(words){
  const selected=[...new Set(CORE)].sort();
  for(const word of selected)if(!words.has(word))throw Error(`missing core word ${word}`);
  return ';;; Generated from pinned CMUdict; see sources.json and CMUDICT-LICENSE.txt.\n'+
    ';;; Quoted validated data only. Never eval raw dictionary text.\n(define %tts-cmudict-core\n  \'(\n'+
    selected.map(w=>'    ('+JSON.stringify(w)+' '+words.get(w).map(v=>'('+v.map(p=>JSON.stringify(p)).join(' ')+')').join(' ')+')').join('\n')+
    '\n  ))\n';
}
export function shardText(words,index){
  const rows=[...words].filter(([w])=>bucket(w)===index).sort(([a],[b])=>a<b?-1:a>b?1:0);
  if(rows.length>1024)throw Error('shard word budget');
  const text=`TTS-CMUDICT-1\t${index.toString(16).padStart(2,'0')}\n`+
    rows.map(([w,v])=>w+'\t'+v.map(p=>p.join(' ')).join('|')+'\n').join('');
  if(Buffer.byteLength(text)>65536)throw Error('shard byte budget');
  return text;
}
function fresh(path){
  try{lstatSync(path);throw Error(`output exists: ${path}`);}catch(e){if(e.code!=='ENOENT')throw e;}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),options={};
  while(args.length){const key=args.shift();if(key==='--fetch')options.fetch=true;
    else if(key==='--sample'){if(!args.length)throw Error('missing sample word');options.sample=args.shift();}
    else if(['--source','--core','--heldout','--full','--shard'].includes(key)){if(!args.length)throw Error('missing path');options[key.slice(2)]=resolve(args.shift());}
    else throw Error(`unknown option ${key}`);}
  if(!!options.fetch===!!options.source)throw Error('choose --fetch or --source FILE');
  if(!options.core&&!options.full&&!options.heldout&&!options.shard)throw Error('select a fresh output');
  if(!!options.shard!==!!options.sample)throw Error('--shard FILE requires --sample WORD');
  for(const path of [options.core,options.full,options.heldout,options.shard].filter(Boolean))fresh(path);
  let bytes;
  if(options.fetch){
    const r=await fetch(`https://raw.githubusercontent.com/cmusphinx/cmudict/${PIN.revision}/cmudict.dict`);
    if(!r.ok)throw Error(`CMUdict HTTP ${r.status}`);
    const length=Number(r.headers.get('content-length')??0);if(length>8*1024*1024)throw Error('source size');
    if(!r.body)throw Error('empty source');
    const reader=r.body.getReader(),parts=[];let size=0;
    try{
      for(;;){const {value,done}=await reader.read();if(done)break;
        size+=value.length;if(size>PIN.bytes){await reader.cancel();throw Error('source size');}
        parts.push(Buffer.from(value));}
    }finally{reader.releaseLock();}
    bytes=Buffer.concat(parts,size);
  }else{
    const info=statSync(options.source);if(!info.isFile()||info.size!==PIN.bytes)throw Error('source size/kind');
    bytes=readFileSync(options.source);
  }
  const {words,skipped}=parseSource(bytes);
  if(options.shard){
    if(!words.has(options.sample))throw Error('unknown sample word');
    writeFileSync(options.shard,shardText(words,bucket(options.sample)),{flag:'wx'});
  }
  if(options.core)writeFileSync(options.core,coreSource(words),{flag:'wx'});
  if(options.heldout){
    const core=new Set(CORE);
    for(const word of HOLDOUT)if(core.has(word)||!words.has(word))throw Error('invalid heldout selection');
    writeFileSync(options.heldout,JSON.stringify({revision:PIN.revision,words:HOLDOUT.map(word=>({word,variants:words.get(word)}))},null,2)+'\n',{flag:'wx'});
  }
  if(options.full){
    mkdirSync(options.full);
    const files=[];
    for(let i=0;i<256;i++){
      const name=i.toString(16).padStart(2,'0')+'.txt',text=shardText(words,i);
      writeFileSync(resolve(options.full,name),text,{flag:'wx'});
      files.push({name,bytes:Buffer.byteLength(text),sha256:hash(text)});
    }
    const license=readFileSync(resolve(dirname(fileURLToPath(import.meta.url)),'../../nlp/tts/CMUDICT-LICENSE.txt'));
    writeFileSync(resolve(options.full,'LICENSE.txt'),license,{flag:'wx'});
    writeFileSync(resolve(options.full,'manifest.json'),JSON.stringify({pin:PIN,words:words.size,skippedRows:skipped,
      policy:"ASCII letters with internal apostrophes, <=64 chars; <=16 variants of <=64 phones",files},null,2)+'\n',{flag:'wx'});
  }
  console.log(JSON.stringify({words:words.size,skippedRows:skipped,core:[...new Set(CORE)].length,outputs:options},null,2));
}
