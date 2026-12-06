export const topicCutColorPreference = 'graspmemoedu:topic-notes:color-cut';
let cutColorEnabled = true;

export function topicCutColorEnabled() {
  try { return localStorage.getItem(topicCutColorPreference) !== 'off'; }
  catch { return cutColorEnabled; }
}

export function setTopicCutColorEnabled(enabled) {
  cutColorEnabled = enabled;
  try { localStorage.setItem(topicCutColorPreference, enabled ? 'on' : 'off'); }
  catch { /* Keep the preference for this page session. */ }
}

export function outlineFrame({origin, title, document, editable, mode, language, onMessage}) {
  const frame = window.document.createElement('iframe');
  frame.title = title;
  frame.sandbox = 'allow-scripts allow-same-origin allow-downloads';
  frame.referrerPolicy = 'no-referrer';
  const url = new URL('/topic-editor/', origin);
  const {port1, port2} = new MessageChannel();
  port1.onmessage = ({data}) => {
    if (mode === 'notes' && data?.type === 'open-note-link') {
      if (!frame.isConnected || !navigator.userActivation?.isActive || typeof data.href !== 'string') return;
      let link;
      try { link = new URL(data.href); }
      catch { return; }
      if (['http:', 'https:', 'mailto:', 'tel:'].includes(link.protocol) && !link.username && !link.password) {
        window.open(link.href, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    onMessage(data);
  };
  let loaded = false, connected = false;
  const connect = () => {
    if (!loaded || document === undefined || connected) return;
    connected = true;
    frame.contentWindow.postMessage({channel: 'graspmemoedu-tine-v1', document, editable, mode, language,
      ...(mode === 'notes' ? {colorTopicCuts: topicCutColorEnabled(), openNoteLinks: true} : {})},
      url.origin, [port2]);
  };
  const open = outline => { document = outline; connect(); };
  frame.addEventListener('load', () => { loaded = true; connect(); }, {once: true});
  frame.src = url.href;
  return {frame, port: port1, open};
}

// Keep annotation comments interoperable with clients that store or merge Markdown strings.
export function outlineFromComment(value, title) {
  const blocks = [], parents = [];
  function add(text, depth) {
    depth = Math.min(depth, parents.length);
    const block = {id: crypto.randomUUID(), parent_id: parents[depth - 1]?.id ?? null, kind: 'bullet', text};
    parents.splice(depth, parents.length, block);
    blocks.push(block);
  }
  if (value && !/^- /m.test(value)) add(value, 0);
  else if (value) {
    let plain = [];
    const flush = () => {
      const text = plain.join('\n').replace(/^\n+|\n+$/g, '');
      if (text.trim()) add(text, 0);
      plain = [];
    };
    for (const line of value.split('\n')) {
      const bullet = /^(\t*)- (.*)$/.exec(line);
      const continuation = /^(\t*)  (.*)$/.exec(line);
      if (bullet) {
        flush();
        add(bullet[2], bullet[1].length);
      } else if (continuation && !plain.length && parents.at(-1) && continuation[1].length === parents.length - 1) {
        parents.at(-1).text += '\n' + continuation[2];
      } else plain.push(line);
    }
    flush();
  }
  return {format: 'topic-outline-v1', title, blocks};
}

export function commentFromOutline({blocks}) {
  const used = new Set();
  for (const block of [...blocks].reverse()) {
    if (block.text.trim() || used.has(block.id)) {
      used.add(block.id);
      if (block.parent_id) used.add(block.parent_id);
    }
  }
  const output = blocks.filter(block => used.has(block.id));
  if (output.length === 1 && !/^- /m.test(output[0].text)) return output[0].text;
  const depth = new Map();
  return output.map(block => {
    const level = (depth.get(block.parent_id) ?? -1) + 1;
    const indent = '\t'.repeat(level);
    depth.set(block.id, level);
    const [first, ...rest] = block.text.split('\n');
    return indent + '- ' + first + rest.map(line => '\n' + indent + '  ' + line).join('');
  }).join('\n');
}
