'use strict';

const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { dirname, join } = require('node:path');
const { buildIndex } = require('./mdn-index');

const version = '8.1.14';
const integrity = 'sha512-nIUMIb8iiEJMU9B/gPRTn01WAgZ0xw1Ig6QHY/4FLe/J7WpwruAZfJXwtnI/iiHPoVsMgCuZEZzNv+uff4RBeA==';
const source = '@mdn/browser-compat-data';

async function download() {
  const response = await fetch(`https://registry.npmjs.org/${source}/-/browser-compat-data-${version}.tgz`);
  if (!response.ok) throw new Error(`BCD download failed: HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

function readJson(archive, file) {
  const json = execFileSync('tar', ['-xzOf', '-', 'package/' + file], {
    input: archive,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return JSON.parse(json);
}

function generate(archive, pin, output) {
  const digest = createHash('sha512').update(archive).digest('base64');
  if ('sha512-' + digest !== pin.integrity) throw new Error('Unexpected BCD archive checksum');

  const manifest = readJson(archive, 'package.json');
  if (manifest.name !== source || manifest.version !== pin.version) throw new Error('Unexpected BCD package');
  if (manifest.license !== 'CC0-1.0') throw new Error('Unexpected BCD license');
  const data = readJson(archive, 'data.json');
  if (data.__meta.version !== pin.version) throw new Error('Unexpected BCD version');
  const index = { source, version: pin.version, license: manifest.license, urls: buildIndex(data.api) };
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, JSON.stringify(index, null, 2) + '\n');
}

async function main(archivePath) {
  const archive = archivePath ? readFileSync(archivePath) : await download();
  generate(archive, { version, integrity }, join(__dirname, '../data/mdn-index.json'));
}

if (require.main === module) main(process.argv[2]);
module.exports = { generate };
