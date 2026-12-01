// Prompt conventions follow the Pygments terminal-session lexers. A prompt
// recognized in unstructured text only identifies a candidate for review.
// https://pygments.org/docs/terminal-sessions/
const scripts = {
  bash: 'bash', sh: 'bash', shell: 'bash', shellscript: 'bash',
  powershell: 'powershell', pwsh: 'powershell', ps1: 'powershell',
  cmd: 'cmd', dos: 'cmd', bat: 'cmd', batch: 'cmd',
};
const sessions = {
  console: 'bash', 'shell-session': 'bash', shellsession: 'bash', 'bash-session': 'bash',
  'powershell-session': 'powershell', 'pwsh-session': 'powershell', ps1con: 'powershell',
  'cmd-session': 'cmd',
};
const prompts = {
  bash: /^ {0,3}(?:(?:\([^()\s]+\) )?(?:[\w.-]+@[\w.-]+:[^\r\n$#]*|(?:ba|z)?sh[-.\d]*))?(?:\$|❯)[ \t](.*)$|^ {0,3}[\w.-]+@[\w.-]+:[^\r\n$#]*#[ \t](.*)$/,
  powershell: /^ {0,3}(?:\[[^\]]+\]: )?PS(?: [^>]+)?>[ \t]?(.*)$/i,
  cmd: /^ {0,3}[a-z]:\\[^>]*>[ \t]?(.*)$/i,
};
const secondary = {bash: '> ', powershell: '>> ', cmd: 'More? '};
const lineSplices = {
  bash: /(?:^|[^\\])(?:\\\\)*\\$/,
  powershell: /(?:^|[^`])(?:``)*`$/,
  cmd: /(?:^|[^\^])(?:\^\^)*\^$/,
};
const outputLanguages = new Set(['output', 'terminal-output', 'console-output']);
const rootPrompt = /^ {0,3}#[ \t](.*)$/;

export function codeLanguage(classes) {
  return classes.map(value => /^language-([a-z0-9_+#.-]+)$/i.exec(value)?.[1]).find(Boolean);
}

function commandAtPrompt(line, shell, root = false) {
  const match = prompts[shell].exec(line);
  return match?.[1] ?? match?.[2] ?? (root ? rootPrompt.exec(line)?.[1] : undefined);
}

export function shellExample(language, source, {withPositions = false} = {}) {
  if (outputLanguages.has(language)) return {kind: 'output'};
  const session = Object.hasOwn(sessions, language);
  const shell = session ? sessions[language] : Object.hasOwn(scripts, language) ? scripts[language] : null;
  if (!shell) return null;
  const raw = source.replace(/\r\n/g, '\n');
  const ambiguous = {kind: 'ambiguous'};
  if (/[\x00-\x08\x0b-\x1f\x7f]/.test(raw)) return ambiguous;
  const lines = raw.split('\n');
  const first = lines.findIndex(line => line.trim());
  const root = session && shell === 'bash';
  const otherShell = line => Object.keys(prompts).some(candidate =>
    candidate !== shell && commandAtPrompt(line, candidate) !== undefined);
  if (first === -1) return session ? ambiguous : {kind: 'script', shell, source};
  if (commandAtPrompt(lines[first], shell, root) === undefined) {
    if (session || otherShell(lines[first]) || (language === 'shell' &&
        (rootPrompt.test(lines[first]) ||
          lines.slice(first + 1).some(line => commandAtPrompt(line, shell) !== undefined)))) return ambiguous;
    return {kind: 'script', shell, source};
  }
  const commands = [];
  const commandLines = withPositions ? [] : null;
  function addCommand(part, line) {
    commands.push(part);
    commandLines?.push({line, prefixLength: lines[line].length - part.length});
  }
  let continued = false;
  let heredoc = null;
  for (const [index, line] of lines.entries()) {
    if (index < first) continue;
    const hasSecondaryPrompt = line.startsWith(secondary[shell]);
    if (continued || heredoc) {
      if (!hasSecondaryPrompt) return ambiguous;
      const part = line.slice(secondary[shell].length);
      addCommand(part, index);
      continued = !heredoc && lineSplices[shell].test(part);
      if (heredoc && (heredoc.stripTabs ? part.replace(/^\t+/, '') : part) === heredoc.end) heredoc = null;
      continue;
    }
    const command = commandAtPrompt(line, shell, root);
    if (command === undefined) {
      if (otherShell(line) || hasSecondaryPrompt) return ambiguous;
      continue;
    }
    if (!command.trim()) continue;
    addCommand(command, index);
    continued = lineSplices[shell].test(command);
    if (shell === 'bash' && command.includes('<<') && !command.includes('<<<')) {
      const end = /(?:^|\s)<<(-)?\s*(['"]?)([\w.-]+)\2\s*$/.exec(command);
      if (!end) return ambiguous;
      heredoc = {end: end[3], stripTabs: Boolean(end[1])};
    }
  }
  return commands.length && !continued && !heredoc
    ? {kind: 'transcript', shell, source: commands.join('\n'), ...(commandLines && {commandLines})}
    : ambiguous;
}
