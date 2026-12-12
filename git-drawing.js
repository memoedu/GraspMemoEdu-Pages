// Drawing tools operate only on the visible state. They never inspect a solution.

const copy = obj => JSON.parse(JSON.stringify(obj));
const tip = repo => repo.branches[repo.head] || repo.head;
function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}
function refName(repo, raw) {
  const name = raw.trim();
  requireValue(/^(?:o\/)?[A-Za-z][\w.-]*$/.test(name) && name !== 'HEAD' &&
    !Object.hasOwn(repo.nodes, name) && !Object.hasOwn(Object.prototype, name), '请填写有效的分支名或标签名。');
  return name;
}
function node(repo, id) {
  requireValue(repo && Object.hasOwn(repo.nodes, id), '请先选一个提交节点。');
  return id;
}
function move(repo, id) {
  if (Object.hasOwn(repo.branches, repo.head)) repo.branches[repo.head] = id;
  else repo.head = id;
}
function nextId(board, source) {
  const keys = new Set([...Object.keys(board.local?.nodes || {}), ...Object.keys(board.remote?.nodes || {})]);
  if (source) {
    let id = source + "'";
    while (keys.has(id)) id += "'";
    return id;
  }
  return 'C' + (1 + Math.max(...Array.from(keys, k => parseInt(k.slice(1), 10))));
}
function transfer(from, to, id) {
  node(from, id);
  if (Object.hasOwn(to.nodes, id)) return;
  for (const parent of from.nodes[id]) transfer(from, to, parent);
  to.nodes[id] = [...from.nodes[id]];
  if (from.changed[id]) to.changed[id] = [...from.changed[id]];
}
export function editGraph(board, action) {
  const out = copy(board);
  const {local, remote} = out;
  const repo = out[action.side || 'local'];
  const {type, target, source} = action;
  requireValue(repo || type === 'clone', '先在本地建立仓库。');
  switch (type) {
    case 'commit':
    case 'duplicate':
    case 'merge': {
      const parent = node(repo, target || tip(repo));
      const id = nextId(out, type === 'duplicate' ? node(repo, source) : null);
      const parents = [parent];
      if (type === 'merge') {
        requireValue(parent !== source, '合并需要两个不同的父提交。');
        parents.push(node(repo, source));
      }
      repo.nodes[id] = parents;
      if (type === 'commit') {
        const staged = Object.keys(repo.files).filter(f => repo.files[f] === 'staged').sort();
        if (staged.length) repo.changed[id] = staged;
        for (const file of staged) delete repo.files[file];
      } else if (type === 'duplicate' && repo.changed[source]) {
        repo.changed[id] = [...repo.changed[source]];
      }
      if (action.advance !== false) move(repo, id);
      break;
    }
    case 'branch': {
      const name = refName(repo, action.name);
      requireValue(!Object.hasOwn(repo.tags, name), '已有同名标签。');
      repo.branches[name] = node(repo, target);
      if (action.attach) repo.head = name;
      if (action.track) {
        requireValue(Object.hasOwn(repo.branches, action.track) && action.track.startsWith('o/'), '请选择上游引用。');
        repo.upstream[name] = action.track;
      }
      break;
    }
    case 'head':
      requireValue((Object.hasOwn(repo.branches, target) && !target.startsWith('o/')) ||
        Object.hasOwn(repo.nodes, target), '请选择本地分支或提交。');
      repo.head = target;
      break;
    case 'tag': {
      const name = refName(repo, action.name);
      requireValue(!Object.hasOwn(repo.branches, name), '已有同名分支。');
      repo.tags[name] = node(repo, target);
      break;
    }
    case 'file':
      requireValue(Object.hasOwn(repo.files, action.name), '请选择有修改的文件。');
      if (target === 'discard') delete repo.files[action.name];
      else {
        requireValue(['modified','staged'].includes(target), '未知文件状态。');
        repo.files[action.name] = target;
      }
      break;
    case 'clone': {
      requireValue(remote && !local, '当前不能克隆。');
      const fresh = copy(remote);
      fresh.branches = {[remote.head]: tip(remote)};
      for (const [key, val] of Object.entries(remote.branches)) fresh.branches['o/' + key] = val;
      fresh.upstream = {[remote.head]: 'o/' + remote.head};
      out.local = fresh;
      break;
    }
    case 'fetch':
    case 'push': {
      requireValue(remote && local, '需要同时有本地与远端仓库。');
      const pushing = type === 'push';
      const from = pushing ? local : remote;
      const to = pushing ? remote : local;
      const name = refName(to, action.name);
      const fresh = !Object.hasOwn(to.branches, name);
      transfer(from, to, source);
      to.branches[name] = source;
      if (pushing) {
        local.branches['o/' + name] = source;
        if (fresh && local.branches[name]) local.upstream[name] = 'o/' + name;
      }
      break;
    }
    case 'removeRemote': {
      requireValue(remote && action.name !== remote.head && Object.hasOwn(remote.branches, action.name),
        '请选择可删除的远端分支。');
      delete remote.branches[action.name];
      const tracking = 'o/' + action.name;
      delete local.branches[tracking];
      for (const [name, ref] of Object.entries(local.upstream)) if (ref === tracking) delete local.upstream[name];
      break;
    }
    default: throw new Error('未知画图操作。');
  }
  requireValue(JSON.stringify(out) !== JSON.stringify(board), '位置没有改变，请换一个目标。');
  return out;
}
