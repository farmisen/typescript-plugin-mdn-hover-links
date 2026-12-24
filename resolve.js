'use strict';

/** @import { Declaration, Node, Program, TextSpan } from 'typescript' */

const geckoFile = /(?:^|[\\/])tools[\\/]@types[\\/]generated[\\/]lib\.gecko\.dom\.d\.ts$/;
const standardFile = /(?:^|[\\/])lib\.(?:dom|webworker)(?:\.iterable|\.asynciterable)?\.d\.ts$/;

/** @param {Declaration} declaration @param {string[]} kinds @param {string} binding */
function bindingStatus(declaration, kinds, binding) {
  const source = declaration.getSourceFile();
  const leading = source.text.slice(declaration.pos, declaration.getStart(source));
  const markers = leading.matchAll(/<!--\s*binding_to\(idl,\s*(\w+),\s*WEBIDL_(\w+)\)\s*-->/g);
  let found = false;
  for (const [, kind, name] of markers) {
    if (!kinds.includes(kind) || name !== binding) return 'conflict';
    found = true;
  }
  return found ? 'verified' : 'missing';
}

/** @param {typeof import('typescript')} ts */
function createResolver(ts) {
  /** @param {Node} node @param {TextSpan} span @returns {Node | undefined} */
  function findName(node, span) {
    if (node.pos > span.start || node.end < span.start + span.length) return;
    if (ts.isIdentifier(node) || ts.isStringLiteralLike(node)) {
      if (node.getStart() === span.start && node.end === span.start + span.length) return node;
      return;
    }
    return ts.forEachChild(node, child => findName(child, span));
  }

  /** @param {Node} node */
  function globalVariableName(node) {
    if (!ts.isVariableDeclaration(node) || !ts.isIdentifier(node.name)) return;
    const statement = node.parent.parent;
    if (ts.isVariableStatement(statement) && ts.isSourceFile(statement.parent)) return node.name.text;
  }

  /** @param {Program} program @param {Declaration} declaration @param {readonly Declaration[]} declarations */
  function identify(program, declaration, declarations) {
    const source = declaration.getSourceFile();
    if (!source.isDeclarationFile) return;
    const gecko = geckoFile.test(source.fileName);
    if (!gecko && !(standardFile.test(source.fileName) && program.isSourceFileDefaultLibrary(source))) return;

    if (ts.isInterfaceDeclaration(declaration)) {
      const name = declaration.name.text;
      if (!ts.isSourceFile(declaration.parent)) return;
      if (!gecko || bindingStatus(declaration, ['class'], name) === 'verified') return { owner: name };
      return;
    }
    if (ts.isVariableDeclaration(declaration)) {
      // All declarations are checked, including the interface that carries Gecko's class marker.
      if (gecko && !declarations.some(other => ts.isInterfaceDeclaration(other) && other.getSourceFile() === source)) return;
      const owner = globalVariableName(declaration);
      return owner ? { owner } : undefined;
    }

    if (!ts.isMethodSignature(declaration) && !ts.isPropertySignature(declaration)) return;
    if (!ts.isIdentifier(declaration.name) && !ts.isStringLiteralLike(declaration.name)) return;
    const member = declaration.name.text;
    const scope = declaration.parent;
    let owner;
    const isStatic = ts.isTypeLiteralNode(scope);
    if (ts.isInterfaceDeclaration(scope) && ts.isSourceFile(scope.parent)) {
      owner = scope.name.text;
    } else if (isStatic) {
      owner = globalVariableName(scope.parent);
      if (!owner) return;
    } else return;

    const method = ts.isMethodSignature(declaration);
    const kinds = method ? ['method'] : ['attribute', 'const'];
    const status = gecko ? bindingStatus(declaration, kinds, owner + '_' + member) : 'verified';
    if (status === 'conflict' || (status === 'missing' && !method)) return;
    return { owner, member, method, isStatic, status };
  }

  /** @param {Program} program @param {string} fileName @param {TextSpan} span */
  return function resolve(program, fileName, span) {
    const source = program.getSourceFile(fileName);
    if (!source) return;
    const checker = program.getTypeChecker();
    const name = findName(source, span);
    if (!name) return;
    const declarations = checker.getSymbolAtLocation(name)?.getDeclarations();
    if (!declarations?.length) return;
    let identity;
    // Gecko can put a single WebIDL marker on the first overload. Only
    // signatures in the same declaration scope may share that evidence.
    /** @type {Map<Node, boolean>} */
    const markedScopes = new Map();
    for (const declaration of declarations) {
      const candidate = identify(program, declaration, declarations);
      if (!candidate) return;
      if (identity && (candidate.owner !== identity.owner || candidate.member !== identity.member ||
          candidate.isStatic !== identity.isStatic || candidate.method !== identity.method)) return;
      identity = candidate;
      if (candidate.method && !markedScopes.get(declaration.parent)) {
        markedScopes.set(declaration.parent, candidate.status === 'verified');
      }
    }
    for (const marked of markedScopes.values()) {
      if (!marked) return;
    }
    return identity;
  };
}

module.exports = { createResolver };
