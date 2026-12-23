'use strict';

/** @type {import('typescript').server.PluginModuleFactory} */
function init({ typescript }) {
  return {
    create({ languageService }) {
      /** @type {import('typescript').LanguageService['getQuickInfoAtPosition']} */
      function getQuickInfoAtPosition(...args) {
        return languageService.getQuickInfoAtPosition(...args);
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
