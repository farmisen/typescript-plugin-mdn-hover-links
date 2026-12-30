# MDN Hover Links

[![CI](https://github.com/farmisen/typescript-plugin-mdn-hover-links/actions/workflows/ci.yml/badge.svg?branch=main&event=push)](https://github.com/farmisen/typescript-plugin-mdn-hover-links/actions/workflows/ci.yml)

An independent TypeScript language-service plugin that adds MDN reference
links to JavaScript and TypeScript hovers for recognized Web APIs.

[Set up Zed or VS Code](docs/editors.md) to try the plugin on its own or
alongside [Gecko Hover Docs](https://github.com/farmisen/typescript-plugin-gecko-hover-docs)
in the same TypeScript server.

- [Project specification](docs/mdn-hover-links-spec.md)
- [Maintainer release guide](https://github.com/farmisen/typescript-plugin-mdn-hover-links/blob/main/docs/releasing.md)
- [GitHub Issues](https://github.com/farmisen/typescript-plugin-mdn-hover-links/issues)

For example, hovering Gecko’s `Clipboard.readText()` adds
[View on MDN](https://developer.mozilla.org/docs/Web/API/Clipboard/readText).
The plugin uses the bundled index offline. It keeps existing links and skips
adding a link when the hover already references the same MDN page, including
a localized version. Gecko overloads can share a WebIDL marker within the
same declaration scope.
It leaves local symbols, conflicting declarations, and APIs without an exact
index entry unchanged.

## Development

With Node 24, run `npm ci`, `npm run typecheck`, and `npm test` to compare
wrapped hovers and diagnostics with the TypeScript language service.
TypeScript is a development dependency only. The editor supplies it at runtime.

Run `bash tools/pack-and-check.sh .` to build and verify the tarball as CI
does. The script installs it offline in a temporary directory, checks the
version, MDN index, and editor guide, then exercises the installed hover wrapper.
It prints the tarball filename and leaves the archive in the chosen directory.

## Refresh the MDN index

The package includes `data/mdn-index.json` generated from the `api` section of
[MDN Browser Compatibility Data](https://github.com/mdn/browser-compat-data)
([CC0-1.0](https://github.com/mdn/browser-compat-data/blob/main/LICENSE)).
Normal installs, tests, and packaging use the checked-in file. The generator
and its offline archive tests require `tar`.

Run `npm run generate:index` with Node 24 and `tar` to download and verify the
pinned npm archive. To regenerate offline, pass a previously downloaded copy
with `npm run generate:index -- /path/to/archive.tgz`. For a refresh, check
`npm view @mdn/browser-compat-data@<version> dist.integrity license`, update
the version and integrity in `tools/generate-index.js`, regenerate, review the
diff, and run `npm test`.

The `urls` map uses `Clipboard` for an interface, `Clipboard#readText` for an
instance member, and `Notification.maxActions` for a static member. Only
explicit HTTPS MDN Web API URLs are retained, including their fragments.
The generator skips constructors, event pages, symbol keys, known behavior
entries, and nested compatibility details. It checks the archive checksum,
package identity, version, and CC0 license before replacing the index.
