const notebooksPath = 'notebooks';
const fileLimit = 10 * 1024 * 1024;

export const notebookHref = id => '#/free-study/code?notebook=' + encodeURIComponent(id ?? 'library');
export const joined = value => Array.isArray(value) ? value.join('') : (typeof value === 'string' ? value : '');
export const notebookPath = notebooksPath;

export function sourceBytes(original) {
  return Uint8Array.fromBase64 ? Uint8Array.fromBase64(original) : Uint8Array.from(atob(original), char => char.charCodeAt(0));
}

export function decodeNotebook(original) {
  return JSON.parse(new TextDecoder().decode(sourceBytes(original)));
}

// Start from the full projected notebook even when only one block was opened.
// Personal edits take precedence. Never attach a result to different code.
export function editedNotebook(copy, drafts, outputs, compatibleCells) {
  if (compatibleCells) {
    copy.metadata ??= {};
    delete copy.metadata.widgets;
    copy.metadata.kernelspec = {name:'python3', language:'python', display_name:'Python 3'};
  }
  copy.cells.forEach((cell, index) => {
    if (cell.cell_type !== 'code') return;
    const run = outputs.get(index);
    const source = drafts.get(index) ?? joined(compatibleCells?.[index]?.source ?? cell.source);
    if (!compatibleCells && source === joined(cell.source) && run?.source !== source) return;
    Object.assign(cell, {source, outputs: run?.source === source ? run.saved : [], execution_count: null});
  });
  return copy;
}

function encodeBytes(bytes) {
  if (bytes.toBase64) return bytes.toBase64();
  let binary = '';
  for (let index = 0; index < bytes.length; index += 8192) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 8192));
  }
  return btoa(binary);
}

export async function importNotebook(request, {file, githubSource = ''}) {
  if (file.size > fileLimit) throw new Error('笔记本文件超过 10 MiB。');
  return request(notebooksPath, {method: 'POST', timeout: 55_000,
    body: {name: file.name, github_source: githubSource, original: encodeBytes(new Uint8Array(await file.arrayBuffer()))}});
}

export function githubNotebook(source) {
  const url = new URL(source.trim());
  if (url.protocol !== 'https:' || url.port || url.username || url.password) throw new Error('请输入 HTTPS 笔记本链接。');
  const path = url.pathname.split('/').slice(1);
  let parts;
  if (url.hostname === 'colab.research.google.com' && path[0] === 'github' && path[3] === 'blob') {
    parts = [...path.slice(1, 3), ...path.slice(4)];
  } else if (url.hostname === 'github.com' && path[2] === 'blob') {
    parts = [...path.slice(0, 2), ...path.slice(3)];
  } else if (url.hostname === 'raw.githubusercontent.com') {
    parts = path;
  }
  if (!parts || parts.length < 4 || parts.some(part => !part || /^(?:\.|%2e){1,2}$/i.test(part))) {
    throw new Error('云端硬盘或私有笔记本请先在 Colab 下载 .ipynb，再上传文件。');
  }
  const name = decodeURIComponent(parts.at(-1));
  if (!/\.ipynb$/i.test(name)) throw new Error('链接需要指向 .ipynb 文件。');
  return {url: 'https://raw.githubusercontent.com/' + parts.join('/'), name};
}

export async function fetchNotebook(source) {
  const {url, name} = githubNotebook(source);
  const response = await fetch(url, {credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(22_000)});
  if (!response.ok || !response.body) throw new Error('无法读取 GitHub 原件，请在 Colab 下载后上传。');
  const chunks = [];
  let length = 0;
  const reader = response.body.getReader();
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > fileLimit) {
        await reader.cancel();
        throw new Error('笔记本文件超过 10 MiB。');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return {file: new File(chunks, name), githubSource: url};
}

export function downloadNotebook(bytes, name) {
  const url = URL.createObjectURL(new Blob([bytes], {type: 'application/x-ipynb+json'}));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
