import {calculateSelectedFormula} from './calculator-engine.js?v=9af48f9dc02ce0ba';
import {permitsKey, permitsModule} from './calculator-policy.js?v=9af48f9dc02ce0ba';
import {whiteboardDiagnostic} from './whiteboard-formula.js?v=9af48f9dc02ce0ba';
import {writtenStep} from './written-answer.js?v=9af48f9dc02ce0ba';

const prefix = '\u241eGME-WHITEBOARD-1\n';

export function fromWhiteboard(value) {
  return typeof value === 'string' && value.startsWith(prefix);
}

export function whiteboardText(value) {
  return fromWhiteboard(value) ? value.slice(prefix.length) : value;
}

async function recognize(png, request, language, fields, signal) {
  const image = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.readAsDataURL(png);
  });
  signal?.throwIfAborted();
  return request('whiteboard/recognize', {method: 'POST', timeout: fields.calculation ? 85000 : 38000, signal, body: {image, language, ...fields}});
}

function calculationContext(text, question, activePart) {
  const spec = activePart?.interaction || question.interaction;
  if (question.proof_rubric || question.multi_step || activePart || !text ||
      /\b(?:prove|justify|explain|describe|discuss|derive|sketch|draw|why|show (?:why|that|your work))\b|证明|解释|推导|说明|简述|分析|讨论|论证|理由|为什么|作图|画出|写出.{0,8}过程/iu.test(text)) return null;
  const type = spec?.type || 'text';
  const field = (index, format) => ({id: 's' + (index + 1), format, current: ''});
  if (type === 'fill_blank') {
    if (spec.blanks.some(blank => blank.input_method)) return null;
    const fields = spec.blanks.map((blank, index) => field(index, 'latex'));
    let stem = text;
    for (const [index, blank] of spec.blanks.entries()) {
      stem = stem.replace('{{blank:' + blank.id + '}}', '[[' + fields[index].id + ']]');
    }
    if (fields.every(item => stem.includes('[[' + item.id + ']]'))) return {question: stem, fields};
    return null;
  }
  if (type === 'choice' && !spec.multiple && spec.options.length <= 32) {
    const fields = [{...field(0, 'choice'), options: spec.options.map(option => option.id)}];
    const options = spec.options.map(option => {
      const label = option.text.replaceAll('<', '＜').replaceAll('>', '＞').replace(/\s+/g, ' ').trim();
      return '<row><cell>' + option.id + '</cell><cell>' + label + '</cell></row>';
    });
    return {question: [text, '[[s1]]', ...options].join('\n'), fields};
  }
  // Only ask the calculator for a single formula when the prompt calls for
  // a calculation. A prose answer can include both words and equations.
  return type === 'text' && /[=+×÷]|\d\s*[-*/^]\s*\d|求|计算|化简|解方程|多少|\b(?:calculate|compute|evaluate|simplify|solve|find)\b/iu.test(text)
    ? {question: text + '\n[[s1]]', fields: [field(0, 'latex')]} : null;
}

async function calculationAnswer(answers, context, language, output, config) {
  const fields = new Map(context.fields.map(field => [field.id, field]));
  return (await Promise.all(answers.map(async ({id, value, calculation}, index) => {
    const field = fields.get(id);
    let resolved = value;
    if (output && output.type !== 'latex') {
      const result = await calculateSelectedFormula({expression: calculation || value, config, exact: true,
        cas: output.cas && permitsModule(config, 'symbolic'), decimalPlaces: output.decimalPlaces});
      if (result.nonZero?.length) throw Error('conditional');
      resolved = result.text;
    } else if (!output && calculation) {
      try {
        const result = await calculateSelectedFormula({expression: calculation, exact: true});
        if (!result.nonZero?.length) {
          resolved += (language === 'en' ? ' (CAS result: ' : '（CAS 计算结果：') + result.text + (language === 'en' ? ')' : '）');
          whiteboardDiagnostic('submission_calculation', 'ready');
        } else whiteboardDiagnostic('submission_calculation', 'conditional');
      } catch (error) {
        whiteboardDiagnostic('submission_calculation', 'error', {reason: error.code || 'unexpected'});
      }
    }
    if (field?.format === 'choice') {
      const label = field.options.indexOf(value);
      return label < 0 ? value : (language === 'en' ? 'Selected option ' : '所选选项 ') + value;
    }
    return answers.length > 1 ? (index + 1) + '. ' + resolved : resolved;
  }))).join('\n');
}

export function questionWhiteboard({key, editable, canSubmit = editable, current, submit, request, question, language, activePart,
  reading = false, correct = question.feedback?.correct ?? question.correct, submitted = question.answer_display ?? question.answer}) {
  if (!key || question.academy || question.hyperskill || question.interaction?.grading === 'unavailable') return;
  const ocrLanguage = language === 'en' ? 'en' : 'zh';
  const judged = typeof correct === 'boolean';
  const options = {key, editable, isCurrent: current,
    tutor: reading || judged ? {question: !reading, correct: judged ? correct : null, submitted: whiteboardText(submitted)} : null,
    recognizeSelection: (png, signal, outputFormat, multipleFormulas) => recognize(png, request, ocrLanguage,
      {purpose: 'expression', ...(outputFormat ? {outputFormat} : {}), ...(multipleFormulas ? {multipleFormulas} : {})}, signal)};
  if (!canSubmit || judged) return options;
  const content = document.createElement('template');
  content.innerHTML = [question.html, writtenStep(activePart) ?? activePart?.html].filter(Boolean).join('<br>');
  for (const element of content.content.querySelectorAll('script,style,template,[hidden],[inert],[aria-hidden="true"]')) element.remove();
  for (const element of content.content.querySelectorAll('[style]')) {
    if (element.style.display === 'none' || element.style.visibility === 'hidden') element.remove();
  }
  for (const details of content.content.querySelectorAll('details:not([open])')) details.replaceWith(details.querySelector('summary')?.textContent || '');
  for (const field of content.content.querySelectorAll('[data-blank-id]')) {
    field.replaceWith('{{blank:' + field.dataset.blankId + '}}');
  }
  for (const formula of content.content.querySelectorAll('[data-tex],[data-math-source]')) {
    formula.replaceWith(formula.getAttribute('data-tex') || formula.getAttribute('data-math-source') || '');
  }
  for (const image of content.content.querySelectorAll('img')) image.replaceWith(image.alt || '');
  for (const element of content.content.querySelectorAll('p,li,br,tr,div')) element.after('\n');
  const text = [...[content.content.textContent || question.question || '', question.constraints || ''].join('\n').trim()]
    .slice(0, 7000).join('').toWellFormed();
  const calculation = calculationContext(text, question, activePart);
  const submitCalculation = permitsKey(question.calculate, 'evaluate') &&
    !!calculation?.fields.every(field => field.format === 'latex');
  return {
    ...options, submitCalculation,
    submit: async (png, archive, signal, output) => {
      const active = () => !signal?.aborted && current();
      if (!active()) return '';
      const retry = ocrLanguage === 'en' ? 'Check the expression or submit the original answer.' : '请检查算式，或直接提交原作答。';
      if (output && (!submitCalculation || !permitsKey(question.calculate, 'evaluate'))) return retry;
      const [result] = await Promise.all([recognize(png, request, ocrLanguage, {question: text,
        ...(calculation ? {calculation} : {})}, signal), archive]);
      if (!active()) return '';
      if (result.status === 'insufficient') return result.feedback;
      let answer = result.answer;
      if (result.status === 'ready' && calculation && Array.isArray(result.answers)) {
        if (output && (result.answers.length !== calculation.fields.length ||
            result.answers.some((entry, i) => entry.id !== calculation.fields[i].id))) return retry;
        try { answer = await calculationAnswer(result.answers, calculation, ocrLanguage, output, question.calculate); }
        catch (error) {
          if (!output) throw error;
          return retry;
        }
      } else if (output && output.type !== 'latex') {
        // A transcription fallback cannot stand in for a requested calculation.
        return retry;
      }
      if (result.status !== 'ready' || typeof answer !== 'string' || !answer.trim()) {
        throw Error(ocrLanguage === 'en' ? 'The whiteboard could not be read.' : '未能读取白板作答。');
      }
      if (active()) await submit(prefix + answer);
      return '';
    },
  };
}
