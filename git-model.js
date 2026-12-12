// A bounded, in-memory teaching model. Input is parsed as graph operations only.
const own = (object, key) => Object.hasOwn(object, key);
const keys = Object.keys;
const tip = repo => repo.branches[repo.head] ?? repo.head;
const fail = (zh, en) => { throw Object.assign(new Error(zh), {english:en}); };
const syntax = () => fail('不支持这种写法。请查看支持的命令。', 'Unsupported syntax. Check the command list.');
function valid(name) {
  if (!/^[A-Za-z][\w./-]{0,39}$/.test(name) || name === 'HEAD' || /^c\d+$/i.test(name) ||
      name.startsWith('o/') || name.includes('..') || own(Object.prototype, name)) syntax();
  return name;
}

export function gitStart() {
  return {local:{nodes:{C0:[], C1:['C0']}, branches:{main:'C1'}, head:'main',
    upstream:{}, tags:{}, files:{}, changed:{}}, remote:null};
}

function resolve(repo, spec) {
  const hit = /^([^~^]+)((?:[~^]\d*)*)$/.exec(spec || '');
  if (!hit) syntax();
  const name = hit[1].replace(/^c(?=\d)/, 'C').replace(/^origin\//,'o/');
  let id = name === 'HEAD' ? tip(repo) : own(repo.branches,name) ? repo.branches[name] :
    own(repo.tags,name) ? repo.tags[name] : name;
  if (!own(repo.nodes,id)) fail('找不到引用 ' + name, 'Unknown reference ' + name);
  for (const [,kind,num] of hit[2].matchAll(/([~^])(\d*)/g)) {
    const n = Number(num || 1);
    if (kind === '^') id = n ? repo.nodes[id][n-1] : id;
    else for (let i=0; i<n && id; i++) id = repo.nodes[id][0];
    if (!id) fail('没有对应的父提交', 'No such parent');
  }
  return id;
}
function history(repo, end) {
  const seen = new Set();
  function visit(id) {
    if (seen.has(id)) return;
    seen.add(id);
    repo.nodes[id].forEach(visit);
  }
  visit(end);
  return seen;
}
function point(repo, id) {
  if (own(repo.branches,repo.head)) repo.branches[repo.head] = id;
  else repo.head = id;
}
function append(board, repo, parents, copyOf) {
  const ids = [...keys(board.local.nodes), ...keys(board.remote?.nodes || {})];
  const idSet = new Set(ids);
  let id = copyOf ? copyOf + "'" : 'C' + (Math.max(...ids.map(name=>parseInt(name.slice(1),10))) + 1);
  while (idSet.has(id)) id += "'";
  repo.nodes[id] = parents;
  if (copyOf && repo.changed[copyOf]) repo.changed[id] = [...repo.changed[copyOf]];
  point(repo,id);
  return id;
}
function merge(board, base, mode) {
  const r = board.local, from = tip(r);
  if (history(r,from).has(base)) return;
  if (mode !== 'merge' || !history(r,base).has(from)) {
    if (mode === 'rebase') {
      const path = [], ancestors = history(r,base);
      for (let id = from; id && !ancestors.has(id); id = r.nodes[id][0]) {
        if (r.nodes[id].length > 1) fail('暂不模拟跨合并节点的变基。','Rebase across merges is not supported.');
        path.unshift(id);
      }
      point(r,base);
      // A prime marks a replay of the same change in the teaching diagrams.
      const change = id => id.replace(/'+$/, '');
      const upstream = new Set([...ancestors].map(change));
      for (const id of path) if (!upstream.has(change(id))) append(board,r,[tip(r)],id);
    } else append(board,r,[from,base]);
  } else point(r,base);
}
function transfer(from, to, id, target, force = false) {
  const old = to.branches[target];
  if (old && !force && !history(from,id).has(old)) fail('不能快进，请先整合两边的历史。','Not a fast-forward. Integrate both histories first.');
  function copy(key) {
    if (own(to.nodes,key)) return;
    from.nodes[key].forEach(copy);
    to.nodes[key] = [...from.nodes[key]];
    if (from.changed[key]) to.changed[key] = [...from.changed[key]];
  }
  copy(id);
  to.branches[target] = id;
}
function sync(board, op, args) {
  const {local:r,remote:o} = board;
  const rebase = op === 'pull' && args[0] === '--rebase';
  if (rebase) args.shift();
  if (!o) fail('需要模拟远端仓库。先试 git fakeCreateRemote。','Create a simulated remote with git fakeCreateRemote.');
  if (args.length && (args.shift() !== 'origin' || args.length > 1)) syntax();
  const spec = args[0];
  if (spec?.startsWith('-') || (spec?.split(':').length || 0) > 2) syntax();
  if (!spec && op === 'fetch') {
    for (const name of keys(o.branches)) transfer(o,r,o.branches[name],'o/'+name);
    return;
  }
  const up = r.upstream[r.head]?.slice(2);
  const [source, dest] = (spec ?? (op === 'push' ? r.head : up ?? '')).split(':');
  if (dest !== undefined) valid(dest);
  if (!source) {
    if (!dest) syntax();
    if (op === 'fetch' && !own(r.branches,dest)) r.branches[dest] = tip(r);
    else if (op === 'push' && dest !== o.head && own(o.branches,dest)) {
      delete o.branches[dest];
      delete r.branches['o/'+dest];
      for (const [k,v] of Object.entries(r.upstream)) if (v === 'o/'+dest) delete r.upstream[k];
    } else syntax();
  } else if (op === 'push') {
    const name = valid(dest ?? (own(r.upstream,source) ? r.upstream[source].slice(2) : source));
    const fresh = !own(o.branches,name);
    const id = resolve(r,source);
    transfer(r,o,id,name);
    r.branches['o/'+name] = id;
    if (fresh && own(r.branches,name)) r.upstream[name] = 'o/'+name;
  } else {
    const id = resolve(o,source);
    if (own(o.branches,source)) transfer(o,r,id,'o/'+source);
    else if (!dest) syntax();
    if (dest === r.head) fail('不能取到当前分支。','Cannot fetch into the checked-out branch.');
    if (dest) transfer(o,r,id,dest);
    if (op === 'pull') merge(board,id,rebase?'rebase':'merge');
  }
}

// The optional "# C3,C5,C4" suffix supplies the picks from an interactive list.
export function gitStep(start, line) {
  const board = structuredClone(start);
  const r = board.local;
  if (line.length > 512 || /[;&|$<>\x00-\x1f]/.test(line)) syntax();
  const [body, order, ...extra] = line.trim().split(/\s+#\s*/);
  const [git, op, ...args] = body.split(/\s+/);
  if (extra.length || git !== 'git' || (order !== undefined && !(op === 'rebase' && args[0] === '-i'))) syntax();
  if (['branch','switch','checkout'].includes(op)) {
    for (let i=0; i<args.length; i++) args[i]=args[i].replace(/^origin\//,'o/');
  }
  const [a,b,c] = args;
  const check = (min,max = min) => { if (args.length < min || args.length > max) syntax(); };
  if (op === 'clone') {
    check(0);
    if (r || !board.remote) fail('请先选择克隆示例。','Select the clone example first.');
    const fresh = board.local = structuredClone(board.remote);
    fresh.branches = {[fresh.head]:tip(fresh)};
    for (const [name,id] of Object.entries(board.remote.branches)) fresh.branches['o/'+name] = id;
    fresh.upstream = {[fresh.head]:'o/'+fresh.head};
    return board;
  }
  if (!r) fail('先用 git clone 建立本地副本。','Start with git clone.');
  const current = tip(r);
  const create = (name, ref, force = false) => {
    valid(name);
    if (own(r.tags,name) || (!force && own(r.branches,name))) fail('名称已占用。','Name already in use.');
    r.branches[name] = resolve(r,ref || 'HEAD');
    if (ref?.startsWith('o/') && own(r.branches,ref) && !force) r.upstream[name] = ref;
  };
  switch (op) {
    case 'commit': {
      if (a === '-m' && b) check(2,40);
      else if (a !== '--amend' && a !== '-a') check(0);
      else check(1);
      const amend = a === '--amend';
      const files = keys(r.files).filter(f => a === '-a' || r.files[f] === 'staged').sort();
      if (keys(r.files).length && !files.length) fail('还没有暂存文件。','Nothing staged.');
      const id = append(board,r,amend?[...r.nodes[current]]:[current],amend?current:null);
      if (files.length) r.changed[id] = [...new Set([...(r.changed[id] || []),...files])].sort();
      files.forEach(f => delete r.files[f]);
      break;
    }
    case 'switch':
    case 'checkout':
      if (a === (op === 'switch' ? '-c':'-b')) { check(2,3); create(b,c); r.head=b; }
      else if (a === '--detach') { check(2); r.head=resolve(r,b); }
      else {
        check(1);
        if (own(r.branches,a) && !a.startsWith('o/')) r.head=a;
        else if (op === 'checkout') r.head=resolve(r,a);
        else fail('请选择本地分支，或用 --detach 指向提交。','Choose a branch or use --detach.');
      }
      break;
    case 'branch':
      if (a === '-f') { check(2,3); create(b,c,true); }
      else if (a === '-d' || a === '-D') {
        check(2); valid(b);
        if (b === r.head || !own(r.branches,b) || b === 'main') syntax();
        if (a === '-d' && !history(r,r.branches[r.upstream[b]] || current).has(r.branches[b]))
          fail('该分支还有未合并的提交。','This branch has unmerged commits.');
        delete r.branches[b]; delete r.upstream[b];
      } else if (a === '-u') {
        check(2,3);
        if (!b.startsWith('o/') || !own(r.branches,b) || !own(r.branches,c || r.head)) syntax();
        r.upstream[c || r.head] = b;
      } else { check(1,2); create(a,b); }
      break;
    case 'tag':
      check(1,2);
      if (a === '-d' && own(r.tags,b)) delete r.tags[b];
      else {
        valid(a);
        if (own(r.tags,a) || own(r.branches,a)) syntax();
        r.tags[a] = resolve(r,b || 'HEAD');
      }
      break;
    case 'merge':
      if (a === '--no-ff') { check(2); merge(board,resolve(r,b),a); }
      else { check(1); merge(board,resolve(r,a),'merge'); }
      break;
    case 'reset':
      check(1); point(r,resolve(r,a)); break;
    case 'revert':
    case 'cherry-pick':
      check(1,25);
      for (const id of args.map(x=>resolve(r,x))) append(board,r,[tip(r)],id);
      break;
    case 'rebase':
      if (a === '-i') {
        check(2);
        if (!order) fail('行末用 # C3,C2 指明交互顺序。','Append # C3,C2 for the interactive order.');
        const base = resolve(r,b), picks = order.split(',').map(x=>resolve(r,x.trim()));
        const path = history(r,current), exclude = history(r,base);
        if (new Set(picks).size !== picks.length || picks.some(k=>!path.has(k) || exclude.has(k))) syntax();
        point(r,base);
        for (const id of picks) append(board,r,[tip(r)],id);
      } else {
        check(1,2);
        const base = resolve(r,a);
        if (b) {
          if (!own(r.branches,b) || b.startsWith('o/')) syntax();
          r.head=b;
        }
        merge(board,base,'rebase');
      }
      break;
    case 'add':
    case 'restore': {
      const unstage = op === 'restore' && a === '--staged';
      check(unstage?2:1);
      const name = unstage?b:a;
      if (!own(r.files,name)) fail('该文件没有待处理修改，请选择暂存示例。','No changes for this file. Try the staging example.');
      if (op === 'add') r.files[name]='staged';
      else if (unstage) r.files[name]='modified';
      else if (r.files[name]==='modified') delete r.files[name];
      break;
    }
    case 'fakeCreateRemote':
      check(0);
      if (board.remote) syntax();
      board.remote = structuredClone(r);
      for (const [k,v] of Object.entries(board.remote.branches)) {
        r.branches['o/'+k] = v;
        r.upstream[k] = 'o/'+k;
      }
      break;
    case 'fakeTeamwork': {
      check(0,2);
      const remote=board.remote;
      const name = a && !/^\d+$/.test(a) ? a : 'main';
      const count = Number(b || (name === a ? 1 : a) || 1);
      if (!remote || !own(remote.branches,name) || !Number.isInteger(count) || count<1 || count>20) syntax();
      remote.head=name;
      for (let i=0;i<count;i++) append(board,remote,[tip(remote)]);
      break;
    }
    case 'push':
    case 'fetch':
    case 'pull':
      sync(board,op,args); break;
    default: syntax();
  }
  for (const repo of [board.local,board.remote]) if (repo &&
    (keys(repo.nodes).length>100 || keys(repo.tags).length+keys(repo.branches).length>80))
    fail('示意图已达上限，请重置后继续。','Graph limit reached. Reset to continue.');
  return board;
}
