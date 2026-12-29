# Publish the standalone ELIZA page

For arbitrary apps and an explicit target repository, see
[PUBLISH-APP.md](PUBLISH-APP.md). `publish-eliza.mjs` is now a compatibility
wrapper around `publish-app.mjs`; the original commands below still work.
The generic publisher accepts the Pages-configured branch (not just `main`).

The Bash shortcut supplies the original ELIZA source root, manifest and target
repository to the generic publisher. Run it from anywhere:

```sh
~/projects/lisp-wdos/publish-eliza.sh --dry-run
~/projects/lisp-wdos/publish-eliza.sh --wait
```

Without `--dry-run`, it commits and pushes. `WDOS_ROOT` selects an alternative
wdos checkout. It accepts only `--dry-run`, `--wait` and `--help`; the app and
repository remain fixed to the original ELIZA deployment.

Requires Node.js24+, Git, an authenticated `gh` CLI with push access, and the
sibling `../wdos` checkout containing its standalone packager. Set `WDOS_ROOT`
to use another wdos checkout. The current source and wdos runtime are used:
rebuild the wdos compiler first after changing `lib/compiler/`.

From anywhere:

```sh
node ~/projects/lisp-wdos/publish-eliza.mjs --dry-run
```

This builds the explicit ELIZA/VADER bundle, clones
`treytomes/treytomes.github.io` into a new temporary directory, and stages the
proposed update. **Dry run makes no commit or push.** It prints the clone path
and a command for inspecting the diff.

To publish:

```sh
node ~/projects/lisp-wdos/publish-eliza.mjs --wait
```

Default invocation without `--dry-run` commits and pushes to `main`. `--wait`
also waits up to ten minutes for the legacy Pages build; without it the push
returns before deployment completes.

Published address: **https://treytomes.github.io/eliza/**

The homepage and other apps are not edited. Root `.nojekyll` is added if missing
so GitHub Pages serves the bundle's source/Markdown/Wasm paths unchanged rather
than running Jekyll transformations. Review that hosting change in the dry run.
The script refuses Actions-based Pages or a publishing path other than `/`.

Source code/settings and your existing Pages working copy are not edited or
staged. The prerequisite regenerates wdos's derived font atlas. Publication
uses a fresh shallow clone and a normal, **non-force**
push; a concurrent remote update makes the push fail rather than replacing it.
Temporary builds/clones remain available for inspection.

On the first run, `/eliza` must be absent. Later runs require the generated
`.wdos-app-publish.json` inventory to match every existing file and directory.
Manually changed/unmanaged content or symlinks cause refusal; keep app changes
in the ELIZA/wdos source and rebuild instead of editing the published bundle.
Only `/eliza` and `.nojekyll` are staged. No application source is executed
during packaging.

The bundle includes the default chat, VADER lexicons/statistics, tracing and
profiles. It launches without the general wdos REPL or personal home/session
controls. Conversations are temporary and lost on reload. Review package-specific
notices and the Pages repo's licence before distribution; the script copies
notices and does not choose new licensing terms.

Safety checks can be run without GitHub writes:

```sh
node --test ~/projects/lisp-wdos/test-publish-eliza.mjs
```
