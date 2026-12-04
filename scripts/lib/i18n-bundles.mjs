import ts from 'typescript';

/** Recognize literal JSON catalogs and bundler-hoisted string bindings, without executing app code. */
export function catalogsIn(sourceText, expected) {
  const source = ts.createSourceFile('bundle.js', sourceText, ts.ScriptTarget.Latest, true);
  const found = new Set();
  const scopeBindings = new Map();
  function bindings(scope) {
    if (!scopeBindings.has(scope)) {
      const map = new Map();
      for (const statement of scope.statements) if (ts.isVariableStatement(statement)) {
        for (const declaration of statement.declarationList.declarations) if (ts.isIdentifier(declaration.name)) map.set(declaration.name.text, declaration.initializer);
      }
      scopeBindings.set(scope, map);
    }
    return scopeBindings.get(scope);
  }
  function stringValue(node, seen = new Set()) {
    if (!node || seen.has(node)) return undefined;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
    if (!ts.isIdentifier(node)) return undefined;
    seen = new Set(seen).add(node);
    for (let scope = node.parent; scope; scope = scope.parent) {
      if (!ts.isSourceFile(scope) && !ts.isBlock(scope)) continue;
      if (bindings(scope).has(node.text)) return stringValue(bindings(scope).get(node.text), seen);
    }
    return undefined;
  }
  function visit(node) {
    if (ts.isObjectLiteralExpression(node)) {
      const object = {};
      for (const property of node.properties) {
        const value = ts.isPropertyAssignment(property) ? stringValue(property.initializer)
          : ts.isShorthandPropertyAssignment(property) ? stringValue(property.name) : undefined;
        if (typeof value === 'string') object[property.name.text] = value;
      }
      for (const [code, catalog] of expected) {
        if (node.properties.length === Object.keys(catalog).length && Object.keys(object).length === Object.keys(catalog).length
          && Object.entries(catalog).every(([key, value]) => object[key] === value)) found.add(code);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return found;
}
