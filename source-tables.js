// Recover tables stored as paragraphs with escaped row breaks. Work with
// offsets so both the compiler and the reader can preserve inline content.
const escapedBreak = /(?<!\\)\\(?:r\\)?n/;
const lineBreak = /\r?\n|(?<!\\)\\(?:r\\)?n/g;

function pipeCells(line) {
  const text = line.text.trim();
  if (!text.startsWith('|')) return null;
  const offset = line.from + line.text.indexOf(text);
  const pipes = [...text.matchAll(/(?<!\\)\|/g)].map(match => match.index);
  if (pipes.at(-1) !== text.length - 1 || pipes.length < 2) return null;
  return pipes.slice(1).map((end, i) => ({from: offset + pipes[i] + 1, to: offset + end}));
}

export function escapedPipeTables(text) {
  if (!escapedBreak.test(text) || !text.includes('|')) return [];
  const lines = [];
  let from = 0;
  for (const match of text.matchAll(lineBreak)) {
    lines.push({text: text.slice(from, match.index), from, to: match.index, break: match[0]});
    from = match.index + match[0].length;
  }
  lines.push({text: text.slice(from), from, to: text.length, break: ''});
  const tables = [];
  for (let i = 0; i + 2 < lines.length; i++) {
    const header = pipeCells(lines[i]), rule = pipeCells(lines[i + 1]);
    if (!header || !rule || header.length !== rule.length) continue;
    const markers = rule.map(cell => text.slice(cell.from, cell.to).trim());
    if (markers.some(marker => !/^:?-{3,}:?$/.test(marker))) continue;
    const rows = [];
    let end = i + 2;
    for (; end < lines.length; end++) {
      const cells = pipeCells(lines[end]);
      if (!cells || cells.length !== header.length) break;
      rows.push(cells);
    }
    if (!rows.length || !lines.slice(i, end - 1).some(line => escapedBreak.test(line.break))) continue;
    let left = i - 1;
    while (left >= 0 && !lines[left].text.trim()) left--;
    let right = end;
    while (right < lines.length && !lines[right].text.trim()) right++;
    const align = markers.map(marker => marker.endsWith(':') ? (marker.startsWith(':') ? 'center' : 'right')
      : (marker.startsWith(':') ? 'left' : ''));
    tables.push({from: Math.max(tables.at(-1)?.to ?? 0, left < 0 ? 0 : lines[left].to),
      to: right < lines.length ? lines[right].from : text.length,
      lines: lines.slice(i, end), header, rows, align});
    i = end - 1;
  }
  return tables;
}

export function normalizeEscapedPipeTables(source, projection = source) {
  const tables = escapedPipeTables(projection);
  let result = '', from = 0;
  for (const table of tables) {
    result += source.slice(from, table.from) + '\n\n';
    result += table.lines.map(line => source.slice(line.from, line.to)).join('\n') + '\n\n';
    from = table.to;
  }
  return tables.length ? result + source.slice(from) : source;
}

function restoreParagraphTables(paragraph) {
  let projection = '';
  const spans = Array.from(paragraph.childNodes, node => {
    const from = projection.length;
    projection += node.nodeType === 3 ? node.data : '\uFFFC';
    return {node, from, to: projection.length};
  });
  const tables = escapedPipeTables(projection);
  if (!tables.length) return;
  const doc = paragraph.ownerDocument, replacement = doc.createDocumentFragment();
  const excerpt = (parent, from, to) => {
    for (const item of spans) {
      if (item.to <= from || item.from >= to) continue;
      if (item.node.nodeType === 3) {
        parent.append(item.node.data.slice(Math.max(0, from - item.from), to - item.from));
      } else parent.append(item.node);
    }
  };
  const prose = (from, to) => {
    if (!projection.slice(from, to).trim()) return;
    const part = paragraph.cloneNode(false);
    part.removeAttribute('id');
    excerpt(part, from, to);
    replacement.append(part);
  };
  let from = 0;
  for (const model of tables) {
    prose(from, model.from);
    const table = doc.createElement('table');
    const appendRow = (row, cells, heading) => cells.forEach((cell, column) => {
      const node = doc.createElement(heading ? 'th' : 'td');
      if (heading) node.scope = 'col';
      if (model.align[column]) node.setAttribute('align', model.align[column]);
      const value = projection.slice(cell.from, cell.to);
      excerpt(node, cell.from + value.length - value.trimStart().length, cell.from + value.trimEnd().length);
      row.append(node);
    });
    appendRow(table.createTHead().insertRow(), model.header, true);
    const body = table.createTBody();
    for (const row of model.rows) appendRow(body.insertRow(), row, false);
    replacement.append(table);
    from = model.to;
  }
  prose(from, projection.length);
  if (paragraph.id) replacement.firstElementChild.id = paragraph.id;
  paragraph.replaceWith(replacement);
}

export function enhanceSourceTables(root, label) {
  for (const paragraph of root.querySelectorAll('p')) {
    if (!paragraph.closest('pre,code,table,button') && paragraph.textContent.includes('\\n')) {
      restoreParagraphTables(paragraph);
    }
  }
  for (const table of root.querySelectorAll('table')) {
    if (table.closest('.sourceTable')) continue;
    const frame = table.ownerDocument.createElement('div');
    frame.className = 'sourceTable';
    frame.tabIndex = 0;
    frame.setAttribute('role', 'region');
    frame.setAttribute('aria-label', table.caption?.textContent.trim() || label);
    table.before(frame);
    frame.append(table);
  }
}
