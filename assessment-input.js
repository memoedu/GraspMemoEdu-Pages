import {attachLiteralAnswer} from './formula-input.js?v=6590b6c10c1f3cd0';
import {enhanceSourceContent} from './topic-content.js?v=6590b6c10c1f3cd0';
import {codeEditor} from './code-workspace.js?v=6590b6c10c1f3cd0';

const node=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const parsed=value=>{try{return JSON.parse(value);}catch{return null;}};
const rich=html=>{const e=node('div','courseContent');e.innerHTML=html||'';enhanceSourceContent(e);return e;};
export function assessmentInput(spec,{value='',disabled=false}={}) {
  const element=node('div','questionInteraction structuredAssessment'),input=node('textarea','structuredAnswer');
  input.hidden=true;input.disabled=disabled;element.append(input);
  let current=parsed(value),complete=()=>true, sync=()=>{}, emitting=false;
  const emit=()=>{
    input.value=JSON.stringify(current);emitting=true;
    input.dispatchEvent(new Event('input',{bubbles:true}));emitting=false;
  };
  let setCodeDisabled;
  if(spec.type==='template_fields') {
    if(!Array.isArray(current)||current.length!==spec.fields.length)current=spec.fields.map(()=>'');
    const body=rich(spec.template),walker=document.createTreeWalker(body,NodeFilter.SHOW_TEXT),targets=[];
    while(walker.nextNode())if(walker.currentNode.textContent.includes('▭'))targets.push(walker.currentNode);
    let index=0;
    const controls=[];
    for(const target of targets) {
      const parts=target.textContent.split('▭'),fragment=document.createDocumentFragment();
      parts.forEach((part,i)=>{
        fragment.append(document.createTextNode(part));if(i===parts.length-1)return;
        const number=index++,field=spec.fields[number],control=node(field.type==='select'?'select':'input','inlineBlank');
        control.setAttribute('aria-label',`第 ${number+1} 空`);control.disabled=disabled;
        control.dataset.calculatorField=String(number);
        if(field.type==='select') {
          const empty=node('option','',`第 ${number+1} 空`);empty.value='';control.append(empty);
          for(const option of field.options) {
            const o=node('option','',option);o.value=option;control.append(o);
          }
        } else {control.type='text';control.autocomplete='off';control.spellcheck=false;attachLiteralAnswer(control);}
        control.value=current[number]||'';controls.push(control);
        control.addEventListener('input',()=>{current[number]=control.value;emit();});
        fragment.append(control);
      });
      target.replaceWith(fragment);
    }
    complete=()=>index===spec.fields.length&&current.every(v=>typeof v==='string'&&v.trim());
    sync=()=>controls.forEach((control,index)=>{control.value=current[index];});
    element.append(body);
  } else if(spec.type==='table_choice') {
    if(!Array.isArray(current)||current.length!==spec.rows.length)current=spec.rows.map(()=>spec.columns.map(()=>false));
    if(spec.description)element.append(rich(spec.description));
    const frame=node('div','sourceTable'),table=node('table','structuredAssessmentTable');
    const head=node('thead'),header=node('tr');header.append(node('th'));
    spec.columns.forEach(c=>{const th=node('th');th.scope='col';th.append(rich(c.html));header.append(th);});
    head.append(header);table.append(head);
    const tbody=node('tbody'),controls=[];
    spec.rows.forEach((row,i)=>{
      const tr=node('tr'),th=node('th');th.scope='row';th.append(rich(row.html));tr.append(th);
      controls.push(spec.columns.map((column,j)=>{
        const td=node('td'),c=node('input');c.type=spec.multiple?'checkbox':'radio';c.name=`assessment-row-${i}`;
        c.checked=!!current[i]?.[j];c.disabled=disabled;c.setAttribute('aria-label',`${row.text}：${column.text}`);
        c.addEventListener('change',()=>{
          if(spec.multiple)current[i][j]=c.checked;else current[i]=spec.columns.map((_,k)=>k===j);
          emit();
        });td.append(c);tr.append(td);return c;
      }));tbody.append(tr);
    });
    table.append(tbody);frame.append(table);element.append(frame);
    complete=()=>spec.multiple||current.every(row=>row.filter(Boolean).length===1);
    sync=()=>controls.forEach((row,i)=>row.forEach((control,j)=>{control.checked=current[i][j];}));
  } else if(spec.type==='code') {
    const languages=Object.keys(spec.templates);
    if(!current||!languages.includes(current.language)||typeof current.code!=='string')
      current={language:languages[0],code:spec.templates[languages[0]]};
    const label=node('label','','编程语言'),select=node('select','inlineBlank');select.disabled=disabled;
    for(const language of languages){const o=node('option','',language);o.value=language;select.append(o);}
    select.value=current.language;label.append(select);
    const editor=codeEditor(current.code,{language:current.language,disabled});
    setCodeDisabled=editor.setDisabled;
    const limits=node('p','inputHint');
    const showLimits=()=>{
      const limit=spec.limits?.[current.language];
      limits.textContent=limit?`时间限制：${limit.time} 秒 · 内存限制：${limit.memory} MiB`:'';
      limits.hidden=!limit;
    };
    editor.input.addEventListener('input',()=>{current.code=editor.value;emit();});
    select.addEventListener('change',()=>{
      // Language changes keep the learner's code; they never replace an edited draft.
      current.language=select.value;editor.setLanguage(current.language);showLimits();emit();
    });
    showLimits();element.append(label,limits,editor.element);
    complete=()=>!!current.code.trim();
    sync=()=>{select.value=current.language;editor.setLanguage(current.language);editor.value=current.code;showLimits();};
  } else throw Error('练习控件尚未加载。');
  input.questionControl={complete,empty:()=>false,setDisabled(value) {
    for (const control of element.querySelectorAll('input, textarea, select, button')) control.disabled=value;
    setCodeDisabled?.(value);
  }};emit();
  input.addEventListener('input',()=>{
    if(!emitting){current=JSON.parse(input.value);sync();}
  });
  return {element,input};
}
