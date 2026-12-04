import ts from 'typescript';
import { uiStrings, neutral } from './i18n-renderer.mjs';

const fields = new Set(['title', 'label', 'description', 'message', 'body', 'detail', 'buttonLabel', 'actionLabel', 'dismissLabel', 'brandTag', 'error', 'aria-label', 'placeholder', 'alt']);
const technical = new Set(['JSON', 'CyberLauncher v']);
/** App-authored native copy; raw OS error expressions remain runtime data. */
export function nativeUiLiterals(source) {
  const findings = [];
  function visit(node) {
    if (ts.isCallExpression(node) && /^(?:console\.|displayDiagnostics\.write)/.test(node.expression.getText(source))) return;
    let filterName = false;
    if (ts.isPropertyAssignment(node) && node.name.text === 'name') {
      for (let parent = node.parent; parent; parent = parent.parent) {
        if (ts.isPropertyAssignment(parent) && parent.name.text === 'filters') { filterName = true; break; }
      }
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken
      && ts.isPropertyAccessExpression(node.left) && ['textContent', 'innerText', 'title'].includes(node.left.name.text)) {
      for (const literal of uiStrings(node.right)) if (!neutral(literal.text, false)) findings.push({ node: literal, text: literal.text, where: 'Native DOM text' });
    }
    if (ts.isPropertyAssignment(node) && node.name.text === 'buttons' && ts.isArrayLiteralExpression(node.initializer)) {
      for (const button of node.initializer.elements) for (const literal of uiStrings(button)) if (!neutral(literal.text, false)) findings.push({ node: literal, text: literal.text, where: 'Native dialog button' });
    }
    if (ts.isPropertyAssignment(node) && (fields.has(node.name.text) || filterName)) {
      for (const literal of uiStrings(node.initializer)) if (!neutral(literal.text, false) && !technical.has(literal.text)) {
        findings.push({ node: literal, text: literal.text, where: `Native ${node.name.text}` });
      }
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
      && ['setAttribute', 'showErrorBox', 'setToolTip'].includes(node.expression.name.text)) {
      const args = ['showErrorBox', 'setToolTip'].includes(node.expression.name.text) ? node.arguments
        : fields.has(node.arguments[0]?.text) ? [node.arguments[1]] : [];
      for (const arg of args) for (const literal of uiStrings(arg)) if (!neutral(literal.text, false)) findings.push({ node: literal, text: literal.text, where: 'Native attribute/dialog' });
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return findings;
}

/** Audit text and accessible attributes in literal/generated HTML, without executing it. */
export function htmlUiLiterals(html) {
  const findings = [];
  const markup = html.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  // Interpolation slots are masked by the TS AST caller before reaching this scanner.
  for (const match of markup.matchAll(/(?:^|>)([^<]+)(?=<|$)/g)) {
    const value = match[1].replaceAll('__I18N_SLOT__', '').trim();
    if (!neutral(value, false) && !/^(?:✧\s*)?CyberLauncher(?:\s*[·/]\s*CyberBot)?$|^CyberGems$/i.test(value)) findings.push({ text: value, where: 'HTML text' });
  }
  for (const match of markup.matchAll(/\b(title|aria-label|aria-description|placeholder|alt)\s*=\s*(["'])(.*?)\2/gi)) {
    const value = match[3].replaceAll('__I18N_SLOT__', '').trim();
    if (!neutral(value, true)) findings.push({ text: value, where: `HTML ${match[1]}` });
  }
  return findings;
}

export function generatedHtmlLiterals(source) {
  const findings = [];
  function visit(node) {
    let html;
    if (ts.isTemplateExpression(node)) html = node.head.text + node.templateSpans.map(s => '__I18N_SLOT__' + s.literal.text).join('');
    else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) html = node.text;
    if (html && /<[a-z][^>]*>/i.test(html)) {
      for (const finding of htmlUiLiterals(html)) findings.push({ ...finding, node });
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return findings;
}
