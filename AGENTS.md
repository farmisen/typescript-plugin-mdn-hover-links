# MDN Hover Links Project Guide

A TypeScript language-service plugin that adds MDN links to recognized Web API
hovers in Zed and VS Code.

## Critical rules

- Commit and push only with explicit approval for the current change. Use
  imperative commit titles without a trailing period and explain why in the
  body. Omit attribution trailers from commits and PRs.
- Use one branch per GitHub issue, named `<issue-number>-<short-slug>`. Open
  PRs against `main`. Leave merging to the maintainer.
- Keep secrets and `.env*` files out of Git. Treat the Firefox and Gecko Hover
  Docs checkouts as read-only when verifying this plugin.
- Ask before adding dependencies. Use the editor's TypeScript object passed to
  the plugin initializer. Keep the shipped package free of runtime dependencies.

## Layout and tracker

- Read [the spec](docs/mdn-hover-links-spec.md) before changing the plugin.
- Track work on `farmisen/typescript-plugin-mdn-hover-links` in GitHub Issues.

## Hover and release verification

- Keep QuickInfo synchronous and offline. Retain the original hover and
  diagnostics. Pass other language-service calls through. Use the tsserver
  logger for diagnostic messages, since stdout carries the protocol.
- Regenerate the link index from its pinned data source. Check the hover with
  a real tsserver and both editor configurations before claiming compatibility.
- Keep PR CI read-only. A maintainer's manual release from `main` authorizes
  the release workflow to push its version-only commit and matching tag.

<!-- bootstrap-project (unversioned) · axes: ts + other (tsserver plugin) + library · 2026-12-23 -->
