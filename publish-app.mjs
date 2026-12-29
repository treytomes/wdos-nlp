#!/usr/bin/env node
/** Publish one static app using a fresh clone, never a user's Pages checkout. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, lstat, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const MARKER = '.wdos-app-publish.json';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const exists = async path => {
  try { return await lstat(path); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
};
const safePath = path => {
  if (typeof path !== 'string' || !path || path.length > 4096 ||
      /[\u0000-\u001f\u007f\\]/u.test(path) ||
      path.split('/').some(part => !part || part.startsWith('.')))
    throw new Error(`Unsafe publication path: ${path}`);
  return path;
};

/** A display name becomes one safe, lowercase URL component. */
export function appSlug(value) {
  if (typeof value !== 'string' || !value.trim() || /[/\\\u0000-\u001f\u007f]/u.test(value))
    throw new Error('App name must be a nonempty name, not a path');
  const slug = value.trim().toLowerCase().replace(/\s+/gu, '-');
  if (!/^[a-z0-9][a-z0-9_-]{0,79}$/u.test(slug))
    throw new Error('App name must use letters, digits, spaces, hyphens or underscores (at most80 characters)');
  return slug;
}

export function repositoryName(value) {
  if (typeof value !== 'string' ||
      !/^[a-z0-9][a-z0-9-]*\/[a-z0-9_][a-z0-9_.-]*$/iu.test(value) ||
      value.includes('..') || value.endsWith('.git'))
    throw new Error('Supply --repo OWNER/REPO (not a URL or .git address)');
  return value;
}

export function parseArguments(args) {
  const positional = [], options = { dryRun: false, wait: false };
  const flags = new Map([['--repo','repository'],['--manifest','manifest'],['--wdos','wdos']]);
  let literal = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!literal && arg === '--') { literal = true; continue; }
    if (!literal && arg === '--dry-run') { options.dryRun = true; continue; }
    if (!literal && arg === '--wait') { options.wait = true; continue; }
    if (!literal && flags.has(arg)) {
      const key = flags.get(arg), value = args[++i];
      if (!value || value.startsWith('--')) throw new Error(`Missing value for ${arg}`);
      if (options[key] !== undefined) throw new Error(`Duplicate option: ${arg}`);
      options[key] = value;
    } else if (!literal && arg.startsWith('-')) throw new Error(`Unknown option: ${arg}`);
    else positional.push(arg);
  }
  if (positional.length < 1 || positional.length > 2)
    throw new Error('Supply APP_FOLDER and optionally APP_NAME; use --help');
  if (!options.repository) throw new Error('--repo OWNER/REPO is required');
  options.repository = repositoryName(options.repository);
  options.folder = resolve(positional[0]);
  options.name = positional[1] ?? basename(options.folder);
  options.slug = appSlug(options.name);
  return options;
}

async function tree(root) {
  const files = new Map(), directories = new Set();
  async function visit(directory, prefix = '') {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (!prefix && entry.name === MARKER) continue;
      const path = safePath(prefix + entry.name);
      if (entry.isSymbolicLink()) throw new Error(`Publication symlink refused: ${path}`);
      if (entry.isDirectory()) { directories.add(path); await visit(join(directory, entry.name), path + '/'); }
      else if (entry.isFile()) {
        const info = await lstat(join(directory, entry.name));
        if (info.size >= 100 * 1024 * 1024) throw new Error(`File exceeds GitHub's limit: ${path}`);
        files.set(path, digest(await readFile(join(directory, entry.name))));
      } else throw new Error(`Non-file publication entry: ${path}`);
    }
  }
  await visit(root);
  return { files, directories };
}

/** Replace only a verified managed app subtree. This function never commits/pushes. */
export async function stageApp(site, checkout, name) {
  const slug = appSlug(name), destination = join(checkout, slug);
  const sourceInfo = await lstat(site);
  if (!sourceInfo.isDirectory() || sourceInfo.isSymbolicLink()) throw new Error('Bundle must be an actual directory');
  if (await exists(join(site, MARKER))) throw new Error('Bundle contains the reserved publication marker');
  const incoming = await tree(site);
  if (!incoming.files.has('index.html')) throw new Error('Static app must contain index.html; use --manifest to build Lisp source');
  const currentInfo = await exists(destination);
  if (currentInfo) {
    if (!currentInfo.isDirectory() || currentInfo.isSymbolicLink()) throw new Error(`Existing /${slug} is not an actual directory`);
    const markerInfo = await exists(join(destination, MARKER));
    if (!markerInfo || !markerInfo.isFile() || markerInfo.isSymbolicLink() || markerInfo.size > 4 * 1024 * 1024)
      throw new Error(`Existing /${slug} is unmanaged; refusing to overwrite it`);
    const previous = JSON.parse(await readFile(join(destination, MARKER), 'utf8'));
    if (previous.format !== 1 || previous.app !== slug || !Array.isArray(previous.files) ||
        !Array.isArray(previous.directories) || previous.files.length > 10000 || previous.directories.length > 10000)
      throw new Error('Invalid application publication inventory');
    const expected = new Map();
    for (const entry of previous.files) {
      const path = safePath(entry.path);
      if (expected.has(path) || !/^[a-f0-9]{64}$/u.test(entry.sha256)) throw new Error('Invalid inventory file');
      expected.set(path, entry.sha256);
    }
    const expectedDirectories = new Set(previous.directories.map(safePath));
    if (expectedDirectories.size !== previous.directories.length) throw new Error('Duplicate inventory directory');
    const actual = await tree(destination);
    if (actual.files.size !== expected.size || actual.directories.size !== expectedDirectories.size)
      throw new Error(`Existing /${slug} has unmanaged additions/removals; refusing to overwrite it`);
    for (const [path, hash] of actual.files)
      if (expected.get(path) !== hash) throw new Error(`Manually changed/unmanaged /${slug} file: ${path}`);
    for (const path of actual.directories)
      if (!expectedDirectories.has(path)) throw new Error(`Unmanaged /${slug} directory: ${path}`);
  }
  const noJekyll = join(checkout, '.nojekyll'), noJekyllInfo = await exists(noJekyll);
  if (noJekyllInfo && (!noJekyllInfo.isFile() || noJekyllInfo.isSymbolicLink()))
    throw new Error('Root .nojekyll is not a regular file');
  if (currentInfo) await rm(destination, { recursive: true }); // verified managed subtree only
  await cp(site, destination, { recursive: true, errorOnExist: true, force: false });
  await writeFile(join(destination, MARKER), JSON.stringify({ format: 1, app: slug,
    files: [...incoming.files].sort(([a],[b]) => a.localeCompare(b)).map(([path, sha256]) => ({ path, sha256 })),
    directories: [...incoming.directories].sort() }, null, 2) + '\n', { flag: 'wx' });
  if (!noJekyllInfo) await writeFile(noJekyll, '', { flag: 'wx' });
  return { destination, files: incoming.files.size, addedNoJekyll: !noJekyllInfo };
}

function command(program, args, cwd, capture = false) {
  return execFileSync(program, args, { cwd, encoding: 'utf8', timeout: 10 * 60 * 1000,
    maxBuffer: 16 * 1024 * 1024, stdio: capture ? ['ignore','pipe','pipe'] : 'inherit' });
}

/** Without --manifest, folder is already a static site. With it, folder is the
 * manifest's source root (including allowlisted dependencies), not necessarily
 * just the entry directory. Default invocation commits/pushes. */
export async function publishApp({ folder, name, repository, manifest, dryRun = false, wait = false,
  wdos = process.env.WDOS_ROOT || resolve(HERE, '../wdos'), run = command } = {}) {
  if (Number(process.versions.node.split('.')[0]) < 24) throw new Error('Node.js24+ is required');
  if (!folder) throw new Error('APP_FOLDER is required');
  folder = resolve(folder);
  const slug = appSlug(name ?? basename(folder));
  repository = repositoryName(repository);
  const info = await exists(folder);
  if (!info?.isDirectory() || info.isSymbolicLink()) throw new Error('APP_FOLDER must be an actual directory');
  wdos = resolve(wdos);
  const packager = join(wdos, 'tools/package-app.mjs');
  if (manifest) {
    manifest = resolve(manifest);
    if (!(await exists(packager)) || !(await exists(manifest)))
      throw new Error('Standalone packager or manifest is missing; set --wdos/WDOS_ROOT');
  } else {
    // Refuse source folders or unsafe static content before cloning.
    const incoming = await tree(folder);
    if (!incoming.files.has('index.html')) throw new Error('Static app must contain index.html; use --manifest to build Lisp source');
    if (await exists(join(folder, MARKER))) throw new Error('Bundle contains the reserved publication marker');
  }
  run('git', ['--version'], folder, true);
  const pages = JSON.parse(run('gh', ['api', `repos/${repository}/pages`], folder, true));
  if (pages.build_type !== 'legacy' || pages.source?.path !== '/' || !pages.source?.branch)
    throw new Error('Expected branch-based Pages publishing from /; Actions and /docs deployments are not supported');
  const branch = pages.source.branch;
  run('git', ['check-ref-format','--branch',branch], folder, true);
  const temporaryRoot = await exists('/tmp/opencode') ? '/tmp/opencode' : tmpdir();
  const work = await mkdtemp(join(temporaryRoot, 'publish-app-'));
  const site = manifest ? join(work, 'site') : folder, checkout = join(work, 'pages');
  console.log(`Work directory: ${work}`);
  if (manifest) {
    run(process.execPath, [join(wdos, 'tools/make-font-atlas.mjs')], wdos);
    run(process.execPath, [packager, '--source', folder, '--manifest', manifest, '--out', site], wdos);
  }
  run('gh', ['repo','clone',repository,checkout,'--','--depth','1','--branch',branch,'--single-branch','--quiet'], folder);
  const result = await stageApp(site, checkout, slug);
  run('git', ['add','-f','--',slug,'.nojekyll'], checkout);
  const staged = run('git', ['diff','--cached','--name-only','-z'], checkout, true).split('\0').filter(Boolean);
  const outside = path => path !== '.nojekyll' && !path.startsWith(slug + '/');
  if (staged.some(outside)) throw new Error('Unexpected staged path outside the application');
  const base = new URL(pages.html_url);
  if (!base.pathname.endsWith('/')) base.pathname += '/';
  const url = new URL(slug + '/', base).href;
  console.log(`Prepared ${result.files} files for ${repository}/${slug}; homepage/other apps unchanged.`);
  if (result.addedNoJekyll) console.log('Adds root .nojekyll so Pages preserves raw bundle paths.');
  run('git', ['diff','--cached','--shortstat'], checkout);
  if (dryRun) {
    console.log(`Dry run: NO COMMIT OR PUSH. Inspect: git -C "${checkout}" diff --cached\nPublish URL: ${url}`);
    return { work, checkout, site, url, published: false };
  }
  if (!staged.length) {
    console.log(`Already current: ${url}`);
    return { work, checkout, site, url, published: false };
  }
  run('git', ['commit','-m',`Publish ${slug} application`], checkout);
  const commit = run('git', ['rev-parse','HEAD'], checkout, true).trim();
  const committed = run('git', ['diff-tree','--no-commit-id','--name-only','-r','HEAD'], checkout, true).trim().split('\n').filter(Boolean);
  if (committed.some(outside)) throw new Error('Commit contains unexpected paths outside the application; nothing pushed');
  run('git', ['push','origin',`HEAD:${branch}`], checkout);
  console.log(`Pushed ${commit}. Pages deployment is asynchronous: ${url}`);
  if (wait) {
    const deadline = Date.now() + 10 * 60 * 1000;
    let built = false;
    while (Date.now() < deadline) {
      const build = JSON.parse(run('gh', ['api', `repos/${repository}/pages/builds/latest`], checkout, true));
      if (build.commit === commit && build.status === 'built') { built = true; break; }
      if (build.commit === commit && build.status === 'errored') throw new Error(`Pushed, but Pages failed: ${build.error?.message || 'see repository Pages'}`);
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
    if (!built) throw new Error('Pushed, but Pages deployment was not confirmed within ten minutes');
    console.log(`Pages reports the commit built: ${url}`);
  }
  return { work, checkout, site, url, published: true, commit };
}

export const HELP = `Usage: node publish-app.mjs APP_FOLDER [APP_NAME] --repo OWNER/REPO [--manifest FILE] [--wdos DIR] [--dry-run] [--wait]
Without --manifest: publish an existing static app containing index.html.
With --manifest: build Lisp source using APP_FOLDER as the allowlisted source root.
APP_NAME defaults to the folder's last component; spaces become hyphens.
--repo is mandatory. Pages must already publish a branch from /.
Default invocation commits/pushes only APP_NAME/ and root .nojekyll.
--dry-run builds/stages but never commits/pushes. --wait waits up to ten minutes.
WDOS_ROOT or --wdos selects the packager checkout (source mode only).`;

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') console.log(HELP);
  else {
    try {
      const options = parseArguments(args);
      publishApp(options).catch(error => {
        console.error(`App publish failed: ${error.message}`);
        console.error('Any prepared clone is retained for inspection; no force-push was attempted.');
        process.exitCode = 1;
      });
    } catch (error) { console.error(error.message); console.error('Use --help.'); process.exitCode = 2; }
  }
}
