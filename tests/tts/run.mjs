/** One sequential command; preserves failures and keeps the benchmark opt-in. */
import './layout-checks.mjs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
for(const name of ['run-tts-tests.mjs','run-tts-prosody-tests.mjs','run-tts-noise-tests.mjs','run-tts-api-tests.mjs'])
  execFileSync(process.execPath,[fileURLToPath(new URL(name,import.meta.url))],{stdio:'inherit'});
