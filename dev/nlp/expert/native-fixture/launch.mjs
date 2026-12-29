/** User-run fixture launcher only. No personal app/settings. */
import {spawn} from 'node:child_process';import {createServer} from 'node:http';
import {mkdirSync} from 'node:fs';import {dirname,resolve} from 'node:path';import {fileURLToPath} from 'node:url';
const root=dirname(fileURLToPath(import.meta.url)),profile=resolve(root,'profile');
for(const name of ['home','config','cache','data'])mkdirSync(resolve(profile,name),{recursive:true});
const server=createServer((request,response)=>{
  if(request.url!=='/pending'){response.writeHead(404);response.end();return;}
  console.log('Loopback-only pending request accepted; waiting for native cancellation.');
  response.writeHead(200,{'Content-Type':'application/json'});response.flushHeaders();
  request.on('close',()=>console.log('Loopback-only pending request closed.'));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const env={PATH:'/usr/bin:/bin',HOME:resolve(profile,'home'),XDG_CONFIG_HOME:resolve(profile,'config'),
  XDG_CACHE_HOME:resolve(profile,'cache'),XDG_DATA_HOME:resolve(profile,'data'),JSC_useSharedArrayBuffer:'1',
  EXPERT_ACCEPTANCE_PENDING_URL:`http://127.0.0.1:${server.address().port}/pending`};
for(const name of ['DISPLAY','WAYLAND_DISPLAY','XAUTHORITY','DBUS_SESSION_BUS_ADDRESS','XDG_RUNTIME_DIR','LANG','LC_ALL'])
  if(process.env[name])env[name]=process.env[name];
console.log('Launching only the independently identified Expert acceptance fixture.');
const child=spawn(resolve(root,'target/debug/expert-native-acceptance'),[],{cwd:root,env,stdio:'inherit'});
child.on('error',error=>{console.error(error.message);process.exitCode=1;server.close();});
child.on('close',code=>{server.closeAllConnections();server.close();process.exitCode=code??1;});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child.kill(signal));
