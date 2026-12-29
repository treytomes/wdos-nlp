/** Prepare, never launch, an independently identified local native acceptance app. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync,lstatSync,copyFileSync,cpSync} from 'node:fs';
import {resolve,dirname,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {randomBytes} from 'node:crypto';
import {project,hash} from './phase7-common.mjs';
import {runtimeManifest,runtimeInputs} from './runtime-inputs.mjs';
const args=process.argv.slice(2),selected={};
for(let i=0;i<args.length;i+=2){assert.ok(['--runtime','--wdos-source','--out'].includes(args[i])&&args[i+1]&&!selected[args[i]]);selected[args[i]]=args[i+1];}
for(const name of ['--runtime','--wdos-source','--out'])assert.ok(isAbsolute(selected[name]??''),'Explicit absolute paths required');
const runtime=resolve(selected['--runtime']),wdos=resolve(selected['--wdos-source']),out=resolve(selected['--out']);
assert.ok(!existsSync(out),'Existing output refused');const snapshot=runtimeManifest(runtime);assert.ok(snapshot,'Frozen runtime manifest required');
const runtimeBefore=runtimeInputs(runtime),token=randomBytes(6).toString('hex'),identifier=`io.github.treytomes.expertacceptance.${token}`;
mkdirSync(out);mkdirSync(resolve(out,'site'));
const inputs={};
function source(path){const bytes=readFileSync(path);inputs[path]=hash(bytes);return bytes.toString('utf8');}
function write(path,text){mkdirSync(dirname(resolve(out,path)),{recursive:true});writeFileSync(resolve(out,path),text,{flag:'wx'});}
function between(text,start,end){const a=text.indexOf(start),b=text.indexOf(end,a+start.length);assert.ok(a>=0&&b>a,'Native source seam changed');return text.slice(a,b);}
const templates=resolve(project,'dev/nlp/expert/native-fixture');
for(const name of ['index.html','app.js','startup.js','style.css'])write('site/'+name,source(resolve(templates,name)));
write('launch.mjs',source(resolve(templates,'launch.mjs')));
for(const name of Object.keys(snapshot.files)) {
  assert.ok(!isAbsolute(name)&&!name.split('/').some(p=>p==='..'));
  const bytes=readFileSync(resolve(runtime,name));assert.equal(hash(bytes),snapshot.files[name]);write('site/wdos/'+name,bytes);
}
const {COG_LIBRARY}=await import(pathToFileURL(resolve(runtime,'src/cog/kernel.js')).href);
const sources=COG_LIBRARY.map(path=>['/'+path,source(resolve(runtime,path))]);
function expertTree(dir,virtual){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
    assert.ok(!entry.isSymbolicLink(),'Expert source symlink refused');
    if(entry.name.startsWith('.')||entry.name==='editor')continue;
    const path=resolve(dir,entry.name),target=virtual+'/'+entry.name;
    if(entry.isDirectory())expertTree(path,target);
    else if(/\.(lisp|grfon|json|kb)$/u.test(entry.name))sources.push([target,source(path)]);
  }
}
expertTree(resolve(project,'nlp/expert'),'/home/nlp/expert');
assert.ok(sources.length<=1024&&sources.reduce((n,[,t])=>n+Buffer.byteLength(t),0)<=33554432);
for(const name of ['native-host.mjs','controller.mjs','file.mjs'])write('site/expert/notebook/'+name,source(resolve(project,'nlp/expert/notebook',name)));
const day=new Date().toISOString().slice(0,10);
write('site/sources.json',JSON.stringify({sources,day,manifest:{identifier,runtimeSha256:hash(readFileSync(resolve(runtime,'runtime-snapshot.json'))),sourcesSha256:hash(JSON.stringify(sources))}}));
const rust=source(resolve(wdos,'src-tauri/src/lib.rs'));
const definitions=between(rust,'/// A request\'s headers:','/// Why a filesystem command failed');
let transport=between(rust,'/// The URL a request may reach:','/// Run `work`,');
transport=transport.replace('async fn http_stream_no_redirect(','async fn production_http_stream_no_redirect(')
  .replace('fn http_cancel(','fn production_http_cancel(');
const main=source(resolve(wdos,'src-tauri/src/main.rs'));
const platform=between(main,'#[cfg(target_os = "linux")]\nfn ensure_xsettings_schema','fn main()')
  .replace('.join("wdos-gschemas")',`.join("expert-acceptance-${token}-gschemas")`);
write('native/src/main.rs','use std::collections::HashMap;\nuse std::sync::{Arc,Mutex};\nuse std::time::Duration;\nuse tokio::sync::Notify;\nuse serde::{Deserialize,Serialize};\nuse tauri::{State,Emitter};\nuse tauri::ipc::{Channel,InvokeResponseBody};\nmod http_redirect;\n'+definitions+transport+platform+source(resolve(templates,'host.rs')));
write('native/src/http_redirect.rs',source(resolve(wdos,'src-tauri/src/http_redirect.rs')));
cpSync(resolve(wdos,'src-tauri/linux'),resolve(out,'native/linux'),{recursive:true,filter:path=>{assert.ok(!lstatSync(path).isSymbolicLink());return true;}});
write('native/build.rs',`fn main() {
 let out=std::env::var("OUT_DIR").unwrap();
 assert!(std::process::Command::new("glib-compile-schemas").arg("--targetdir").arg(&out).arg("linux").status().unwrap().success());
 tauri_build::try_build(tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(&["fixture_arm","fixture_state","http_stream_no_redirect","http_cancel"]))).expect("Isolated tauri build refused");
}\n`);
write('native/Cargo.toml',`[package]\nname="expert-native-acceptance"\nversion="0.1.0"\nedition="2021"\n[build-dependencies]\ntauri-build={version="2",features=[]}\n[dependencies]\ntauri={version="2",features=[]}\nserde={version="1",features=["derive"]}\nserde_json="1"\nreqwest={version="0.12",default-features=false,features=["native-tls"]}\ntokio={version="1",features=["macros","sync","time","rt"]}\n[features]\ndefault=["custom-protocol"]\ncustom-protocol=["tauri/custom-protocol"]\n`);
copyFileSync(resolve(wdos,'src-tauri/Cargo.lock'),resolve(out,'native/Cargo.lock'));
mkdirSync(resolve(out,'native/icons'));copyFileSync(resolve(wdos,'src-tauri/icons/32x32.png'),resolve(out,'native/icons/icon.png'));
write('native/tauri.conf.json',JSON.stringify({$schema:'https://schema.tauri.app/config/2',productName:'Expert acceptance '+token,version:'0.1.0',identifier,
  build:{frontendDist:'../site'},app:{withGlobalTauri:true,windows:[],security:{csp:{'default-src':"'self'",'script-src':"'self' 'wasm-unsafe-eval'",'style-src':"'self'",'connect-src':"'self' ipc: http://ipc.localhost",'worker-src':"'self'",'object-src':"'none'",'base-uri':"'none'"},headers:{'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}}},bundle:{active:false,icon:['icons/icon.png']}},null,2));
write('native/capabilities/acceptance.json',JSON.stringify({identifier:'acceptance',description:'Independent test window: four bounded fixture/network commands only.',windows:['expert-acceptance'],permissions:['core:default','allow-fixture-arm','allow-fixture-state','allow-http-stream-no-redirect','allow-http-cancel']},null,2));
for(const [path,sha] of Object.entries(inputs))assert.equal(hash(readFileSync(path)),sha,'Input changed during preparation');
assert.deepEqual(runtimeInputs(runtime),runtimeBefore);
write('preparation.json',JSON.stringify({identifier,day,inputs,runtime,wdosSource:wdos,sourceCount:sources.length,
  publicNetwork:'One HTTPS Paris geocoding request only, explicitly armed by group2; no credentials or IP lookup.',
  pendingNetwork:'Group5 rewrites the validated request to a launcher-selected loopback-only pending endpoint.',
  scope:'Prepared independently identified app/profile, production native factory/worker and copied production HTTP helpers plus restrictive fixture gate. Not launched, no HTTP issued, no physical certification.'},null,2)+'\n');
console.log(`Prepared isolated native fixture: ${out}; ${sources.length} copied VM sources; identifier ${identifier}. Not launched.`);
