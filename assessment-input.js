import {optionLabel} from './math-presentation.js?v=9cf9b7c5599630dc';
import {bindChoice, mountPassageBlanks, passageSelect, passageTextField, syncPassageField, focusPassageField, bindPassageShortcut, bindAnswerKeyboard} from './composite-input.js?v=9cf9b7c5599630dc';
import {attachLiteralAnswer} from './formula-input.js?v=9cf9b7c5599630dc';
import {enhanceSourceContent, renderQuestionOption} from './topic-content.js?v=9cf9b7c5599630dc';
import {codeEditor} from './code-workspace.js?v=9cf9b7c5599630dc';

const node=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const parsed=value=>{try{return JSON.parse(value);}catch{return null;}};
const rich=html=>{const e=node('div','courseContent');e.innerHTML=html||'';enhanceSourceContent(e);return e;};
function tableHeading(item) {
  return renderQuestionOption(node('div', 'courseContent'), item, {rich: true});
}
export function assessmentInput(spec,{value='',disabled=false,formId}={}) {
  const element=node('div','questionInteraction structuredAssessment'),input=node('textarea','structuredAnswer');
  input.hidden=true;input.disabled=disabled;element.append(input);
  let current=parsed(value),complete=()=>true, sync=()=>{}, emitting=false;
  const emit=()=>{
    input.value=JSON.stringify(current);emitting=true;
    input.dispatchEvent(new Event('input',{bubbles:true}));emitting=false;
  };
  let setCodeDisabled, focus = () => element.querySelector('input:not(:disabled)')?.focus();
  if(spec.type==='template_fields') {
    if(!Array.isArray(current)||current.length!==spec.fields.length)current=spec.fields.map(()=>'');
    const body=rich(spec.template);
    const fields = spec.fields.map((field, index) => ({
      id: String(index), type: field.type,
      options: field.options?.map((option, position) => ({id: option, text: field.option_labels?.[position] ?? option})),
    }));
    const mounted = mountPassageBlanks(body, fields, (field, number, code) => {
      const control = field.type === 'select' ? passageSelect(field, number, {literal: true, disabled})
        : passageTextField('', {code});
      if (field.type !== 'select') {
        control.setAttribute('aria-label', `第 ${number} 空`);
        control.autocomplete = 'off'; control.spellcheck = false; control.disabled = disabled;
        if (!code) attachLiteralAnswer(control);
      }
      bindPassageShortcut(control, formId, () => mounted.map(item => item.field));
      control.addEventListener(field.type === 'select' ? 'change' : 'input', () => {
        if (control.disabled) return;
        current[field.id] = control.value; syncPassageField(control); emit();
      });
      return control;
    }, {positional: true, numbered: false});
    complete=()=>mounted.length===fields.length&&current.every(v=>typeof v==='string'&&v.trim());
    sync = () => mounted.forEach(({id, field}) => {
      field.value = current[id] || ''; syncPassageField(field);
    });
    focus = () => focusPassageField(mounted.find(({field}) => !field.disabled)?.field);
    element.append(body); sync();
  } else if(spec.type==='table_choice') {
    if(!Array.isArray(current)||current.length!==spec.rows.length)current=spec.rows.map(()=>spec.columns.map(()=>false));
    if(spec.description)element.append(rich(spec.description));
    const frame=node('div','sourceTable'),table=node('table','structuredAssessmentTable');
    const head=node('thead'),header=node('tr');header.append(node('th'));
    spec.columns.forEach(c=>{const th=node('th');th.scope='col';th.append(tableHeading(c));header.append(th);});
    head.append(header);table.append(head);
    const tbody=node('tbody'),controls=[];
    spec.rows.forEach((row,i)=>{
      const tr=node('tr'),th=node('th');th.scope='row';th.append(tableHeading(row));tr.append(th);
      controls.push(spec.columns.map((column,j)=>{
        const td=node('td'),c=node('input');c.type=spec.multiple?'checkbox':'radio';c.name=`assessment-row-${i}`;
        c.checked=!!current[i]?.[j];c.disabled=disabled;c.setAttribute('aria-label',`${optionLabel(row.text)}：${optionLabel(column.text)}`);
        bindChoice(c, () => current[i][j], checked => {
          if (spec.multiple) current[i][j] = checked;
          else current[i] = spec.columns.map((_, k) => checked && k === j);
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
    focus=editor.focus;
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
  const initialValue = JSON.stringify(spec.type === 'template_fields' ? spec.fields.map(() => '')
    : spec.type === 'table_choice' ? spec.rows.map(() => spec.columns.map(() => false))
    : {language: Object.keys(spec.templates)[0], code: spec.templates[Object.keys(spec.templates)[0]]});
  const empty = () => spec.type === 'template_fields' ? current.every(value => !value.trim())
    : spec.type === 'table_choice' ? current.every(row => !row.some(Boolean))
    : !current.code.trim() || current.code === spec.templates[current.language];
  input.questionControl={complete,empty,initialValue,focus,setDisabled(value) {
    for (const control of element.querySelectorAll('input, textarea, select, button')) control.disabled=value;
    setCodeDisabled?.(value);
    sync();
  }};emit();
  input.addEventListener('input',()=>{
    if(!emitting){current=JSON.parse(input.value);sync();}
  });
  bindAnswerKeyboard(element, input, formId, {enterFromPage: spec.type === 'table_choice' ||
    spec.type === 'template_fields' && spec.fields.every(field => field.type === 'select')});
  return {element,input};
}
