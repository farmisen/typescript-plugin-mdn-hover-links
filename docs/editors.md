# Test MDN Hover Links in Zed and VS Code

MDN Hover Links works in ordinary JavaScript and TypeScript projects without
Firefox. Use your project's TypeScript language service and the setup for
your editor below. Firefox is only needed for the Gecko verification examples.

## Get the tarball

Use a shell on macOS or Linux with npm installed. From the plugin checkout,
run the following, or set `tarball` to the absolute path of a downloaded
tarball. Keep the same shell for the remaining commands.

```sh
tarball="$PWD/$(npm pack --silent)"
```

To also use [Gecko Hover Docs](https://github.com/farmisen/typescript-plugin-gecko-hover-docs),
set `gecko` to that plugin's tarball and `firefox` to a Firefox checkout with
generated types and TypeScript installed. Open Firefox as the project root
or use a project with a `.firefox` link to it.

```sh
gecko="/absolute/path/to/typescript-plugin-gecko-hover-docs.tgz"
firefox="/absolute/path/to/firefox"
```

## Zed

### Install or update

Install each plugin in its own directory. This lets you update one without
npm removing the other. If Gecko Hover Docs is already installed separately,
keep its existing directory and registration.

```sh
mdn_dir="$HOME/.local/share/mdn-hover-links"
npm install --prefix "$mdn_dir" --ignore-scripts --no-save --no-package-lock "$tarball"
echo "$mdn_dir"
```

Optionally install Gecko Hover Docs separately.

```sh
gecko_dir="$HOME/.local/share/gecko-hover-docs"
npm install --prefix "$gecko_dir" --ignore-scripts --no-save --no-package-lock "$gecko"
echo "$gecko_dir"
```

To update, set the corresponding tarball path and rerun only that plugin's
install command. If both plugins currently share a directory, install into
fresh separate directories first and update their locations together.

### User settings

Use `vtsls` for JavaScript and TypeScript. Merge this into Zed's user
settings, preserving other plugins. Replace the location with the absolute
directory printed above, one level above `node_modules`.

```json
{
  "lsp": {
    "vtsls": {
      "settings": {
        "vtsls": {
          "tsserver": {
            "globalPlugins": [
              {
                "name": "typescript-plugin-mdn-hover-links",
                "location": "/absolute/path/to/mdn-hover-links",
                "enableForWorkspaceTypeScriptVersions": true
              }
            ]
          }
        }
      }
    }
  }
}
```

For both plugins, keep one entry per plugin in the same `globalPlugins` array.
Keep any existing Gecko entry and its location. Otherwise append this object,
substituting the absolute Gecko Hover Docs directory.

```json
{
  "name": "typescript-plugin-gecko-hover-docs",
  "location": "/absolute/path/to/gecko-hover-docs",
  "enableForWorkspaceTypeScriptVersions": true
}
```

### Project settings for Firefox

For Firefox projects only, select the Firefox SDK in **project settings**
(`.zed/settings.json`). Skip this if the project already selects that SDK.
Keep the SDK selection out of user settings so unrelated projects use their
own TypeScript versions.

```json
{
  "lsp": {
    "vtsls": {
      "settings": {
        "typescript": { "tsdk": "/absolute/path/to/firefox/node_modules/typescript/lib" },
        "vtsls": { "autoUseWorkspaceTsdk": true }
      }
    }
  }
}
```

Run **editor: restart language server** after changing settings or updating
a tarball.

## VS Code

### Create the local extension once

Use a new directory for the extension. The following commands create the
manifest only if the directory does not exist. Keep the tarballs available
because npm saves their local paths as dependencies.

```sh
plugins="$HOME/.local/share/mdn-hover-vscode"
mkdir -p "$HOME/.local/share"
mkdir "$plugins" && cat > "$plugins/package.json" <<'JSON'
{
  "name": "mdn-hover-local",
  "publisher": "local",
  "version": "0.0.1",
  "engines": { "vscode": "^1.100.0" },
  "contributes": {
    "typescriptServerPlugins": [
      {
        "name": "typescript-plugin-mdn-hover-links",
        "enableForWorkspaceTypeScriptVersions": true
      }
    ]
  }
}
JSON
```

### Install or update

Install the MDN tarball. On subsequent updates, set `plugins` to the existing
extension directory and rerun this install with the new tarball. Keep the
manifest and lockfile. npm preserves the other saved dependencies and plugin
registrations.

```sh
npm install --prefix "$plugins" --ignore-scripts --save-exact "$tarball"
```

For Gecko Hover Docs, install its tarball in the same extension directory.

```sh
npm install --prefix "$plugins" --ignore-scripts --save-exact "$gecko"
```

Once, append this second object to the `contributes.typescriptServerPlugins`
array in `$plugins/package.json`. Keep the first object and the npm-generated
`dependencies` section. Both plugins will run on the same TypeScript server.

```json
{
  "name": "typescript-plugin-gecko-hover-docs",
  "enableForWorkspaceTypeScriptVersions": true
}
```

### Launch the extension

Launch a development window with a separate profile. Use the desktop
application's CLI. The standalone Homebrew `code-cli` rejects
`--extensionDevelopmentPath`.

```sh
project="/absolute/path/to/project"  # For Firefox, use project="$firefox"
profile=$(mktemp -d)
code_bin="/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code"
# On Linux, use the desktop installation's code binary instead.
"$code_bin" --new-window --user-data-dir "$profile/user" \
  --extensions-dir "$profile/extensions" \
  --extensionDevelopmentPath="$plugins" "$project"
```

In that window, trust the project only if you recognize its contents.
**TypeScript and JavaScript Language Features** requires a trusted workspace.
In **Preferences: Open User Settings (JSON)** in this isolated profile,
set `js/ts.experimental.useTsgo` to `false` to use the JavaScript tsserver.
For Firefox, also set the SDK path as shown below. Omit the SDK path for
ordinary projects.

```json
{
  "js/ts.tsdk.path": "/absolute/path/to/firefox/node_modules/typescript/lib",
  "js/ts.experimental.useTsgo": false
}
```

Open a TypeScript file and run **TypeScript: Restart TS Server**. Reload the
development window after editing the extension manifest or updating a tarball.

## Check the result

In an ordinary DOM project, hover `readText` in `navigator.clipboard.readText()`.
An existing **MDN Reference** should appear only once. That alone cannot
confirm plugin activation. For a positive check, use the Firefox example.

In Firefox's `tools/@types/generated/lib.gecko.dom.d.ts`, hover the member
name in each declaration. Wait for project loading to finish.

| Symbol | Expected link | Additional Gecko Hover Docs details |
| --- | --- | --- |
| `Clipboard.readText` | [View on MDN](https://developer.mozilla.org/docs/Web/API/Clipboard/readText) | Exposed on Window, requires a secure context |
| `Notification.maxActions` | [View on MDN](https://developer.mozilla.org/docs/Web/API/Notification/maxActions_static) | Exposed on Window and Worker, requires `dom.webnotifications.actions.enabled` |

Check first with MDN Hover Links alone, then with both plugins. Expect one
link per hover, the same TypeScript signature, and the additional availability
details only with Gecko Hover Docs.

If no link appears, check the active TypeScript SDK and confirm that
`node_modules/typescript-plugin-mdn-hover-links/data/mdn-index.json` exists
under the plugin directory. To stop testing, close the development window
or remove the added Zed plugin entry and restart the language server.

## Repeat the tsserver check

From the plugin source checkout after `npm ci`, pass the Firefox checkout
and the directories containing the two installed plugins' `node_modules`.
For the Zed layout, run the following.

```sh
node tools/check-tsserver.js "$firefox" "$mdn_dir" "$gecko_dir"
```

For the VS Code layout, pass `"$plugins" "$plugins"` as the last two
arguments. The script uses the repository's TypeScript in a temporary project
and reads Firefox's generated declarations. It compares signatures, ranges,
and diagnostics against a baseline, then checks the links and availability
details with MDN Hover Links alone and both plugin orders.

## Tested configurations

With Firefox’s TypeScript 6.0.3 SDK on macOS, both Zed 1.33.0’s installed
`vtsls` 0.3.0 server and VS Code 1.151.1’s hover provider returned the two
links above. Each hover contained one link with MDN Hover Links alone and
retained it alongside the availability details with Gecko Hover Docs 0.0.2.
These checks inspected hover responses before rendering. Separate tsserver
checks in both plugin orders preserved the baseline diagnostics.
