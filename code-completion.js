import {executionSyntax} from './vendor/code-blocks/editor.js?v=39a7fd3e234565ee';

function children(node) {
  const result = [];
  for (let child = node?.firstChild; child; child = child.nextSibling) result.push(child);
  return result;
}

function hasSyntaxError(node) {
  const cursor = node.cursor();
  do {
    if (cursor.type.isError) return true;
  } while (cursor.next());
  return false;
}

const text = (source, node) => node ? source.slice(node.from, node.to) : '';
const javaTypes = new Set(['ClassDeclaration', 'EnumDeclaration', 'InterfaceDeclaration', 'RecordDeclaration']);
const javaHeaders = new Set(['PackageDeclaration', 'ImportDeclaration', 'LineComment', 'BlockComment']);

function javaMain(method, source) {
  const modifiers = method.getChild('Modifiers');
  const parameters = children(method.getChild('FormalParameters'))
    .filter(node => node.name === 'FormalParameter' || node.name === 'SpreadParameter');
  const [parameter] = parameters;
  if (!method.getChild('Block') || !modifiers?.getChild('public') || !modifiers.getChild('static') ||
      !method.getChild('void') || text(source, method.getChild('Definition')) !== 'main' ||
      parameters.length !== 1) return false;
  const array = parameter.getChild('ArrayType');
  const type = array?.firstChild || parameter.getChild('TypeName') || parameter.getChild('ScopedTypeName');
  const dimensions = [...(array?.getChildren('Dimension') || []), ...parameter.getChildren('Dimension')]
    .reduce((count, dimension) => count + dimension.getChildren('[').length, 0);
  return /^(?:java\.lang\.)?String$/.test(text(source, type).replace(/\s/g, '')) &&
    dimensions + Number(parameter.name === 'SpreadParameter') === 1;
}

function javaHasMain(type, source) {
  return javaTypes.has(type.name) && children(type).some(body => body.name.endsWith('Body') &&
    body.getChildren('MethodDeclaration').some(method => javaMain(method, source)));
}

function prefixEnd(root, belongsToPrefix) {
  return children(root).find(node => !belongsToPrefix(node))?.from ?? root.to;
}

function executableStatement(node) {
  return node.name === 'Block' || node.name.endsWith('Statement') &&
    !['EmptyStatement', 'LabeledStatement'].includes(node.name);
}

function wrap(source, offset, opening, closing) {
  return source.slice(0, offset) + '\n' + opening + '\n' + source.slice(offset) + '\n' + closing + '\n';
}

export function javaEditorSource(source, type, root = executionSyntax('java', source)) {
  if (!['java-class', 'java-main'].includes(type)) return {source, offset: 0, added: 0};
  const offset = prefixEnd(root, node => javaHeaders.has(node.name));
  let name = 'GraspMemoExample';
  while (source.includes(name)) name += '_';
  const locals = new Set(children(root).flatMap(node => node.getChildren('VariableDeclarator'))
    .map(node => text(source, node.getChild('Definition'))));
  let args = 'args';
  while (locals.has(args)) args += '_';
  const [opening, closing] = type === 'java-class'
    ? [`public class ${name} {`, '}']
    : [`public class ${name} {\npublic static void main(java.lang.String[] ${args}) throws Exception {`, '}\n}'];
  return {source: wrap(source, offset, opening, closing), offset, added: opening.length + 2};
}

function completeJava(source, type, root) {
  return javaEditorSource(source, type, root).source;
}

function classifyJava(source) {
  const root = executionSyntax('java', source);
  const top = children(root).filter(node => !javaHeaders.has(node.name) && node.name !== ';');
  if (top.length && top.every(node => javaTypes.has(node.name))) return 'as-written';

  const memberProgram = completeJava(source, 'java-class', root);
  const memberTree = executionSyntax('java', memberProgram);
  if (!hasSyntaxError(memberTree) && children(memberTree).some(node => javaHasMain(node, memberProgram))) return 'java-class';

  if (top.some(node => node.name === 'LocalVariableDeclaration' &&
      /\b(?:static|private|protected|public|transient|volatile)\b/.test(text(source, node.getChild('Modifiers'))))) return null;
  if (!top.some(node => executableStatement(node) || node.name === 'LocalVariableDeclaration')) return null;
  const statementProgram = completeJava(source, 'java-main', root);
  const statementTree = executionSyntax('java', statementProgram);
  return hasSyntaxError(statementTree) ? null : 'java-main';
}

// Select the filename from a top-level declaration, never from comments,
// strings or nested types. javac launches the class named by the entry file.
function javaFileStem(root, source) {
  const types = children(root).filter(node => javaTypes.has(node.name));
  const entry = types.find(node => node.getChild('Modifiers')?.getChild('public')) ||
    types.find(node => javaHasMain(node, source)) || types[0];
  const name = text(source, entry?.getChild('Definition'));
  return /^[A-Za-z_][A-Za-z0-9_]{0,99}$/.test(name) ? name : undefined;
}

export function editorProgram(runtime, source) {
  const completion = codeCompletion(runtime);
  const type = completion?.classify(source);
  let program = type && type !== 'as-written' ? completion.complete(source, type) : source;
  if (runtime !== 'java') return {source: program};
  let root = executionSyntax('java', program);
  if (!type && !children(root).some(node => javaTypes.has(node.name))) {
    // A method or field may need a class even when no call can be inferred.
    const wrapped = completeJava(source, 'java-class', root);
    const tree = executionSyntax('java', wrapped);
    const body = tree.getChild('ClassDeclaration')?.getChild('ClassBody');
    if (!hasSyntaxError(tree) && (body?.getChild('MethodDeclaration') || body?.getChild('FieldDeclaration'))) {
      root = tree;
      program = wrapped;
    }
  }
  return {source: program, stem: javaFileStem(root, program)};
}

function isCDirective(node) {
  return node.name.startsWith('Preproc') || ['LineComment', 'BlockComment'].includes(node.name);
}

function completeC(source, type, root = executionSyntax('c', source)) {
  if (type === 'as-written') return source;
  return wrap(source, prefixEnd(root, isCDirective), 'int main(void) {', '}');
}

function classifyC(source) {
  const root = executionSyntax('c', source);
  if (hasSyntaxError(root)) return null;
  const definitions = root.getChildren('FunctionDefinition');
  if (definitions.some(node => text(source,
    node.getChild('FunctionDeclarator')?.getChild('Identifier')) === 'main')) return 'as-written';

  // A leading header provides context for a fragment. Leave declarations
  // without a runnable body and ambiguous excerpts to the verified cases.
  const top = children(root);
  if (definitions.length || !top.some(node => node.name === 'PreprocDirective') ||
      !top.some(executableStatement)) return null;
  const program = completeC(source, 'c-main', root);
  return hasSyntaxError(executionSyntax('c', program)) ? null : 'c-main';
}

const languages = {
  java: {classify: classifyJava, complete: completeJava},
  c: {classify: classifyC, complete: completeC},
  cpp: {classify: classifyC, complete: completeC},
};

export function codeCompletion(runtime) {
  return Object.hasOwn(languages, runtime) ? languages[runtime] : undefined;
}
