export function whiteboardDiagnostic(operation, outcome, details = {}) {
  const record = {at: new Date().toISOString(), operation, outcome, ...details};
  try {
    const key = 'graspmemoedu:whiteboard-diagnostics';
    const recent = JSON.parse(localStorage.getItem(key) || '[]');
    localStorage.setItem(key, JSON.stringify([...recent.slice(-49), record]));
  } catch { /* Storage can be disabled in the browser. */ }
}

export async function formulaLatex(text, originalLatex, knownMath = false) {
  if (originalLatex) return originalLatex;
  const source = text.trim();
  if (/^\$\$[\s\S]+\$\$$/.test(source)) return source.slice(2, -2);
  if (/^\$[^$]+\$$/.test(source)) return source.slice(1, -1);
  if (/^\\(?:\(|\[)/.test(source) && /\\(?:\)|\])$/.test(source)) return source.slice(2, -2);
  if (/\\(?:[a-zA-Z]+|\\)/.test(source)) return source;
  if (!/^[\p{L}\p{M}\d\s_+*/^%.,()[\]=!<>×÷−≤≥≠-]+$/u.test(source) ||
      (!knownMath && !/[\d+*/^%()[\]=<>×÷≤≥≠]/u.test(source))) return '';
  const {parse} = await import('./vendor/calculator/core.mjs?v=f93d889cc78ac3e6');
  const handler = (node, options) => {
    if (node.isArrayNode && node.items.every(item => !item.isArrayNode)) {
      return '\\begin{bmatrix}' + node.items.map(item => item.toTex(options)).join('&') + '\\end{bmatrix}';
    }
    if (node.isSymbolNode && /^[\p{L}]+_\d+$/u.test(node.name)) {
      return node.name.replace(/_(\d+)$/, '_{$1}');
    }
  };
  const parts = source.replaceAll('×', '*').replaceAll('÷', '/').replaceAll('−', '-')
    .split(/(<=|>=|!=|==|[=<>≤≥≠])/u);
  const relations = {'<=': '\\le', '>=': '\\ge', '!=': '\\ne', '≤': '\\le', '≥': '\\ge', '≠': '\\ne', '==': '='};
  try {
    return parts.map((part, index) => index % 2 ? (relations[part] || part) + ' ' :
      part.trim() ? parse(part).toTex({handler, parenthesis: 'keep'}) : '').join('');
  } catch {
    return '';
  }
}

export const prepareBoardFormula = () => import('./vendor/whiteboard-svg/renderer.mjs?v=f93d889cc78ac3e6');

export async function boardFormula(text, originalLatex) {
  const latex = await formulaLatex(text, originalLatex);
  if (!latex) return null;
  const {renderBoardFormula} = await prepareBoardFormula();
  return {text, formula: renderBoardFormula(latex)};
}
