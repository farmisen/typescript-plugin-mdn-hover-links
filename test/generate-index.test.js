'use strict';

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const test = require('node:test');
const { generate } = require('../tools/generate-index');

test('regeneration creates the output directory and preserves the index on invalid input', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'mdn-index-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const output = join(cwd, 'data/mdn-index.json');
  const version = '1.0.0';
  mkdirSync(join(cwd, 'package'));

  function fixture(license, dataVersion) {
    const manifest = { name: '@mdn/browser-compat-data', version, license };
    const data = { __meta: { version: dataVersion }, api: {} };
    writeFileSync(join(cwd, 'package/package.json'), JSON.stringify(manifest));
    writeFileSync(join(cwd, 'package/data.json'), JSON.stringify(data));
    const archive = execFileSync('tar', ['-czf', '-', 'package'], { cwd });
    const integrity = 'sha512-' + createHash('sha512').update(archive).digest('base64');
    return { archive, pin: { version, integrity } };
  }

  const valid = fixture('CC0-1.0', version);
  generate(valid.archive, valid.pin, output);
  const baseline = readFileSync(output, 'utf8');
  assert.equal(JSON.parse(baseline).license, 'CC0-1.0');
  generate(valid.archive, valid.pin, output);
  assert.equal(readFileSync(output, 'utf8'), baseline);

  const wrongLicense = fixture('MIT', version);
  const wrongVersion = fixture('CC0-1.0', '2.0.0');
  assert.throws(() => generate(Buffer.from('invalid'), valid.pin, output), /checksum/);
  assert.throws(() => generate(wrongLicense.archive, wrongLicense.pin, output), /license/);
  assert.throws(() => generate(wrongVersion.archive, wrongVersion.pin, output), /version/);
  assert.equal(readFileSync(output, 'utf8'), baseline);
});
