#!/usr/bin/env bash
# Rebuild and publish ELIZA using the generic publisher.
set -euo pipefail

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
wdos_root="${WDOS_ROOT:-"$script_dir/../wdos"}"

for arg in "$@"; do
  case "$arg" in
    --dry-run|--wait) ;;
    --help)
      printf '%s\n' \
        'Usage: publish-eliza.sh [--dry-run] [--wait]' \
        'Rebuilds ELIZA and publishes /eliza/ to treytomes/treytomes.github.io.' \
        'Default: commit and push. --dry-run never commits/pushes.' \
        '--wait waits for GitHub Pages. WDOS_ROOT selects the wdos checkout.'
      exit 0
      ;;
    *)
      printf 'Unknown option: %s. Use --help.\n' "$arg" >&2
      exit 2
      ;;
  esac
done

exec node "$script_dir/publish-app.mjs" "$script_dir" eliza \
  --manifest "$wdos_root/docs/applications/eliza.app.json" \
  --wdos "$wdos_root" \
  --repo treytomes/treytomes.github.io \
  "$@"
