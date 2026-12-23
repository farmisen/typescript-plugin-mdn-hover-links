'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const typescript = require('typescript');
const init = require('..');

function wrap(languageService) {
  return init({ typescript }).create({ languageService });
}

test('wraps only QuickInfo and forwards the original call and result', () => {
  const hover = Object.freeze({ documentation: Object.freeze([{ kind: 'text', text: '[Source](source.js)' }]) });
  const calls = [];
  const service = {
    getQuickInfoAtPosition(...args) {
      assert.equal(this, service);
      calls.push(args);
      return args[1] ? hover : undefined;
    },
    getSemanticDiagnostics() { return []; },
  };
  const original = service.getQuickInfoAtPosition;
  const wrapped = wrap(service);
  assert.equal(service.getQuickInfoAtPosition, original);
  assert.notEqual(wrapped.getQuickInfoAtPosition, original);
  assert.equal(wrapped.getSemanticDiagnostics, service.getSemanticDiagnostics);
  assert.equal(wrapped.getQuickInfoAtPosition('file.js', 5, 80), hover);
  assert.equal(wrapped.getQuickInfoAtPosition('file.js', 0), undefined);
  assert.deepEqual(calls, [['file.js', 5, 80], ['file.js', 0]]);
});

test('preserves TypeScript signatures, ranges, documentation, tags and diagnostics', (t) => {
  const file = 'example.ts';
  const source = `/** Read a value.
   * @returns The value.
   */
  function read() { return 42; }
  const value: string = read();`;
  const service = typescript.createLanguageService({
    getCompilationSettings: () => ({ noLib: true }),
    getScriptFileNames: () => [file],
    getScriptVersion: () => '1',
    getScriptSnapshot: name => name === file ? typescript.ScriptSnapshot.fromString(source) : undefined,
    getCurrentDirectory: () => process.cwd(),
    getDefaultLibFileName: typescript.getDefaultLibFilePath,
    fileExists: name => name === file,
    readFile: name => name === file ? source : undefined,
  });
  t.after(() => service.dispose());
  const position = source.lastIndexOf('read');
  const hover = service.getQuickInfoAtPosition(file, position);
  assert.deepEqual(hover.textSpan, { start: position, length: 4 });
  assert.ok(hover.displayParts.length);
  assert.equal(typescript.displayPartsToString(hover.documentation), 'Read a value.');
  assert.equal(hover.tags[0].name, 'returns');
  const diagnostics = service.getSemanticDiagnostics(file);
  assert.equal(diagnostics[0].code, 2322);

  const wrapped = wrap(service);
  assert.deepEqual(wrapped.getQuickInfoAtPosition(file, position), hover);
  assert.deepEqual(wrapped.getSemanticDiagnostics(file), diagnostics);
});
