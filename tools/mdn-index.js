'use strict';

/** @typedef {{ mdn_url?: string }} Compat */
/** @typedef {{ __compat?: Compat }} Feature */
/** @typedef {Feature & Record<string, Feature | Compat>} InterfaceEntry */

// Direct BCD children that describe behavior or data variants, not named members.
const nonMembers = new Set([
  'Animation#remove_filling_animation',
  'CustomElementRegistry#builtin_element_support',
  'DOMTokenList#remove_duplicates',
  'DOMTokenList#trim_whitespace',
  'RTCStatsReport#type_peer-connection',
]);

/** @param {Record<string, InterfaceEntry>} api */
function buildIndex(api) {
  /** @type {Record<string, string>} */
  const urls = Object.create(null);

  /** @param {string} key @param {Feature} feature */
  function add(key, feature) {
    const url = feature.__compat?.mdn_url;
    if (!url?.startsWith('https://developer.mozilla.org/') || !URL.canParse(url)) return;
    const { origin, pathname } = new URL(url);
    if (origin === 'https://developer.mozilla.org' && pathname.startsWith('/docs/Web/API/')) {
      urls[key] = url;
    }
  }

  for (const owner of Object.keys(api).sort()) {
    const entry = api[owner];
    add(owner, entry);
    for (const name of Object.keys(entry).sort()) {
      const member = entry[name];
      if (name === '__compat' || name === owner || name.endsWith('_event') || name.startsWith('@@')) continue;
      if (!('__compat' in member)) continue;
      const key = name.endsWith('_static')
        ? owner + '.' + name.slice(0, -'_static'.length)
        : owner + '#' + name;
      if (!nonMembers.has(key)) add(key, member);
    }
  }
  return urls;
}

module.exports = { buildIndex };
