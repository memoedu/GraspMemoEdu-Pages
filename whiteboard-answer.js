import {personalBoardRecognition} from './whiteboard-account.js?v=047b406b483c958d';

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
  const personal=await personalBoardRecognition({png:'data:image/png;base64,'+image,
    outputFormat:fields.outputFormat||'latex',multipleFormulas:!!fields.multipleFormulas},signal);
  if(personal) return personal;
  return request('whiteboard/recognize', {method: 'POST', timeout: 38000, signal, body: {image, language, ...fields}});
}

// The board only receives a transcription endpoint. The question form owns grading.
export function questionWhiteboard({key, round, historical = false, editable, canSubmit = editable, current, request, question, language,
  reading = false, correct = question.feedback?.correct ?? question.correct, submitted = question.answer_display ?? question.answer}) {
  if (!key || question.academy || question.hyperskill || question.interaction?.grading === 'unavailable') return;
  const ocrLanguage = language === 'en' ? 'en' : 'zh';
  const judged = typeof correct === 'boolean';
  const questionKey = round == null ? null : key;
  return {key: questionKey ? JSON.stringify(['question-attempt', key, historical ? ['view',round] : round]) : key, questionKey,
    editable, canFill:Boolean(canSubmit && editable && !judged), isCurrent: current,
    tutor: reading || judged ? {question: !reading, correct: judged ? correct : null, submitted: whiteboardText(submitted)} : null,
    recognizeSelection: (png, signal, outputFormat, multipleFormulas) => recognize(png, request, ocrLanguage,
      {purpose: 'expression', ...(outputFormat ? {outputFormat} : {}), ...(multipleFormulas ? {multipleFormulas} : {})}, signal)};
}
