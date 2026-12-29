// Runs before the module so blocked imports and rejected initialization are visible.
(() => {
  const failure=message=>{
    globalThis.expertStartupError=String(message);
    const status=document.getElementById('status'),output=document.getElementById('output');
    if(status)status.textContent='Startup failed — no acceptance group has passed.';
    if(output)output.textContent=String(message)+'\n'+JSON.stringify({location:location.href,
      crossOriginIsolated:globalThis.crossOriginIsolated,sharedArrayBuffer:typeof SharedArrayBuffer,
      nativeInvoke:typeof globalThis.__TAURI__?.core?.invoke},null,2);
    for(const button of document.querySelectorAll('button'))button.disabled=true;
  };
  globalThis.expertStartupFailure=failure;
  addEventListener('error',event=>failure(event.error?.stack||event.message||
    'Resource failed: '+(event.target?.src||event.target?.href||'unknown')),true);
  addEventListener('unhandledrejection',event=>failure(event.reason?.stack||event.reason));
  addEventListener('securitypolicyviolation',event=>failure('CSP blocked '+event.blockedURI+' under '+event.violatedDirective));
  addEventListener('DOMContentLoaded',()=>{if(globalThis.expertStartupError)failure(globalThis.expertStartupError);});
})();
