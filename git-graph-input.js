import {getLanguage} from './i18n.js?v=1412d91c282ab1c2';
import {diagram,mountGitLab} from './git-lab.js?v=1412d91c282ab1c2';
import {gitStep} from './git-model.js?v=1412d91c282ab1c2';
import {editGraph} from './git-drawing.js?v=1412d91c282ab1c2';

const tx = (zh,en)=>getLanguage()==='en'?en:zh;
function node(tag,text,cls) {
  const e=document.createElement(tag);
  if (text) e.textContent=text;
  if (cls) e.className=cls;
  return e;
}
function button(label,action) {
  const b=node('button',label);
  b.type='button'; b.onclick=action;
  return b;
}
function select(label,options,selected) {
  const s=node('select');
  s.setAttribute('aria-label',label);
  for (const [key,text] of options) s.add(new Option(text,key));
  if (options.some(([key])=>key===selected)) s.value=selected;
  return s;
}
function row(...elements) {
  const r=node('div',null,'gitRow');
  r.append(...elements);
  return r;
}

// A step starts from the correct preceding state. An incorrect sketch can
// therefore never cause a cascade of unrelated errors. Only the server scores.
export function gitGraphInput(spec,{id,value,disabled,formId,assessment}) {
  const element=node('div',null,'questionInteraction gitLab gitExercise');
  element.dataset.questionType='git_graph';
  const input=node('textarea',null,'structuredAnswer');
  input.id=id; input.name='answer'; input.hidden=true; input.disabled=disabled;
  input.value=value; input.maxLength=16384;
  const panel=node('div',null,'gitLab');
  const error=node('p',null,'gitError');
  error.setAttribute('role','status'); error.hidden=true;
  element.append(input,panel,error);
  const steps=spec.steps;
  const starts=[spec.initial];
  let boards=[], index=0, side='local', undo=[], writing=false, giveUp=false, selection='', mode='commit';
  const ready=()=>!!boards.length || giveUp;
  function emit() {
    writing=true;
    input.value=ready()?JSON.stringify({boards,giveUp}):'';
    input.dispatchEvent(new Event('input',{bubbles:true}));
    writing=false;
  }
  function load() {
    try {
      const parsed=JSON.parse(input.value);
      if (!Array.isArray(parsed.boards) || parsed.boards.length>steps.length) throw new Error();
      boards=parsed.boards; giveUp=parsed.giveUp===true;
    } catch { boards=[]; giveUp=false; }
    index=Math.max(0,boards.length-1); undo=[]; side='local'; selection='';
    render();
  }
  function render() {
    try { draw(); }
    catch (e) { error.textContent=e.message; error.hidden=false; }
  }
  function go(i) {
    index=i; undo=[]; side='local'; selection=''; mode='commit'; render();
  }
  function draw() {
    error.hidden=true;
    while (starts.length<=index) starts.push(gitStep(starts.at(-1),steps[starts.length-1].command));
    const before=starts[index], board=boards[index]||before;
    const status=node('strong',tx('第 ','Step ')+(index+1)+' / '+steps.length+'　'+steps[index].command);
    status.setAttribute('aria-live','polite');
    const previous=button(tx('上一步','Back'),()=>go(index-1));
    previous.disabled=index===0;
    const next=button(tx('下一步','Next'),()=>go(index+1));
    next.disabled=index===steps.length-1 || (!input.disabled && !boards[index]);
    const current=row(previous,status,next);
    const result=assessment?.items?.find(item=>item.id===steps[index].id);
    if (result) current.append(node('span',result.correct===null?tx('未完成','Incomplete'):result.correct?'✓':'✗'));
    const diagrams=node('div',null,'gitBoards');
    panel.replaceChildren(current,diagrams);
    for (const key of ['local','remote']) {
      if (key==='remote' && !board.remote) continue;
      diagrams.append(diagram(board[key],before[key],key==='local'?tx('本地','Local'):tx('远端','Remote'),tx,
        input.disabled?null:id=>{side=key; selection=board[key].branches[id]||board[key].tags[id]||id; render();}));
    }
    if (input.disabled) {
      if (!boards[index]) panel.append(node('p',tx('此步未提交图。','No sketch for this step.')));
      if (assessment?.items) {
        const replay=node('section');
        replay.hidden=true;
        const toggle=button(tx('重演本题','Replay exercise'),()=>{
          if (!replay.childElementCount) mountGitLab(replay,{tx,example:{
            name:tx('本题起始图','Exercise start'),start:spec.initial,commands:steps.map(step=>step.command)
          }});
          replay.hidden=!replay.hidden;
          toggle.setAttribute('aria-expanded',String(!replay.hidden));
        });
        toggle.setAttribute('aria-expanded','false');
        panel.append(row(toggle),replay);
      }
      return;
    }
    function update(state) {
      if (input.disabled) return;
      const proposed=[...boards.slice(0,index),state,...boards.slice(index+1)];
      if (JSON.stringify({boards:proposed,giveUp:false}).length>16384) throw new Error(tx('图太大，请撤销部分操作。','Sketch is too large.'));
      undo.push(boards[index]);
      boards=proposed; giveUp=false; selection=''; emit(); render();
    }
    function edit(action) {
      try { update(editGraph(board,{side,...action})); }
      catch(e) {error.textContent=e.message; error.hidden=false;}
    }
    const toolbar=row();
    const available=Object.keys(board).filter(k=>board[k]);
    if (!board[side]) side=available[0];
    if (!board.local) {
      toolbar.append(button(tx('克隆到本地','Clone locally'),()=>edit({type:'clone'})));
      panel.append(toolbar);
    } else {
      if (board.remote) {
        const repoSelect=select(tx('操作仓库','Repository'),[['local',tx('本地','Local')],['remote',tx('远端','Remote')]],side);
        repoSelect.onchange=()=>{side=repoSelect.value;selection='';mode='commit';render();};
        toolbar.append(repoSelect);
      }
      const repo=board[side];
      const options=[['commit',tx('加提交','Commit')],['branch',tx('分支','Branch')],['head','HEAD'],
        ['merge',tx('合并','Merge')],['duplicate',tx('复制提交','Copy')],['tag',tx('标签','Tag')]];
      if (board.remote) options.push(['fetch',tx('取到本地','Fetch')],['push',tx('送到远端','Push')],['removeRemote',tx('删除远端分支','Delete remote branch')]);
      const tool=select(tx('画图操作','Action'),options,mode);
      tool.onchange=()=>{mode=tool.value;selection='';render();};
      toolbar.append(tool);
      const values=ids=>ids.map(id=>[id,id]);
      const commits=r=>values(Object.keys(r.nodes));
      const at=repo.branches[repo.head]||repo.head;
      const names=Object.keys(repo.branches).filter(k=>!k.startsWith('o/'));
      const targets=mode==='head'?[...values(names),...commits(repo)]:commits(repo);
      const target=select(tx('目标或第一父提交','Target or first parent'),targets,selection||(mode==='head'?repo.head:at));
      const from=mode==='fetch'?board.remote:mode==='push'?board.local:repo;
      const source=select(tx('来源或第二父提交','Source or second parent'),commits(from),from.branches[from.head]||from.head);
      const name=node('input');
      name.placeholder=tx('分支或标签名','Branch or tag name'); name.maxLength=40; name.setAttribute('aria-label',name.placeholder);
      const track=select(tx('上游','Upstream'),[['',tx('无上游','No upstream')],...values(Object.keys(repo.branches).filter(k=>k.startsWith('o/')))]);
      const attach=node('input'); attach.type='checkbox';
      const label=node('label'); label.append(attach,tx(' 同时切换',' Switch too'));
      if (['branch','tag','push','fetch','removeRemote'].includes(mode)) toolbar.append(name);
      if (!['push','fetch','removeRemote'].includes(mode)) toolbar.append(target);
      if (mode==='branch') {toolbar.append(label); if (board.remote && side==='local') toolbar.append(track);}
      if (['merge','duplicate','push','fetch'].includes(mode)) {
        toolbar.append(node('span',mode==='merge'?tx('第二父提交','Second parent'):tx('来源','Source')),source);
      }
      const apply=button(tx('画入图中','Apply'),()=>edit({type:mode,name:name.value,attach:attach.checked,track:track.value,target:target.value,source:source.value}));
      apply.className='gitPrimary';
      toolbar.append(apply);
      panel.append(toolbar);
      for (const [file,state] of Object.entries(repo.files)) {
        const staged=state==='staged';
        const actions=row(node('code',file),button(staged?tx('取消暂存','Unstage'):tx('暂存','Stage'),
          ()=>edit({type:'file',name:file,target:staged?'modified':'staged'})));
        if (!staged) actions.append(button(tx('丢弃','Discard'),()=>edit({type:'file',name:file,target:'discard'})));
        panel.append(actions);
      }
    }
    const back=button(tx('撤销','Undo'),()=>{
      if (!undo.length) return;
      const old=undo.pop();
      if (old) boards[index]=old; else boards.length=index;
      giveUp=false; emit(); render();
    });
    back.disabled=!undo.length;
    const reset=button(tx('重画本步','Reset step'),()=>{
      if (index<boards.length-1) boards[index]=before;
      else boards.length=index;
      undo=[]; giveUp=false; emit(); render();
    });
    const miss=button(tx('我不会','I don’t know'),()=>{
      giveUp=true; emit();
      const form=document.getElementById(formId) || input.form;
      if (form) form.requestSubmit();
    });
    panel.append(row(back,reset,miss),node('p',tx('选择操作与节点，画好后点下一步。下一步从标准起点开始。可随时提交部分图。「我不会」也提交已画部分。','Choose an action and nodes. Next starts from the expected prior state. Submit at any time. I don’t know keeps completed work.')));
  }
  input.questionControl={
    complete:ready,empty:()=>!ready(),focus:()=>panel.querySelector('button:enabled,select')?.focus(),
    setDisabled(v){if(input.disabled!==v){input.disabled=v;render();}}
  };
  input.addEventListener('input',()=>{if(!writing)load();});
  load();
  return {element,input};
}
