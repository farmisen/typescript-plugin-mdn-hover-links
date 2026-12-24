'use strict';

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { accessSync, mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');

const [firefox, mdnDir, geckoDir] = process.argv.slice(2);
if (!firefox || !mdnDir || !geckoDir) {
  throw new Error('Usage: node tools/check-tsserver.js <firefox> <mdn-plugin-dir> <gecko-plugin-dir>');
}

const mdn = { name: 'typescript-plugin-mdn-hover-links' };
const gecko = { name: 'typescript-plugin-gecko-hover-docs', firefoxPath: resolve(firefox) };
const declarations = join(gecko.firefoxPath, 'tools/@types/generated/lib.gecko.dom.d.ts');
accessSync(declarations);
const probes = [resolve(mdnDir), resolve(geckoDir)].join(',');
const cwd = mkdtempSync(join(tmpdir(), 'mdn-hover-'));
const file = join(cwd, 'sample.ts');
const targets = [
  { expression: 'clip.readText()', member: 'readText', page: 'Clipboard/readText' },
  { expression: 'Notification.maxActions', member: 'maxActions', page: 'Notification/maxActions_static' },
];

function run(plugins) {
  const config = {
    compilerOptions: { plugins, lib: ['es2022'], skipLibCheck: true },
    files: [file, declarations],
  };
  writeFileSync(join(cwd, 'tsconfig.json'), JSON.stringify(config));
  const requests = [
    ['open', { file }],
    ...targets.map(({ expression, member }, i) =>
      ['quickinfo', { file, line: i + 2, offset: expression.indexOf(member) + 1 }]),
    ['semanticDiagnosticsSync', { file }],
  ];
  const input = requests.map(([command, args], i) =>
    JSON.stringify({ type: 'request', seq: i + 1, command, arguments: args })).join('\n') + '\n';
  const output = execFileSync(process.execPath, [
    require.resolve('typescript/lib/tsserver.js'),
    '--disableAutomaticTypingAcquisition', '--pluginProbeLocations', probes,
  ], { cwd, input, encoding: 'utf8', timeout: 30000 });

  // tsserver emits Content-Length headers and asynchronous events between responses.
  const responses = output.split('\n').filter(line => line.startsWith('{')).map(line => JSON.parse(line));
  function body(seq) {
    const response = responses.find(item => item.type === 'response' && item.request_seq === seq);
    assert.ok(response?.success, response?.message ?? 'Missing response for ' + requests[seq - 1][0]);
    return response.body;
  }
  return { hovers: targets.map((_, i) => body(i + 2)), diagnostics: body(requests.length) };
}

try {
  writeFileSync(file, [
    'declare const clip: Clipboard;',
    ...targets.map(({ expression }) => expression + ';'),
    'const wrong: string = 42;',
  ].join('\n'));
  const baseline = run([]);
  assert.ok(baseline.diagnostics.some(diagnostic => diagnostic.code === 2322));
  for (const plugins of [[mdn], [mdn, gecko], [gecko, mdn]]) {
    const { hovers, diagnostics } = run(plugins);
    assert.deepEqual(diagnostics, baseline.diagnostics);
    for (const [i, hover] of hovers.entries()) {
      const { documentation, ...rest } = hover;
      const { documentation: original, ...expected } = baseline.hovers[i];
      assert.deepEqual(rest, expected);
      assert.ok(documentation.startsWith(original));
      assert.equal(documentation.match(/developer\.mozilla\.org/g)?.length, 1);
      assert.ok(documentation.includes(`[View on MDN](https://developer.mozilla.org/docs/Web/API/${targets[i].page})`));
      assert.equal(documentation.includes('WebIDL availability'), plugins.includes(gecko));
    }
    console.log('Passed', plugins.map(plugin => plugin.name).join(' then '));
  }
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
