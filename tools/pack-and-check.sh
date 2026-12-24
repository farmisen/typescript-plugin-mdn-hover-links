#!/usr/bin/env bash
set -euo pipefail

destination=$(cd "${1:?Provide an existing output directory}" && pwd)
version=$(node -p 'require("./package.json").version')
typescript=$(node -p 'require.resolve("typescript")')
source_dir="$PWD"
tarball=$(npm pack --ignore-scripts --pack-destination "$destination")

install_dir=$(mktemp -d)
trap 'rm -rf -- "$install_dir"' EXIT
cd "$install_dir"
npm install --offline --ignore-scripts --no-save --no-package-lock "$destination/$tarball" >&2

# The initializer loads the index only on a matching hover.
for file in data/mdn-index.json docs/editors.md; do
  cmp "$source_dir/$file" "node_modules/typescript-plugin-mdn-hover-links/$file"
done
node - "$version" "$typescript" <<'NODE'
const assert = require('node:assert/strict');
const init = require('typescript-plugin-mdn-hover-links');
const metadata = require('typescript-plugin-mdn-hover-links/package.json');
assert.equal(metadata.version, process.argv[2], 'Unexpected installed version');
const plugin = init({ typescript: require(process.argv[3]) });
assert.equal(typeof plugin.create, 'function', 'Expected a tsserver plugin factory');
const languageService = { getQuickInfoAtPosition: () => undefined };
const wrapped = plugin.create({ languageService });
assert.notEqual(wrapped.getQuickInfoAtPosition, languageService.getQuickInfoAtPosition);
assert.equal(wrapped.getQuickInfoAtPosition('test.ts', 0), undefined);
NODE

printf '%s\n' "$tarball"
