'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { buildIndex } = require('../tools/mdn-index');

const base = 'https://developer.mozilla.org/docs/Web/API/';
const feature = mdn_url => ({ __compat: { mdn_url } });

test('keeps explicit URLs for interfaces and same-named instance and static members', () => {
  const api = {
    Widget: {
      ...feature(base + 'Widget'),
      value_static: feature(base + 'Widget/value_static'),
      value: feature(base + 'Widget#value'),
      Widget: feature(base + 'Widget/Widget'),
    },
  };
  assert.deepEqual({ ...buildIndex(api) }, {
    Widget: base + 'Widget',
    'Widget#value': base + 'Widget#value',
    'Widget.value': base + 'Widget/value_static',
  });
});

test('omits missing, nested and non-Web API URLs without falling back to another page', () => {
  const api = {
    Example: {
      ...feature(undefined),
      missing: { option: feature(base + 'Example/option') },
      insecure: feature('http://developer.mozilla.org/docs/Web/API/Example/insecure'),
      external: feature('https://example.com/docs/Web/API/Example/external'),
      outside: feature(base + '../CSS/color'),
      css: feature('https://developer.mozilla.org/docs/Web/CSS/color'),
      valid: feature(base + 'Example/valid'),
    },
  };
  assert.deepEqual({ ...buildIndex(api) }, { 'Example#valid': base + 'Example/valid' });
});

test('emits the same JSON regardless of input ordering', () => {
  const a = feature(base + 'A');
  const b = feature(base + 'B');
  const first = buildIndex({ B: b, A: { y: b, x: a } });
  const second = buildIndex({ A: { x: a, y: b }, B: b });
  assert.equal(JSON.stringify(first), JSON.stringify(second));
});

test('bundled index includes the target instance and static members', () => {
  const { urls } = require('../data/mdn-index.json');
  assert.equal(urls['Clipboard#readText'], base + 'Clipboard/readText');
  assert.equal(urls['Notification.maxActions'], base + 'Notification/maxActions_static');
  assert.equal(urls['Notification#maxActions'], undefined);
});

test('skips event pages, symbol keys and compatibility details while keeping named members', () => {
  const api = {
    Animation: {
      finish_event: feature(base + 'Animation/finish_event'),
      remove_filling_animation: feature(base + 'Animation#behavior'),
      named_member: feature(base + 'Animation/named_member'),
      '@@iterator': feature(base + 'Animation/iterator'),
    },
  };
  assert.deepEqual({ ...buildIndex(api) }, { 'Animation#named_member': base + 'Animation/named_member' });
});
