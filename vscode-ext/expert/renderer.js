// VS Code notebook renderer. Never innerHTML/eval or remote resource rendering.
export function activate(context) {
  const pending=new Map();
  const element=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
  const svgTags=new Set(['svg','g','defs','marker','path','rect','circle','ellipse','line','polyline','polygon','text','tspan','title','desc','metadata']);
  const svgAttrs=new Set(['id','xmlns','width','height','viewBox','x','y','x1','y1','x2','y2','cx','cy','r','rx','ry','d','points',
    'fill','stroke','stroke-width','stroke-dasharray','stroke-linecap','stroke-linejoin','opacity','fill-opacity','stroke-opacity',
    'transform','text-anchor','dominant-baseline','font-size','font-family','font-weight','marker-end','marker-start',
    'markerWidth','markerHeight','refX','refY','orient','markerUnits','preserveAspectRatio']);
  function safeSvg(text) {
    if(typeof text!=='string'||text.length>1048576)throw new Error('Diagram limit');
    if(/<!DOCTYPE|<!ENTITY|<\?/iu.test(text))throw new Error('Diagram declarations refused');
    const parsed=new DOMParser().parseFromString(text,'image/svg+xml');
    if(parsed.querySelector('parsererror')||parsed.documentElement.localName!=='svg')throw new Error('Diagram shape');
    let nodes=0;const ids=new Set(),refs=[];
    for(const node of [parsed.documentElement,...parsed.documentElement.querySelectorAll('*')]) {
      if(++nodes>8192||node.namespaceURI!=='http://www.w3.org/2000/svg'||!svgTags.has(node.localName))
        throw new Error('Unsupported diagram element');
      // Expert embeds escaped graph data, never markup, in SVG metadata.
      if(node.localName==='metadata'&&node.children.length!==0)
        throw new Error('Diagram metadata markup refused');
      for(const attr of [...node.attributes]) {
        if(!svgAttrs.has(attr.name)||attr.value.length>65536)throw new Error('Unsupported diagram attribute');
        // CSS escapes can spell url without matching a literal URL check.
        if(attr.value.includes('\\')||attr.value.includes('/*'))throw new Error('Escaped diagram attribute');
        if(/url\s*\(/iu.test(attr.value)&&!/^url\(#[A-Za-z0-9_-]+\)$/u.test(attr.value))throw new Error('External diagram resource');
        if(/javascript:|https?:|data:|file:/iu.test(attr.value)&&attr.name!=='xmlns')throw new Error('External diagram resource');
        if(attr.name==='xmlns'&&attr.value!=='http://www.w3.org/2000/svg')throw new Error('Diagram namespace');
        if(attr.name==='id') {
          if(!/^[A-Za-z0-9_-]+$/u.test(attr.value)||ids.has(attr.value))throw new Error('Diagram identity');
          ids.add(attr.value);
        }
        if(/^url\(#/u.test(attr.value))refs.push(attr.value.slice(5,-1));
      }
    }
    if(refs.some(id=>!ids.has(id)))throw new Error('Nonlocal diagram reference');
    // Processing instructions/doctype never cross into the rendered tree.
    return document.importNode(parsed.documentElement,true);
  }
  return {
    renderOutputItem(item,target) {
      pending.get(item.id)?.();pending.delete(item.id);
      target.replaceChildren();let data;
      try {
        const text=item.text();
        if(typeof text!=='string'||text.length>8388608)throw new Error('Output limit');
        data=JSON.parse(text);
        if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('Output shape');
      } catch {target.append(element('pre','Invalid Expert output.'));return;}
      if(item.mime==='application/vnd.wdos.expert.svg+json') {
        try {target.append(safeSvg(data.text));}
        catch {target.append(element('pre','Diagram refused: unsupported or unsafe SVG.'));}
        return;
      }
      if(item.mime!=='application/vnd.wdos.expert.ask+json'||typeof data.nonce!=='string'||
        typeof data.id!=='string'||typeof data.prompt!=='string'||typeof data.why!=='string')return;
      if(!data.nonce||data.nonce.length>128||!data.id||data.id.length>128||
        data.prompt.length>65536||data.why.length>65536||
        [data.nonce,data.id,data.prompt,data.why].some(text=>!text.isWellFormed()||text.includes('\0'))) {
        target.append(element('pre','Invalid Expert ask.'));return;
      }
      const box=element('section'),label=element('label',data.prompt),why=element('pre',data.why);
      const input=element('input');input.type='text';input.maxLength=4096;input.setAttribute('aria-label','Expert answer');
      const answer=element('button','Answer'),skip=element('button','Skip');label.append(input);box.append(why,label,answer,skip);target.append(box);
      const dispose=()=>{answer.disabled=true;skip.disabled=true;input.disabled=true;};
      const submit=value=>{
        if(pending.get(item.id)!==dispose)return;
        pending.delete(item.id);dispose();
        context.postMessage({type:'answer',id:data.id,nonce:data.nonce,value});
      };
      pending.set(item.id,dispose);
      answer.onclick=()=>submit(input.value);skip.onclick=()=>submit(null);
      input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();submit(input.value);}};
    },
    disposeOutputItem(id) {
      if(id===undefined){for(const dispose of pending.values())dispose();pending.clear();}
      else {pending.get(id)?.();pending.delete(id);}
    }
  };
}
