# Publish an application to GitHub Pages

```sh
node ~/projects/lisp-wdos/publish-app.mjs APP_FOLDER [APP_NAME] \
  --repo OWNER/REPO [--manifest FILE] [--dry-run] [--wait]
```

`--repo` is required: there is no implicit deployment repository. The target
must already have **branch-based GitHub Pages publishing from `/`** configured.
The script uses that configured branch, not necessarily `main`; it does not
change Pages settings. Actions-based or `/docs` deployments are refused.

Requires Node.js24+, Git and an authenticated GitHub CLI (`gh`) with access
to the target repository. The live invocation commits/pushes; `--dry-run` never
does either. `--wait` waits up to ten minutes for the pushed Pages commit.

## Deploy an already-packaged page

The folder must contain `index.html`. It can be any static webpage, not just
a wdos app. No compiler or wdos checkout is needed in this mode.

```sh
node ~/projects/lisp-wdos/publish-app.mjs ./build/eliza \
  --repo treytomes/treytomes.github.io --dry-run
```

The destination is `/eliza/`, derived from the final component of the folder
path, ignoring a trailing slash. Supply a second parameter to override it:

```sh
node ~/projects/lisp-wdos/publish-app.mjs ./dist "My App" \
  --repo my-account/my-site --wait
```

This publishes `my-app/` beneath that repository's actual Pages URL (including
any project-site prefix). Names are lowercased, spaces become hyphens, and other
characters must be ASCII letters/digits/hyphens/underscores. Names are one
component, at most80 characters; paths, dots and traversal are rejected.
The name controls the deployment URL, not the packaged title or Lisp entry.
Build asset URLs relative to the app directory, not the domain root.

## Build and deploy Lisp source

Add `--manifest FILE` to invoke wdos's exact-allowlist standalone packager.
`APP_FOLDER` is the **source root** against which manifest paths are resolved,
including any declared dependencies. It is not necessarily the Lisp entry
directory. The manifest selects that entry and the displayed application name.
Manifest and folder arguments are relative to the invoking shell's directory.

For ELIZA and its sibling VADER dependencies:

```sh
node ~/projects/lisp-wdos/publish-app.mjs ~/projects/lisp-wdos eliza \
  --manifest ~/projects/wdos/docs/applications/eliza.app.json \
  --repo treytomes/treytomes.github.io --dry-run
```

To publish, replace `--dry-run` with `--wait`.
Source mode defaults to the sibling `../wdos` checkout relative to this script.
`--wdos DIR` or `WDOS_ROOT` selects another checkout. It regenerates the atlas
and builds into a new temporary directory; it does not execute the Lisp app.
After compiler-source changes, rebuild the wdos compiler beforehand.

## Safety and updates

- Every run uses a new shallow clone. Source files and existing local Pages
  checkouts are never staged or changed. Temporary clones remain for inspection.
- Only `APP_NAME/` and root `.nojekyll` are staged. Adding `.nojekyll` disables
  Jekyll processing for the site; review that global hosting effect in dry-run.
  The homepage and other app content are not edited.
- First deployment requires that destination to be absent. Subsequent
  deployments require `.wdos-app-publish.json` to match all existing files and
  directories. Manually changed content, additions, removals, symlinks or an
  unmarked destination are refused. Existing ELIZA inventories remain compatible.
- Hidden files/directories and symlinks inside incoming bundles are refused.
  The publication marker is reserved. Individual files must be under100MiB.
- There is no force-push. A concurrent remote update makes the push fail.
  A failed push does not deploy; a build failure after push is reported distinctly.
- App conversations/state remain in memory and are lost on reload. After
  publication, an existing browser may need another reload to pick up its new
  service-worker cache.

The old `publish-eliza.mjs [--dry-run] [--wait]` remains as a compatibility
wrapper, using the original source/manifest/repository defaults. Prefer the
explicit generic command for new apps.
`publish-eliza.sh [--dry-run] [--wait]` is the Bash shortcut that calls the
generic publisher with those same ELIZA settings.

Offline checks (no GitHub writes; publish routing is mocked):

```sh
node --test ~/projects/lisp-wdos/test-publish-app.mjs \
  ~/projects/lisp-wdos/test-publish-eliza.mjs
```
