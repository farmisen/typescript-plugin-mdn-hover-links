'use strict';

const { createResolver } = require('./resolve');

/** @param {{owner: string, member?: string, isStatic?: boolean}} identity */
function lookup({ owner, member, isStatic }) {
  // Gecko shares this mixin between the regular and offscreen canvas contexts.
  if (owner === 'CanvasDrawImage' && member === 'drawImage' && !isStatic) {
    owner = 'CanvasRenderingContext2D';
  }
  const key = member ? owner + (isStatic ? '.' : '#') + member : owner;
  /** @type {Record<string, string>} */
  const urls = require('./data/mdn-index.json').urls;
  return Object.hasOwn(urls, key) ? urls[key] : undefined;
}

/** @param {import('typescript').QuickInfo} hover @param {string} url */
function hasReference(hover, url) {
  const target = new URL(url);
  /** @param {import('typescript').SymbolDisplayPart[] | undefined} parts */
  function containsMDN(parts) {
    const text = parts?.map(part => part.text).join('') ?? '';
    for (const [link] of text.matchAll(/https?:\/\/developer\.mozilla\.org\/[^\s`<>"')\]]+/gi)) {
      const { pathname, hash } = new URL(link);
      const page = pathname.replace(/^\/[a-z-]+\/docs\//i, '/docs/').replace(/\/$/, '');
      if (page === target.pathname && (!target.hash || hash === target.hash)) return true;
    }
    return false;
  }
  return containsMDN(hover.documentation) || hover.tags?.some(tag => containsMDN(tag.text));
}

/** @type {import('typescript').server.PluginModuleFactory} */
function init({ typescript }) {
  const resolve = createResolver(typescript);
  return {
    create({ languageService, project }) {
      let reportedError = false;
      /** @type {import('typescript').LanguageService['getQuickInfoAtPosition']} */
      function getQuickInfoAtPosition(...args) {
        const hover = languageService.getQuickInfoAtPosition(...args);
        if (!hover) return hover;
        try {
          const program = languageService.getProgram();
          const identity = program && resolve(program, args[0], hover.textSpan);
          const url = identity && lookup(identity);
          if (!url || hasReference(hover, url)) return hover;
          const documentation = hover.documentation ?? [];
          const text = (documentation.length ? '\n\n' : '') + '[View on MDN](' + url + ')';
          return { ...hover, documentation: [...documentation, { kind: 'text', text }] };
        } catch (error) {
          if (!reportedError) {
            reportedError = true;
            project?.projectService.logger.info(`[typescript-plugin-mdn-hover-links] Hover lookup failed: ${error}`);
          }
          return hover;
        }
      }

      return new Proxy(languageService, {
        get(target, name, receiver) {
          return name === 'getQuickInfoAtPosition'
            ? getQuickInfoAtPosition
            : Reflect.get(target, name, receiver);
        },
      });
    },
  };
}

module.exports = init;
