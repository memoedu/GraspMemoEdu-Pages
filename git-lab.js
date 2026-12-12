import {gitStart, gitStep} from './git-model.js?v=1412d91c282ab1c2';

function element(tag, text, name) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (name) node.className = name;
  return node;
}
function button(label, action) {
  const node = element('button',label);
  node.type = 'button';
  node.onclick = action;
  return node;
}
function shape(svg, tag, attrs, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
  if (text) node.textContent = text;
  svg.append(node);
  return node;
}
let sequence = 0;
export function diagram(repo, before, title, tx, choose) {
  const box = element('section',null,'gitRepo');
  box.append(element('strong',title));
  if (!repo) {
    box.append(element('p',tx('等待克隆','Not cloned yet')));
    return box;
  }
  const area = element('div',null,'gitScroll');
  const svg = shape(area,'svg',{role:'img','aria-label':title});
  const marker = 'gitParent' + ++sequence;
  const arrow = shape(shape(svg,'defs',{}),'marker',{id:marker,markerWidth:6,markerHeight:6,refX:5,refY:3,orient:'auto'});
  shape(arrow,'path',{d:'M0 0 L6 3 L0 6Z',fill:'#708995'});
  const ids = Object.keys(repo.nodes);
  const active = repo.branches[repo.head] || repo.head;
  const lanes = new Map(), rows = new Map();
  let columns = 0;
  for (let node of [repo.branches.main,active,...ids.slice().reverse()]) {
    if (!node || lanes.has(node)) continue;
    while (node && !lanes.has(node)) {
      lanes.set(node,columns);
      node = repo.nodes[node][0];
    }
    columns++;
  }
  const x = id => 28 + lanes.get(id)*41;
  const left = 14 + columns*41;
  let y = 10, width = 230;
  for (const id of ids) {
    const tags = [];
    if (id === repo.head) tags.push(['HEAD',true]);
    for (const [name, target] of Object.entries(repo.branches)) if (target === id) {
      const current = name === repo.head;
      tags.push([(current?'HEAD → ':'')+name+(repo.upstream[name]?' ↑ '+repo.upstream[name]:''),current,name]);
    }
    for (const [name, target] of Object.entries(repo.tags)) if (target === id) tags.push(['◇ '+name,false,name]);
    for (const file of repo.changed[id] || []) tags.push([file]);
    const h = Math.max(50,tags.length * 22 + 6);
    rows.set(id,{y:y+h/2,tags});
    y += h;
  }
  for (const id of ids) repo.nodes[id].forEach((p,i)=>{
    const bottom = rows.get(id).y, top = rows.get(p).y, a=x(id), b=x(p);
    const d = a===b ? 'M'+a+' '+(bottom-16)+' V'+(top+19) :
      i ? 'M'+a+' '+(bottom-9)+' Q'+b+' '+(bottom-12)+' '+b+' '+(bottom-26)+' V'+(top+19) :
      'M'+a+' '+(bottom-16)+' V'+(top+29)+' Q'+a+' '+(top+16)+' '+(b+Math.sign(a-b)*14)+' '+(top+12);
    shape(svg,'path',{d,stroke:i?'#ab80da':'#708995',fill:'none','stroke-width':1.8,
      'stroke-dasharray':i?'5 3':'none','marker-end':'url(#'+marker+')'});
  });
  for (const [id,row] of rows) {
    const fresh = !before?.nodes[id];
    const node = shape(svg,'g',{'data-commit':id});
    if (choose) {
      node.classList.add('gitPick');
      node.onclick = event => choose(event.target.getAttribute('data-ref') || id);
    }
    shape(node,'title',{},id+' → '+(repo.nodes[id].join(', ')||'∅'));
    if (fresh) shape(node,'circle',{cx:x(id),cy:row.y,r:19.5,fill:'none',stroke:'#dc9d30','stroke-width':2.5});
    shape(node,'circle',{cx:x(id),cy:row.y,r:16,fill:id===active?'#09755d':'#32536c'});
    shape(node,'text',{x:x(id),y:row.y+4,'text-anchor':'middle',fill:'white','font-size':id.length>3?10:12},id);
    row.tags.forEach(([label,current,name=id],i)=>{
      const cy = row.y + (i-(row.tags.length-1)/2)*22;
      const w = label.length*7.7 + 14;
      shape(node,'rect',{'data-ref':name,x:left,y:cy-10,width:w,height:20,rx:5,fill:current?'#09755d':'#dce9f4'});
      shape(node,'text',{'data-ref':name,x:left+7,y:cy+4,fill:current?'white':'#203e51','font-size':12},label);
      width = Math.max(width,left+w+10);
    });
  }
  svg.setAttribute('width',width);
  svg.setAttribute('height',y+10);
  box.append(area);
  for (const [file, state] of Object.entries(repo.files)) {
    box.append(element('p',(state==='staged'?tx('暂存区','Staged'):tx('工作区','Working tree'))+' · '+file));
  }
  requestAnimationFrame(()=>{
    const focus = svg.querySelector('g[data-commit="'+active+'"] circle');
    if (focus && area.isConnected) area.scrollTop = focus.cy.baseVal.value - area.clientHeight/2;
  });
  return box;
}

// Free drawing is another way to issue the same bounded operations. It must
// never modify the pending lesson script or mark anything as a reviewed step.
function drawingTools(tx, execute) {
  const panel = element('details',null,'gitDrawing');
  const controls = element('div',null,'gitRow');
  const target = element('select');
  target.setAttribute('aria-label',tx('画图目标','Drawing target'));
  const name = element('input');
  name.maxLength = 40;
  name.placeholder = tx('分支名或标签名','Branch or tag name');
  name.setAttribute('aria-label',name.placeholder);
  const action = (zh,en,op,withName=false) => button(tx(zh,en), () => {
    const ref = name.value.trim();
    if (withName && (!ref || /^-|\s/.test(ref))) {
      name.setCustomValidity(tx('请填写一个不含空格的名称。','Enter one name without spaces.'));
      name.reportValidity();
      return;
    }
    execute('git ' + op + ' ' + (withName ? ref + ' ' : '') + target.value);
  });
  name.oninput = () => name.setCustomValidity('');
  const current = element('div',null,'gitRow');
  current.append(button(tx('加提交','Commit'),()=>execute('git commit')),
    button(tx('改写提交','Amend'),()=>execute('git commit --amend')));
  const refs = element('div',null,'gitRow');
  refs.append(name,action('建分支','Branch','branch',true),action('移动分支','Move branch','branch -f',true),
    action('加标签','Tag','tag',true));
  controls.append(target,action('移动 HEAD','Move HEAD','checkout'),action('合并','Merge','merge'),
    action('变基','Rebase','rebase'),action('复制提交','Pick','cherry-pick'));
  const clone = button(tx('克隆到本地','Clone locally'),()=>execute('git clone'));
  const edit = element('div',null,'gitEdit');
  edit.append(current,element('p',tx('点本地节点或选目标。下方操作会立即改图，可用「上一步」撤销。','Pick a local node or a target. Changes apply immediately. Use Back to undo.')),controls,refs);
  panel.append(element('summary',tx('用按钮画图','Draw with buttons')),clone,edit);
  return {
    panel,
    choose(id) {
      panel.open = true;
      target.value = id;
      target.focus();
    },
    update(repo) {
      clone.hidden = !!repo;
      edit.hidden = !repo;
      if (!repo) return;
      const selected = target.value;
      const refs = ['HEAD',...Object.keys(repo.branches),...Object.keys(repo.tags),...Object.keys(repo.nodes)];
      target.replaceChildren(...refs.map(ref=>new Option(ref,ref)));
      if (refs.includes(selected)) target.value = selected;
    },
    reset() { target.replaceChildren(); name.value=''; name.setCustomValidity(''); }
  };
}
function changes(previous, next, tx) {
  const result = [];
  for (const side of ['local','remote']) {
    const a = previous[side], b = next[side];
    if (!b) continue;
    const entries = [];
    for (const [key,name] of [['nodes',''],['branches',''],['upstream','↑ '],['tags','◇ '],['files',''],['changed','']]) {
      const before = a?.[key] || {}, after = b[key];
      for (const k of new Set([...Object.keys(before),...Object.keys(after)])) {
        if (JSON.stringify(before[k])===JSON.stringify(after[k])) continue;
        const value = after[k];
        entries.push(name+k+' → '+(Array.isArray(value)?value.join(', ') || '∅':value ?? '∅'));
      }
    }
    if (a?.head !== b.head) entries.push('HEAD → '+b.head);
    if (entries.length) result.push((side==='local'?tx('本地','Local'):tx('远端','Remote'))+' · '+entries.join('　'));
  }
  return result.join('\n') || tx('提交图没有变化。','Graph unchanged.');
}

export function mountGitLab(root, {tx, example, pageCode} = {}) {
  const demo = gitStart(), staged = gitStart();
  staged.local.files = {'app.js':'modified','styles.css':'modified'};
  const fork = ['git switch -c bugFix','git commit','git switch main','git commit'];
  const examples = [
    ...(example ? [example] : []),
    {name:tx('分叉与合并','Branch and merge'), start:demo, commands:[...fork,'git merge bugFix']},
    {name:tx('变基与快进','Rebase and fast-forward'), start:demo, commands:[...fork,'git rebase main bugFix','git rebase bugFix main']},
    {name:tx('克隆与协作','Clone and sync'), start:{local:null,remote:demo.local},
      commands:['git clone','git fakeTeamwork','git commit','git pull --rebase','git push']},
    {name:tx('暂存与提交','Stage changes'), start:staged, commands:['git add app.js','git commit','git restore styles.css']},
    {name:tx('自由试验','Free exploration'), start:demo, commands:[]},
  ];
  const container = element('div',null,'gitLab');
  const controls = element('div',null,'gitRow');
  const chooser = element('select');
  chooser.setAttribute('aria-label',tx('选择起始图','Starting graph'));
  examples.forEach(({name},i)=>chooser.add(new Option(name,i)));
  const area = element('textarea');
  area.rows = 4;
  area.maxLength = 8000;
  area.spellcheck = false;
  area.autocapitalize = 'off';
  area.placeholder = tx('每行一条命令，如 git commit','One per line, e.g. git commit');
  area.setAttribute('aria-label',tx('待推演的 Git 命令','Pending Git commands'));
  const status = element('p',null,'gitStatus');
  status.setAttribute('role','status');
  const boards = element('div',null,'gitBoards');
  const actions = element('div',null,'gitRow');
  const previous = button(tx('上一步','Back'),()=>{
    if (!frames.length) return;
    const last = frames.pop();
    if (!last.drawn) area.value = [last.command,area.value].filter(Boolean).join('\n');
    render();
  });
  const next = button(tx('推演一步','Step'),()=>run(false));
  next.className = 'gitPrimary';
  const all = button(tx('运行余下','Run rest'),()=>run(true));
  const reset = button(tx('重置','Reset'),()=>load());
  controls.append(chooser,reset);
  const log = element('details');
  const summary = element('summary');
  const transcript = element('pre');
  log.append(summary,transcript);
  let frames = [], start;
  const state = () => frames.at(-1)?.board || start;
  const draw = drawingTools(tx,command=>{
    try { apply(command,true); render(); }
    catch (e) { error(command+'\n'+(e.english?tx(e.message,e.english):e.message)); }
  });
  function load() {
    const item = examples[chooser.value];
    frames = [];
    start = item.start;
    draw.reset();
    area.value = item.commands.join('\n');
    render();
  }
  function render() {
    const current = state();
    const before = frames.at(-2)?.board || start;
    previous.disabled = !frames.length;
    log.hidden = !frames.length;
    summary.textContent = tx('已推演','History')+' · '+frames.length;
    transcript.textContent = frames.map(x=>x.command).join('\n');
    status.classList.remove('gitError');
    status.textContent = frames.length ? frames.at(-1).command+'\n'+changes(before,current,tx) :
      tx('仅模拟，不操作真实仓库，不计入成绩。','Simulation only. No real repository or grade changes.');
    draw.update(current.local);
    boards.replaceChildren(diagram(current.local,before.local,tx('本地','Local'),tx,draw.choose));
    if (current.remote) boards.append(diagram(current.remote,before.remote,tx('远端 origin','Remote origin'),tx));
  }
  function error(text) {
    status.classList.add('gitError');
    status.textContent = text;
  }
  function apply(command,drawn) {
    if (frames.length>=120) throw new Error(tx('请重置后继续。','Reset to continue.'));
    frames.push({command,board:gitStep(state(),command),drawn});
  }
  function run(batch) {
    const commands = area.value.split(/[\n;]/).map(s=>s.trim().replace(/^\$\s+/,'')).filter(Boolean);
    if (!commands.length) return error(tx('请先输入命令。','Enter a command.'));
    let failure;
    do {
      try {
        apply(commands[0],false);
        commands.shift();
      } catch (e) {
        failure = commands[0]+'\n'+(e.english?tx(e.message,e.english):e.message);
        break;
      }
    } while (batch && commands.length);
    area.value = commands.join('\n');
    render();
    if (failure) error(failure);
  }
  chooser.onchange = load;
  if (pageCode) controls.append(button(tx('取本页命令','Read page'),()=>{
    const commands = pageCode();
    if (!commands) return error(tx('本页没有可见的 Git 命令块。','No visible Git code on this page.'));
    area.value = commands;
    status.textContent = tx('已填入命令。请检查初始图后逐步推演。','Commands loaded. Check the starting graph first.');
  }));
  actions.append(previous,next,all);
  const help = element('details');
  help.append(element('summary',tx('图例和支持的命令','Legend and commands')),
    element('p',tx('金圈为新提交，实线指向第一父提交，虚线指向第二父提交，↑ 表示跟踪上游。可编辑待执行命令。选择示例或重置会替换当前试验。','Gold marks new commits. Solid and dashed arrows lead to first and second parents. ↑ marks upstream. Selecting a preset or resetting replaces this experiment.')),
    element('p','commit [--amend] · branch [-f/-u/-d] · switch [-c/--detach] · checkout [-b] · merge · rebase · cherry-pick · reset · revert · tag · add · restore [--staged] · clone · fakeTeamwork · fakeCreateRemote · fetch · pull [--rebase] · push'),
    element('p',tx('这是教学子集。仅模拟一个 origin。交互变基时用行末注释指定顺序，例如 git rebase -i HEAD~2 # C3,C2。不会处理真实文件、网络或合并冲突。','Teaching subset with a single origin. Use a comment for interactive order, e.g. git rebase -i HEAD~2 # C3,C2. No real files, network operations or merge conflicts.')));
  container.append(controls, area, actions, draw.panel, status, boards, log, help);
  root.replaceChildren(container);
  load();
}
