/** Independent vectors from pinned micro-expert code and an existing MiniScript 2 binary. */
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const project = resolve(here, '../../..');
const source = resolve(process.env.MICRO_EXPERT_ROOT ?? resolve(project,'../micro-expert'));
const executable = resolve(process.env.MINISCRIPT_EXE_PATH ??
  resolve(source,'3rd-party/miniscript-linux/miniscript'));
const revision = '274dda965bd1fdadc7274c6241abef9d8d3267a8';
assert.ok(process.argv.slice(2).every(arg=>arg==='--write') && process.argv.length<=3,
  'usage: capture-g4-reference.mjs [--write]');
const output = mkdtempSync('/tmp/opencode/expert-g4-reference-');
const stage = resolve(output,'stage'); mkdirSync(stage);
const hash = bytes=>createHash('sha256').update(bytes).digest('hex');
const inputsBytes = readFileSync(resolve(here,'g4-inputs.json'));
const inputs = JSON.parse(inputsBytes);
assert.equal(inputs.length,40); assert.equal(new Set(inputs.map(x=>x.id)).size,40);
const sourceHashes = {};
for (const name of ['triples.ms','temporal.ms']) {
  const result=spawnSync('git',['-C',source,'show',`${revision}:src/${name}`],{maxBuffer:4*1024*1024});
  assert.equal(result.status,0,String(result.stderr));
  writeFileSync(resolve(stage,name),result.stdout); sourceHashes[name]=hash(result.stdout);
}
// No launcher/.env, service registry or personal startup. Import search stays in
// the private stage and the installed interpreter's standard-library directory.
const env={PATH:process.env.PATH, HOME:output, NO_COLOR:'1',
  MS_IMPORT_PATH:stage+':'+resolve(dirname(executable),'lib')};
const version=spawnSync(executable,['--version'],{cwd:stage,env,encoding:'utf8',timeout:5000});
assert.equal(version.status,0); assert.equal(version.stderr,''); assert.match(version.stdout,/MiniScript 2/u);
const driver=`import "triples"
t = globals["triples"]
term = t.termOf(expression)
answer = t.evaluate(term, {})
if answer == null then
  print "G4 NOVALUE"
else
  value = answer.value
  if value != value then
    print "G4 NAN"
  else if str(value) == "Inf" or str(value) == "-Inf" then
    print "G4 SPECIAL " + str(value)
  else if value == 0 then
    print "G4 BINARY 0 0"
  else
    sign = 1
    if value < 0 then sign = -1
    scaled = abs(value)
    exponent = 0
    steps = 0
    while scaled >= 2 and steps < 2048
      scaled = scaled / 2
      exponent = exponent + 1
      steps = steps + 1
    end while
    while scaled < 1 and steps < 2048
      scaled = scaled * 2
      exponent = exponent - 1
      steps = steps + 1
    end while
    if steps >= 2048 then
      print "G4 ENCODING-FAILURE"
    else
      mantissa = sign * scaled * 4503599627370496
      if str(mantissa).val != mantissa or mantissa * (2 ^ (exponent - 52)) != value then
        print "G4 ENCODING-FAILURE"
      else
        print "G4 BINARY " + str(mantissa) + " " + str(exponent - 52)
      end if
    end if
  end if
end if
print "G4 END"
`;
const records=[];
for (const input of inputs) {
  const program='expression = "'+input.expression.replaceAll('"','""')+'"\n'+driver;
  writeFileSync(resolve(stage,'capture.ms'),program);
  const result=spawnSync(executable,[resolve(stage,'capture.ms')],{
    cwd:stage,env,input:'',encoding:'utf8',timeout:5000,maxBuffer:65536,
  });
  writeFileSync(resolve(output,input.id+'.stdout'),result.stdout??'');
  writeFileSync(resolve(output,input.id+'.stderr'),result.stderr??'');
  assert.ifError(result.error);
  assert.equal(result.status,0,input.id+': '+result.stderr);
  assert.equal(result.stderr,'',input.id);
  assert.match(result.stdout,/G4 END\n$/u,input.id+': missing completion (exit zero is insufficient)');
  let outcome;
  const binary=result.stdout.match(/^G4 BINARY (-?\d+) (-?\d+)\nG4 END\n$/u);
  if(binary) {
    const mantissa=BigInt(binary[1]),exponent=Number(binary[2]);
    assert.ok(mantissa===0n || (abs(mantissa)>=2n**52n && abs(mantissa)<2n**53n),input.id);
    outcome={kind:'finite',mantissa:binary[1],exponent};
  } else if(result.stdout==='G4 NOVALUE\nG4 END\n') outcome={kind:'no-value'};
  else if(result.stdout==='G4 NAN\nG4 END\n') outcome={kind:'nan'};
  else if(/^G4 SPECIAL -?Inf\nG4 END\n$/u.test(result.stdout))
    outcome={kind:'infinity',negative:result.stdout.includes('-Inf')};
  else throw new Error(input.id+': unexpected output '+result.stdout);
  records.push({...input,outcome,stdoutSha256:hash(result.stdout)});
  console.log(`${input.id}: ${JSON.stringify(outcome)}`);
}
function abs(x) {return x<0n?-x:x;}
const evidence={capturedOn:new Date().toISOString(),sourceRevision:revision,sourceHashes,
  executable,executableSha256:hash(readFileSync(executable)),version:version.stdout.trim(),
  inputsSha256:hash(inputsBytes),driverSha256:hash(driver),captures:output,
  encoding:'finite result = signed integer mantissa * 2^exponent; mantissa string parse and reconstructed value checked in MiniScript; signed zero normalized; 2^52 scaling avoids six-decimal print loss',
  isolation:'Pinned two-module stage, explicit import path, EOF stdin, no .env/services/credentials/bootstrap; 5s/64KiB per vector',
  records};
writeFileSync(resolve(output,'reference.json'),JSON.stringify(evidence,null,2)+'\n');
if(process.argv.includes('--write')) copyFileSync(resolve(output,'reference.json'),resolve(here,'g4-reference.json'));
console.log(`Captured ${records.length} independent vectors at ${output}`);
