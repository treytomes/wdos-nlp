/** Test-only source instrumentation. Never rewrites the user's source files. */
export function instrumentCoverage(source, filename, readSource, offset=0, {doLoops=false}={}) {
  const parsed=readSource(source);
  if(parsed.error)throw new Error(`${filename}: ${parsed.error.message}`);
  const chars=Array.from(source),lineStarts=[0];
  chars.forEach((char,index)=>{if(char==='\n')lineStarts.push(index+1);});
  function lineAt(index) {
    let low=0,high=lineStarts.length;
    while(low+1<high) {const middle=(low+high)>>1;
      if(lineStarts[middle]<=index)low=middle;else high=middle;}
    return low+1;
  }
  const points=new Map(),edits=[],excluded=[];
  const text=node=>chars.slice(node.start,node.end).join('');
  const children=node=>node.children??[];
  const name=node=>children(node).length?null:text(node);
  function mark(node,ancestorLine) {
    const line=lineAt(node.start);
    if(line===ancestorLine)return line;
    if(!points.has(line))points.set(line,offset+points.size);
    const id=points.get(line);
    edits.push({at:node.start,text:`(begin (%pet-test-coverage-hit! ${id}) `,open:true,end:node.end});
    edits.push({at:node.end,text:')',open:false,start:node.start});
    return line;
  }
  function body(nodes,ancestorLine,procedure=false) {
    // Preserve first string as a genuine procedure documentation string.
    for(let i=0;i<nodes.length;i++)
      if(!(procedure&&i===0&&text(nodes[i]).startsWith('"')))expression(nodes[i],ancestorLine);
  }
  function bindings(node,ancestorLine) {
    for(const binding of children(node)) {
      const parts=children(binding);
      if(parts.length!==2)throw new Error(`${filename}: unsupported binding at line${lineAt(binding.start)}`);
      expression(parts[1],ancestorLine);
    }
  }
  function expression(node,ancestorLine=null) {
    // Reader occurrence children of shorthand quote are the quoted datum, not
    // an ordinary call's operator/arguments. Never instrument inside its data.
    if(text(node).startsWith("'")) {mark(node,ancestorLine);return;}
    if(text(node).startsWith('`'))throw new Error(`${filename}: unsupported quasiquote`);
    if(/^#(?:u8)?\(/u.test(text(node)))throw new Error(`${filename}: unsupported literal vector`);
    const parts=children(node),operator=parts.length?name(parts[0]):null;
    if(parts.length&&text(parts[0]).startsWith('|'))
      throw new Error(`${filename}: unsupported escaped operator`);
    if(operator==='define-record-type') {
      excluded.push({line:lineAt(node.start),endLine:lineAt(node.end-1),
        reason:'generated record declarations/accessors, not directly instrumented'});
      return;
    }
    if(operator==='define') {
      if(children(parts[1]).length)body(parts.slice(2),null,true);
      else expression(parts[2],null);
      return;
    }
    const marked=mark(node,ancestorLine);
    if(!parts.length)return;
    switch(operator) {
      case 'quote': return; // Literal data is not executable source.
      case 'quasiquote':
      case 'define-macro':
      case 'define-syntax':
      case 'parameterize':
      case 'let-values':
      case 'let*-values':
      case 'letrec*':
      case 'let-syntax':
      case 'letrec-syntax':
      case 'define-values':
      case 'define-library':
      case 'case-lambda':
      case 'syntax-case':
      case 'with-syntax':
      case 'cond-expand':
      case 'unquote':
      case 'unquote-splicing':
      case 'library':
      case 'syntax-rules': throw new Error(`${filename}: unsupported ${operator}`);
      case 'do': {
        if(!doLoops)throw new Error(`${filename}: unsupported do`);
        // Only initializer/step, exit expressions and body execute. Never
        // wrap a binding name or turn the termination clause into a call.
        if(parts.length<3||!children(parts[2]).length)throw new Error('unsupported do termination');
        for(const entry of children(parts[1])){
          const binding=children(entry);
          if(binding.length<2||binding.length>3||children(binding[0]).length)throw new Error('unsupported do binding');
          for(const expr of binding.slice(1))expression(expr,marked);
        }
        for(const expr of children(parts[2]))expression(expr,marked);
        body(parts.slice(3),marked);return;
      }
      case 'lambda': body(parts.slice(2),null,true);return;
      case 'let': case 'let*': case 'letrec': {
        const index=children(parts[1]).length||text(parts[1])==='()'?1:2;
        bindings(parts[index],marked);body(parts.slice(index+1),marked);return;
      }
      case 'set!':
        // M1 uses scalar set!, not a generalized place which could hide effects.
        if(children(parts[1]).length)throw new Error(`${filename}: generalized set! needs explicit instrumentation`);
        expression(parts[2],marked);return;
      case 'cond':
        for(const clause of parts.slice(1)) {
          const terms=children(clause);
          if(terms.some(term=>name(term)==='=>'))throw new Error(`${filename}: cond => needs explicit instrumentation`);
          if(name(terms[0])!=='else')expression(terms[0],marked);
          terms.slice(1).forEach(term=>expression(term,marked));
        }
        return;
      case 'case':
        expression(parts[1],marked);
        for(const clause of parts.slice(2))children(clause).slice(1).forEach(term=>expression(term,marked));
        return;
      case 'guard':
        for(const clause of children(parts[1]).slice(1)) {
          const terms=children(clause);
          if(terms.some(term=>name(term)==='=>'))throw new Error(`${filename}: guard => needs explicit instrumentation`);
          if(name(terms[0])!=='else')expression(terms[0],marked);
          terms.slice(1).forEach(term=>expression(term,marked));
        }
        parts.slice(2).forEach(term=>expression(term,marked));return;
      case 'if': case 'begin': case 'when': case 'unless': case 'and': case 'or':
        parts.slice(1).forEach(term=>expression(term,marked));return;
      default:
        // Computed operators are expressions; ordinary identifier operators are
        // already represented by the surrounding call's executable line.
        if(children(parts[0]).length)expression(parts[0],marked);
        parts.slice(1).forEach(term=>expression(term,marked));
    }
  }
  parsed.nodes.forEach(node=>expression(node));
  // Higher source offsets first. At equal offsets close the smaller inner
  // expression before starting an adjacent expression.
  const starts=new Map(),ends=new Map();
  for(const edit of edits) {
    const map=edit.open?starts:ends;
    if(!map.has(edit.at))map.set(edit.at,[]);
    map.get(edit.at).push(edit);
  }
  let transformed='';
  for(let at=0;at<=chars.length;at++) {
    for(const edit of (ends.get(at)??[]).sort((a,b)=>b.start-a.start))transformed+=edit.text;
    for(const edit of (starts.get(at)??[]).sort((a,b)=>b.end-a.end))transformed+=edit.text;
    if(at<chars.length)transformed+=chars[at];
  }
  const check=readSource(transformed);
  if(check.error)throw new Error(`${filename}: instrumentation parse failed: ${check.error.message}`);
  return {source:transformed,points:[...points].map(([line,id])=>({filename,line,id})),excluded};
}
