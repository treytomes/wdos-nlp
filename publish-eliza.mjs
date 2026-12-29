#!/usr/bin/env node
/** Compatibility entry for the original ELIZA invocation. Use publish-app.mjs
 * for new deployments with an explicit app folder and repository. */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lstat } from 'node:fs/promises';
import { publishApp, stageApp } from './publish-app.mjs';

export const PAGES_REPOSITORY = 'treytomes/treytomes.github.io';
const SOURCE = dirname(fileURLToPath(import.meta.url));

export async function stageEliza(site, checkout) {
  for (const path of ['index.html','app.js','application.json','sw.js',
    'assets/wasm/wdos-runtime.wasm','assets/wasm/wdos-compiler.wasm'])
    if (!(await lstat(resolve(site,path)).catch(() => null))?.isFile())
      throw new Error(`Incomplete ELIZA bundle: ${path}`);
  return stageApp(site, checkout, 'eliza');
}

export async function publishEliza({ dryRun = false, wait = false,
  wdos = process.env.WDOS_ROOT || resolve(SOURCE, '../wdos') } = {}) {
  return publishApp({ folder: SOURCE, name: 'eliza', repository: PAGES_REPOSITORY,
    manifest: resolve(wdos, 'docs/applications/eliza.app.json'), wdos, dryRun, wait });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help')
    console.log('Usage: node publish-eliza.mjs [--dry-run] [--wait]\nCompatibility wrapper; use publish-app.mjs --help for arbitrary apps/repositories.');
  else if (args.some(arg => !['--dry-run','--wait'].includes(arg))) {
    console.error('Unknown option. Use --help.'); process.exitCode = 2;
  } else {
    publishEliza({ dryRun: args.includes('--dry-run'), wait: args.includes('--wait') })
      .catch(error => { console.error(`ELIZA publish failed: ${error.message}`); process.exitCode = 1; });
  }
}
