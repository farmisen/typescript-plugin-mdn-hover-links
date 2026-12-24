'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const ts = require('typescript');
const init = require('..');

const gecko = 'tools/@types/generated/lib.gecko.dom.d.ts';
const declarations = `
/** <!-- binding_to(idl, class, WEBIDL_Clipboard) --> */
interface Clipboard {
  /** <!-- binding_to(idl, method, WEBIDL_Clipboard_readText) -->
   * @returns Clipboard contents.
   */
  readText(): string;
  /** <!-- binding_to(idl, method, WEBIDL_Clipboard_unknown) --> */
  unknown(): void;
}
declare var Clipboard: { prototype: Clipboard };
declare var Notification: {
  /** <!-- binding_to(idl, attribute, WEBIDL_Notification_maxActions) --> */
  readonly maxActions: number;
};
`;

function setup(t, source, files = { [gecko]: declarations }, options = {}) {
  const file = options.allowJs ? 'example.js' : 'example.ts';
  const sources = { [file]: source, ...files };
  const service = ts.createLanguageService({
    useCaseSensitiveFileNames: () => ts.sys.useCaseSensitiveFileNames,
    getCurrentDirectory: ts.sys.getCurrentDirectory,
    fileExists: ts.sys.fileExists,
    readFile: ts.sys.readFile,
    getCompilationSettings: () => ({ noLib: true, ...options }),
    getScriptFileNames: () => Object.keys(sources),
    getScriptVersion: () => '1',
    getScriptSnapshot(name) {
      const text = sources[name] ?? ts.sys.readFile(name);
      return text === undefined ? undefined : ts.ScriptSnapshot.fromString(text);
    },
    getDefaultLibFileName: ts.getDefaultLibFilePath,
  });
  t.after(() => service.dispose());
  const wrapped = init({ typescript: ts }).create({ languageService: service });
  function hover(name, target = wrapped) {
    const position = source.lastIndexOf(name);
    const result = target.getQuickInfoAtPosition(file, position);
    assert.ok(result, name);
    return result;
  }
  return { service, wrapped, hover, file };
}

test('adds exact Gecko links while preserving the original hover and diagnostics', t => {
  const { service, wrapped, hover, file } = setup(t, `
    declare const clip: Clipboard;
    const wrong: number = clip.readText();
    clip.unknown();
    Notification.maxActions;
  `);
  const diagnostics = service.getSemanticDiagnostics(file);
  assert.equal(diagnostics[0].code, 2322);
  for (const [name, path] of [
    ['Clipboard', 'Clipboard'],
    ['readText', 'Clipboard/readText'],
    ['maxActions', 'Notification/maxActions_static'],
  ]) {
    const original = hover(name, service);
    const text = '\n\n[View on MDN](https://developer.mozilla.org/docs/Web/API/' + path + ')';
    assert.deepEqual(hover(name), { ...original, documentation: [...original.documentation, { kind: 'text', text }] });
  }
  assert.deepEqual(hover('unknown'), hover('unknown', service));
  assert.deepEqual(wrapped.getSemanticDiagnostics(file), diagnostics);
});

test('resolves JavaScript hovers and keeps other plugins’ source links', t => {
  const { service, hover } = setup(t, 'Notification.maxActions;', undefined, { allowJs: true });
  const original = hover('maxActions', service);
  const part = { kind: 'text', text: '[Source](https://searchfox.org/)' };
  service.getQuickInfoAtPosition = () => ({ ...original, documentation: [part] });
  const result = hover('maxActions');
  assert.equal(result.documentation[0], part);
  assert.match(result.documentation[1].text, /Notification\/maxActions_static/);
});

test('preserves native DOM references and resolves standard declarations without one', t => {
  const { service, hover } = setup(t, 'navigator.clipboard.readText();', {}, { noLib: false, lib: ['lib.dom.d.ts'] });
  const original = hover('readText', service);
  assert.match(ts.displayPartsToString(original.documentation), /developer\.mozilla\.org/);
  assert.deepEqual(hover('readText'), original);
  service.getQuickInfoAtPosition = () => ({ ...original, documentation: [] });
  assert.equal(hover('readText').documentation[0].text, '[View on MDN](https://developer.mozilla.org/docs/Web/API/Clipboard/readText)');
});

test('keeps local, conflicting, untrusted and mismarked declarations unchanged', t => {
  const usage = 'declare const clip: Clipboard; clip.readText();';
  for (const [source, files] of [
    ['interface Clipboard { readText(): string } ' + usage, {}],
    ['interface Clipboard { readText(): number } ' + usage, { [gecko]: declarations }],
    [usage, { 'lib.gecko.dom.d.ts': declarations }],
    [usage, { 'lib.dom.d.ts': declarations }],
    [usage, { [gecko]: declarations.replace('WEBIDL_Clipboard_readText', 'WEBIDL_Other_readText') }],
    [usage, { [gecko]: declarations.replace('idl, method', 'idl, attribute') }],
    ['interface Local { readText(): string } declare const clip: Clipboard | Local; clip.readText();', { [gecko]: declarations }],
  ]) {
    const { service, hover } = setup(t, source, files);
    assert.deepEqual(hover('readText'), hover('readText', service));
  }
});

test('returns the original object on duplicate links or resolution errors', t => {
  const { service, hover } = setup(t, 'Notification.maxActions;');
  const original = hover('maxActions', service);
  const parts = [{ kind: 'text', text: 'https://developer.' }, { kind: 'text', text: 'mozilla.org/docs/Web/API/Notification/maxActions_static' }];
  for (const info of [{ ...original, documentation: parts }, { ...original, tags: [{ name: 'see', text: parts }] }]) {
    service.getQuickInfoAtPosition = () => info;
    assert.equal(hover('maxActions'), info);
  }
  service.getQuickInfoAtPosition = () => original;
  service.getProgram = () => { throw new Error('unavailable'); };
  assert.equal(hover('maxActions'), original);
});

test('resolves the Web Worker library and avoids duplicates when wrapped twice', t => {
  const { service, wrapped, hover } = setup(t, 'new URL("https://example.com");', {}, {
    noLib: false, lib: ['lib.webworker.d.ts'],
  });
  const original = hover('URL', service);
  service.getQuickInfoAtPosition = () => ({ ...original, documentation: [], tags: [] });
  const twice = init({ typescript: ts }).create({ languageService: wrapped });
  assert.equal(ts.displayPartsToString(hover('URL', twice).documentation),
    '[View on MDN](https://developer.mozilla.org/docs/Web/API/URL)');
});

test('shares WebIDL evidence only across matching overloads in one scope', t => {
  const marker = '/** <!-- binding_to(idl, method, WEBIDL_AudioNode_connect) --> */';
  const first = 'connect(node: AudioNode): AudioNode;';
  const second = 'connect(param: number): void;';
  const usage = 'declare const node: AudioNode; node.connect(1);';
  for (const [body, augmentation, expected] of [
    [marker + first + second, '', true],
    [first + second, '', false],
    [marker + first + marker.replace('AudioNode', 'Other') + second, '', false],
    [marker + first + '} interface AudioNode {' + second, '', false],
    [marker + first, 'interface AudioNode {' + second + '}', false],
  ]) {
    const { service, hover } = setup(t, augmentation + usage, {
      [gecko]: 'interface AudioNode {' + body + '}',
    });
    const result = hover('connect');
    if (expected) {
      assert.match(ts.displayPartsToString(result.documentation), /View on MDN\]\(https:\/\/developer.mozilla.org\/docs\/Web\/API\/AudioNode\/connect\)/);
    } else {
      assert.deepEqual(result, hover('connect', service), body + augmentation);
    }
  }
});

test('links the verified Gecko drawImage mixin to its shared canvas page', t => {
  const { hover } = setup(t, 'declare const ctx: CanvasRenderingContext2D; ctx.drawImage(1);', {
    [gecko]: `
      interface CanvasDrawImage {
        /** <!-- binding_to(idl, method, WEBIDL_CanvasDrawImage_drawImage) --> */
        drawImage(): void;
        drawImage(x: number): void;
      }
      interface CanvasRenderingContext2D extends CanvasDrawImage {}
    `,
  });
  const page = 'https://developer.mozilla.org/docs/Web/API/CanvasRenderingContext2D/drawImage';
  const { urls } = require('../data/mdn-index.json');
  assert.equal(urls['OffscreenCanvasRenderingContext2D#drawImage'], page);
  assert.ok(ts.displayPartsToString(hover('drawImage').documentation).endsWith('[View on MDN](' + page + ')'));
});

test('keeps localized equivalent URLs and preserves unrelated MDN guides alongside the new link', t => {
  const { service, hover } = setup(t, 'Notification.maxActions;');
  const original = hover('maxActions', service);
  const guide = { kind: 'text', text: 'https://developer.mozilla.org/docs/Web/API/Notifications_API' };
  const info = { ...original, documentation: [guide] };
  service.getQuickInfoAtPosition = () => info;
  const result = hover('maxActions');
  assert.equal(result.documentation[0], guide);
  assert.equal(result.documentation[1].text, '\n\n[View on MDN](https://developer.mozilla.org/docs/Web/API/Notification/maxActions_static)');
  const text = 'https://developer.mozilla.org/fr/docs/Web/API/Notification/maxActions_static/?src=test';
  info.tags = [{ name: 'see', text: [{ kind: 'text', text }] }];
  assert.equal(hover('maxActions'), info);
});

test('reports lookup errors once per service without losing the original hover', () => {
  const messages = [];
  const project = { projectService: { logger: { info: message => messages.push(message) } } };
  const original = { documentation: [] };
  const languageService = {
    getQuickInfoAtPosition: () => original,
    getProgram() { throw new Error('test failure'); },
  };
  const wrapped = init({ typescript: ts }).create({ languageService, project });
  for (let i = 0; i < 2; i++) assert.equal(wrapped.getQuickInfoAtPosition('file.ts', 1), original);
  assert.equal(messages.length, 1);
  assert.match(messages[0], /test failure/);
});
