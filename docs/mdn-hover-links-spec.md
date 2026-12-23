# MDN Hover Links specification

## Goal

Append **View on MDN** to a JavaScript or TypeScript hover when the hovered
symbol resolves to a known Web API and MDN documents that exact interface or
member. Keep the editor's signature, documentation, tags, source links, and
diagnostics. Run as an independent TypeScript language-service plugin in Zed
and VS Code, including in the same tsserver as Gecko Hover Docs.

TypeScript's standard DOM declarations already supply MDN references for many
APIs. Firefox-generated WebIDL declarations can expose the same APIs with
binding markers in their hover docs. An existing MDN reference takes priority.

## First release

Support Web API interfaces and direct named instance or static members with a
matching entry in MDN Browser Compatibility Data (BCD). BCD supplies an
optional `mdn_url` for a feature. Use that URL and preserve its fragment if
present. [BCD schema](https://github.com/mdn/browser-compat-data/blob/main/schemas/compat-data-schema.md#the-__compat-object)

| Hover | Expected result |
| --- | --- |
| Gecko's `Clipboard.readText()` | The existing hover plus [the MDN method page](https://developer.mozilla.org/docs/Web/API/Clipboard/readText). |
| Gecko's `Notification.maxActions` | The existing hover plus [the MDN static property page](https://developer.mozilla.org/docs/Web/API/Notification/maxActions_static). |
| A standard DOM hover with an existing MDN reference | One MDN link, with the editor's existing documentation. |
| `ChromeUtils.generateQI`, a project-local `Clipboard`, or an ambiguous member | The ordinary hover. |

Defer CSS, HTML markup, JavaScript built-ins, WebExtensions APIs, and fuzzy
matches. For the first release, require a verified declaration and an explicit
MDN URL for the hovered feature.

## Hover resolution

1. Wrap only `getQuickInfoAtPosition` and ask the wrapped service for its hover
   first. Let the editor's own TypeScript instance resolve the hovered symbol
   and its declarations. Preserve the hover's range, signature, native JSDoc,
   and tags. [TypeScript plugin guide](https://github.com/microsoft/TypeScript/wiki/Writing-a-Language-Service-Plugin)
2. Identify the interface and member from trusted declarations in the editor's
   standard DOM or Web Worker libraries or a recognized Firefox-generated
   WebIDL declarations file. For Firefox, cross-check the generated WebIDL
   marker with the declaration and its owner. Track static and instance
   members separately. Add an explicit mapping for a naming exception only
   when a test establishes the corresponding MDN entry.
3. Require supporting declarations to agree on the API identity. Look it up
   in a bundled, URL-only index from BCD's `api` data. Use an interface page
   for a hover on that interface itself. Require a member entry for member
   hovers.
4. Inspect existing hover documentation and JSDoc tags for MDN references.
   Append one Markdown link when the exact match has no equivalent existing
   reference. Preserve the wrapped service's result when resolution fails or
   encounters an error.

Use CommonJS JavaScript with strict TypeScript checking through JSDoc. Use
the TypeScript object supplied by the editor. Keep the hover lookup
synchronous and offline. Load the index on demand and reuse it within the
server process. The shipped plugin has no runtime dependencies.

## MDN data

Generate the index from a pinned BCD version or commit. Record the source
version and its CC0 license alongside the generated data. Include explicit
HTTPS MDN Web API links and omit entries without a URL. Keep generation
deterministic so updates can be reviewed as ordinary diffs and packaging can
use the checked-in index. Fetch the pinned input during deliberate data
refreshes. [BCD license](https://github.com/mdn/browser-compat-data/blob/main/LICENSE)

## Verification

- Test interface and member identity, static members, React or application
  code with an identically named local symbol, and conflicting declarations.
- Test duplicate MDN links, missing data, and fallback to the original hover.
  Compare the signature, tags, range, and diagnostics with the plugin disabled.
- Exercise a real tsserver. Verify standalone loading in Zed's vtsls and the
  VS Code TypeScript server, then repeat with Gecko Hover Docs registered
  alongside it. In both plugin orders, an eligible Gecko hover should show
  its WebIDL availability and one MDN link.
- Document loading the npm tarball in both editors, including using the same
  tsserver for both plugins.

## CI and releases

Follow the Gecko Hover Docs workflow. Run CI on pull requests and pushes to
`main` with Node 24, a clean npm install, typechecking, tests, and a tarball
install-and-load check. Ensure the tarball includes the generated index. Show
the default-branch CI result in the README.

Use a manual **Release** workflow on `main` with a patch, minor, or major
version input. Run CI, bump the package manifest and lockfile, and verify the
versioned tarball. Attach it to a draft GitHub Release, push the version-only
commit and matching tag atomically, then publish the draft. Scope write access
to the release job and use the maintainer-configured release environment for
its deploy key. Document setup and recovery for a failed push or publish.
[Gecko Hover Docs release guide](https://github.com/farmisen/typescript-plugin-gecko-hover-docs/blob/main/docs/releasing.md)
