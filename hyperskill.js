import {assessmentInput} from './assessment-input.js?v=3950eeabce86d051';
import {questionInput,answerDraft,refreshSubmission,answerReady,choiceTypeField} from './question-input.js?v=3950eeabce86d051';
import {attachFormulaEditing} from './formula-input.js?v=3950eeabce86d051';
import {answerCallouts} from './self-assessment.js?v=3950eeabce86d051';
import {mountAnswerConversion} from './answer-conversion.js?v=3950eeabce86d051';

export async function localHyperskill(action,body,{timeout=120000}={}) {
  let response;
  try {
    response=await fetch(`http://127.0.0.1:18769/${action}`,{method:'POST',
      headers:{'Content-Type':'application/json','X-Grasp-Local':'1'},
      body:JSON.stringify(body),signal:AbortSignal.timeout(timeout)});
  } catch {
    throw Object.assign(Error('尚未连接本机 Hyperskill 服务。请确认服务已启动，并允许网站访问本地网络。'),
      {code:'hyperskill_unavailable'});
  }
  const value=await response.json();
  if(!response.ok)throw Object.assign(Error(value.error||'Hyperskill 连接失败。'),{status:response.status});
  return value;
}
const node=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text!==undefined)e.textContent=text;return e;};
export function hyperskillInput(spec, options) {
  const type = {hyperskill_fill:'template_fields',hyperskill_table:'table_choice',hyperskill_code:'code'}[spec.type];
  return assessmentInput({...spec,type}, options);
}
export function hyperskillQuestion(box,{question,history,disabled,data,draft,onDraft,action,onUnknown,finish,next,topic=false,
    retryManaged=false,retryControls=null}) {
  const button=(text,fn,primary=false)=>{
    const b=node('button',primary?'primaryButton':'secondaryButton',text);b.type='button';
    b.disabled=disabled;b.addEventListener('click',fn);return b;
  };
  const records=question.hyperskill.submissions||[];
  if(records.length) {
    const list=node('ol','hyperskillReceipts');
    records.forEach(r=>{
      const li=node('li','',`${r.status==='correct'?'通过':'未通过'} · 提交 ${r.submission_id}`);
      if(r.feedback)li.append(node('p','inputHint',r.feedback));
      list.append(li);
    });
    box.append(list);
  }
  if(question.hyperskill.code_checks?.length) {
    const list=node('ol','hyperskillReceipts');
    question.hyperskill.code_checks.forEach((record,index)=>{
      const li=node('li','',`IDEA 检查 ${index+1}`);
      if(record.feedback)li.append(node('p','inputHint',record.feedback));
      list.append(li);
    });
    box.append(list);
  }
  if(question.phase==='feedback') {
    if(question.answer)box.append(node('pre','answerInput',question.answer));
    box.append(node('p','feedback',question.reason));
    if (topic) {
      const explanation = question.explanation_html ? node('div', 'courseContent') : null;
      if (explanation) explanation.innerHTML = question.explanation_html;
      box.append(answerCallouts(question, explanation));
    }
    if(!history)box.append(button('继续',next,true));
    return box;
  }
  if(history)return box;
  if(retryControls) {box.append(...retryControls);return box;}
  if(!data) {
    box.append(button('连接 Hyperskill 并加载练习',()=>action('open'),true));
    box.append(node('p','inputHint beginnerOnly','在此作答，由 Hyperskill 判题；结果同时记入本网站复习记录。'));
    return box;
  }
  if(data.connection) {
    const status=node('p','inputHint hyperskillConnection',data.connection);
    status.setAttribute('role','status');box.append(status);
    const reconnect=button('重新连接',()=>action('open'));
    reconnect.classList.add('hyperskillReconnect');reconnect.hidden=!data.disconnected;
    box.append(reconnect);
  }
  if(data.pending) {
    const status=node('p','inputHint',data.message);status.setAttribute('role','status');box.append(status);
    box.append(button('刷新判题结果',()=>action('status')));
    box.append(button('重新连接',()=>action('open')));
    return box;
  }
  if(question.hyperskill.type==='code') {
    if(data.last?.status==='correct') {
      box.append(node('p','inputHint','已通过，正在同步学习记录。'));
      return box;
    }
    box.append(button(data.ide?.opened?'在 IDEA 中继续':'在 IDEA 中解题',()=>action('ide'),true));
    const status=node('p','inputHint',data.ide?.watching?
      data.ide.submitting?'Hyperskill 正在判题，结果将自动显示在这里。':
        '请在 IDEA 的 Hyperskill 插件中点击 Check；结果会自动同步到这里。':
      '通过 Hyperskill 官方插件打开本题，在 IDEA 中编写代码并 Check。');
    status.setAttribute('role','status');box.append(status);
    if(!retryManaged&&data.last?.status==='wrong') {
      box.append(node('p','inputHint','尚未通过，可在 IDEA 中修改后再次 Check。'),
        button('结束本轮并记为未掌握',finish));
    }
    return box;
  }
  if(!retryManaged&&data.last?.status==='wrong') {
    box.append(button('再次尝试',()=>action('retry'),true),button('结束本轮并记为未掌握',finish));
    return box;
  }
  if(data.last?.status==='correct') {
    box.append(node('p','inputHint','已通过，正在同步学习记录。'));
    return box;
  }
  const form=node('form','atomicAnswerForm');form.id='hyperskillAnswerForm';form.dataset.voiceAnswer='true';
  let input;
  const interaction = currentInteraction(data.interaction);
  if(interaction) {
    const type=choiceTypeField(interaction);if(type)form.append(type);
    const widget=interaction.type.startsWith('hyperskill_')?
      hyperskillInput(interaction,{value:draft,disabled}):
      questionInput(interaction,{id:'hyperskillAnswer',value:draft,disabled,formId:form.id});
    input=widget.input;form.append(widget.element);
  } else {
    const label=node('label','','你的答案');label.htmlFor='hyperskillAnswer';label.dataset.selectionTemplate='';
    input=node('textarea','answerInput');input.id='hyperskillAnswer';input.rows=3;input.maxLength=8000;
    input.value=draft;input.disabled=disabled;form.append(label,input);
    if (!disabled) attachFormulaEditing(input,{group:'answer'});
  }
  mountAnswerConversion(form,input,interaction,{topic,question});
  const send=node('button','primaryButton');
  send.dataset.hyperskillSubmit='';
  const refresh=()=>refreshSubmission(send,input,onUnknown,{disabled});
  input.addEventListener('input',()=>{onDraft(answerDraft(input));refresh();});
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(send.type==='submit'&&!disabled&&answerReady(input))action('submit',input.value);
  });
  refresh();
  form.append(send);box.append(form);return box;
}

// Older installed presentations and cached bridge responses retain their original type names.
function currentInteraction(spec) {
  if (spec?.type === 'hyperskill_table') return {...spec, type: 'table_choice'};
  if (spec?.type === 'hyperskill_fill') return {...spec, type: 'template_fields'};
  if (spec?.type === 'hyperskill_sorting') return {...spec, type: 'sorting', version: 1};
  if (spec?.type === 'hyperskill_parsons') return {...spec, type: 'parsons', version: 1, code: true};
  return spec;
}
