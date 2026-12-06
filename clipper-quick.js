import {clipText as tx} from './clipper.js?v=8d2ab6489a4b31d2';

export function createClipperFeedback() {
  const panel = document.createElement('div');
  panel.className = 'clipperQuickFeedback';
  panel.hidden = true;
  const message = document.createElement('span');
  message.setAttribute('role', 'status');
  const replay = document.createElement('button'), draft = document.createElement('button');
  for (const button of [replay, draft]) {
    button.type = 'button';
    button.className = 'textButton';
    button.hidden = true;
  }
  replay.textContent = tx('重读', 'Replay');
  draft.textContent = tx('打开草稿', 'Open draft');
  panel.append(message, replay, draft);
  document.body.append(panel);
  let anchor, timer;

  function hide() {
    clearTimeout(timer);
    anchor = null;
    panel.hidden = true;
  }

  function place() {
    if (panel.hidden) return;
    const rect = anchor?.();
    panel.classList.toggle('clipperQuickUnanchored', !rect);
    if (!rect) return;
    if (rect.bottom < 0 || rect.top > innerHeight) { hide(); return; }
    const width = panel.offsetWidth, height = panel.offsetHeight;
    const left = Math.min(document.documentElement.clientWidth - width - 8, rect.right - width);
    panel.style.left = Math.max(8, left) + 'px';
    panel.style.top = (rect.top >= height + 12 ? rect.top - height - 6 : rect.bottom + 6) + 'px';
  }

  panel.addEventListener('pointerdown', event => event.preventDefault());
  return {
    hide, place, contains: target => panel.contains(target),
    begin(rect, reading) {
      clearTimeout(timer);
      anchor = rect;
      replay.hidden = draft.hidden = true;
      const update = ({text, play, open, dismiss}) => {
        if (text != null) message.textContent = text;
        replay.hidden = !play;
        replay.onclick = play ? () => void play().catch(error => { message.textContent = error.message; place(); }) : null;
        draft.hidden = !open;
        draft.onclick = open ? () => { hide(); open(); } : null;
        if (dismiss) timer = setTimeout(hide, 3000);
        place();
      };
      panel.hidden = false;
      update({text: reading ? tx('正在查词义…', 'Looking up meaning…') : tx('正在处理…', 'Working…')});
      return update;
    },
  };
}

// Start the first English pronunciation from the click. A recording prepared by
// the shared workflow remains the source for replay and for the saved card.
let stopPendingSpeech;
export function speakClipperWord(source, values, speechBinding) {
  const engine = window.speechSynthesis;
  if (!engine || !window.SpeechSynthesisUtterance || !values.languageAutoRead || !values.speechAutoPlay || !values.autoVoice ||
      speechBinding?.active || values.englishVoice !== 'en-US-AnaNeural' || source.assets?.length ||
      values.contextEnabled && /\$|\\[([]/.test((source.prefix || '') + (source.suffix || ''))) return null;
  const word = source.text;
  if (!/^[A-Za-z]+(?:[-'’][A-Za-z]+)*$/.test(word)) return null;
  // A partial word is completed by the common workflow before provider speech.
  if (/[A-Za-z'’-]$/.test(source.prefix ?? '') || /^[A-Za-z'’-]/.test(source.suffix ?? '')) return null;
  const voice = engine.getVoices().find(entry => entry.localService && /^en(?:-|$)/i.test(entry.lang));
  if (!voice) return null;
  const utterance = new SpeechSynthesisUtterance(word);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = 1 + values.ratePercent / 100;
  utterance.pitch = 1 + values.pitchHz / 100;
  utterance.volume = Math.min(1, 1 + values.volumePercent / 100);
  stopPendingSpeech?.();
  return new Promise(resolve => {
    const stop = () => { done(false); engine.cancel(); };
    const timer = setTimeout(stop, 450);
    const done = started => {
      clearTimeout(timer);
      if (stopPendingSpeech === stop) stopPendingSpeech = null;
      resolve(started);
    };
    stopPendingSpeech = stop;
    utterance.onstart = () => done(true);
    utterance.onerror = () => done(false);
    try {
      engine.cancel();
      engine.speak(utterance);
    } catch {
      done(false);
    }
  });
}
