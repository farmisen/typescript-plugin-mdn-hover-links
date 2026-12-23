# MDN Hover Links

An independent TypeScript language-service plugin designed to add MDN reference
links to JavaScript and TypeScript hovers for recognized Web APIs.

The plan covers standalone use in Zed and VS Code, as well as running alongside
[Gecko Hover Docs](https://github.com/farmisen/typescript-plugin-gecko-hover-docs)
in the same TypeScript server.

- [Project specification](docs/mdn-hover-links-spec.md)
- [GitHub Issues](https://github.com/farmisen/typescript-plugin-mdn-hover-links/issues)

## Development

The current plugin passes through TypeScript hovers unchanged. MDN link
matching and the offline URL index are planned separately.

Run `npm ci`, `npm run typecheck`, and `npm test` to check the plugin and
compare wrapped hovers and diagnostics with the TypeScript language service.
TypeScript is a development dependency only. The editor supplies it at runtime.

Run `npm pack` to build an installable tarball. The CommonJS entry point
exports the tsserver plugin initializer directly.
