// DOM ranges and Intl.Segmenter use UTF-16 offsets. Only reader API anchors use code points.
const letter = /\p{L}/u;
const joiner = /^['’\u2010\u2011-]$/u;
const unspaced = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}\p{Script=Tibetan}]/u;
const segmenters = new Map();
const normalize = text => text.normalize('NFC').replaceAll('’', "'").toLowerCase()
  .replaceAll('ß', 'ss').replaceAll('ς', 'σ').replace(/\s+/gu, ' ');

export function languageTag(language) {
  if (!language) return 'und';
  try { return Intl.getCanonicalLocales(language.trim())[0].toLowerCase(); }
  catch { return 'und'; }
}

function segmenter(locale, granularity) {
  if (!Intl.Segmenter) return null;
  const key = locale + ':' + granularity;
  if (!segmenters.has(key)) {
    if (segmenters.size > 32) segmenters.clear();
    segmenters.set(key, new Intl.Segmenter(languageTag(locale), {granularity}));
  }
  return segmenters.get(key);
}

export function isTerm(text) {
  return Boolean(text && text.length <= 600 && [...text].length <= 300 && letter.test(text));
}

function* characters(text) {
  const splitter = segmenter('und', 'grapheme');
  if (splitter) yield* splitter.segment(text);
  else for (const match of text.matchAll(/\P{M}\p{M}*/gu)) yield {index: match.index, segment: match[0]};
}

export function* wordSegments(text, language = 'und') {
  const splitter = segmenter(language, 'word');
  if (!splitter) {
    for (const match of text.matchAll(/\p{L}[\p{L}\p{M}\p{N}\u200c\u200d]*(?:['’\u2010\u2011-]\p{L}[\p{L}\p{M}\p{N}]*)*/gu)) {
      if (unspaced.test(match[0])) {
        for (const char of characters(match[0])) yield {text: char.segment, start: match.index + char.index};
      } else yield {text: match[0], start: match.index};
    }
    return;
  }
  let previous;
  for (const {segment, index, isWordLike} of splitter.segment(text)) {
    if (!isWordLike || !letter.test(segment)) continue;
    // Keep e.g. l'école and state-of-the-art intact, without merging words on either side of a dash.
    if (previous && joiner.test(text.slice(previous.start + previous.text.length, index))) {
      previous.text = text.slice(previous.start, index + segment.length);
      continue;
    }
    if (previous) yield previous;
    previous = {text: segment, start: index};
  }
  if (previous) yield previous;
}

// A user can select a shorter or longer compound than the dictionary would segment.
// Compare unspaced scripts by grapheme, and other scripts by whole words only.
function units(text, language) {
  // Avoid allocating an ICU iterator for every simple headword in a large library.
  if (!unspaced.test(text) && /^\p{L}[\p{L}\p{M}\p{Nd}]*$/u.test(text)) {
    return [{start: 0, end: text.length, key: normalize(text), gap: ''}];
  }
  const parts = [];
  let end = 0;
  function append(value, start) {
    parts.push({start, end: start + value.length, key: normalize(value), gap: normalize(text.slice(end, start))});
    end = start + value.length;
  }
  for (const part of wordSegments(text, language)) {
    if (unspaced.test(part.text)) {
      for (const char of characters(part.text)) append(char.segment, part.start + char.index);
    } else append(part.text, part.start);
  }
  return parts;
}

function resolve(candidates, language, explicit = false) {
  const exact = candidates.filter(term => term.language === language);
  const primary = language.split('-')[0];
  const same = candidates.filter(term => term.language === primary ||
    (language === primary && term.language.startsWith(primary + '-')));
  const fallback = candidates.filter(term => term.language === 'und');
  const pool = exact.length ? exact : same.length ? same : explicit ? [] :
    fallback.length ? fallback : language === 'und' ? candidates : [];
  // A library collision must never silently recolor an unrelated card.
  const local = pool.filter(term => term.site);
  return local.length === 1 ? local[0] : pool.length === 1 ? pool[0] : null;
}

export function wordIndex(terms = []) {
  const byText = new Map(), first = new Map(), ids = new Map();
  for (const term of terms) {
    ids.set(term.id, term);
    for (const variant of new Set([term.text, ...(term.forms || [])])) {
      const text = variant.replaceAll('\u200b', '').trim();
      if (!isTerm(text)) continue;
      const key = normalize(text);
      let candidates = byText.get(key);
      if (!candidates) {
        byText.set(key, candidates = []);
      }
      // Cleared and historical entries are still selectable. Only build a
      // highlight pattern once the spelling has its first visible mark.
      if (term.status && !candidates.some(previous => previous.status)) {
        const sequence = units(text, term.language);
        if (sequence.length) {
          const head = sequence[0].key;
          if (!first.has(head)) first.set(head, []);
          // Keep punctuation from manual selections such as C++ or .NET.
          const before = text.slice(0, sequence[0].start);
          const after = text.slice(sequence.at(-1).end);
          first.get(head).push({sequence, candidates, before, after, length: text.length});
        }
      }
      if (!candidates.includes(term)) candidates.push(term);
    }
  }
  for (const options of first.values()) options.sort((a, b) => b.sequence.length - a.sequence.length || b.length - a.length);

  function find(text, language = 'und', explicit = false) {
    return resolve(byText.get(normalize(text.trim())) || [], languageTag(language), explicit);
  }
  function* matches(text, language = 'und') {
    if (!first.size) return;
    language = languageTag(language);
    const parts = units(text, language);
    let cursor = 0;
    for (let i = 0; i < parts.length; i++) {
      const options = first.get(parts[i].key);
      if (!options) continue;
      for (const {sequence, candidates, before, after} of options) {
        if (!sequence.every(({key, gap}, j) => parts[i + j]?.key === key && (!j || parts[i + j].gap === gap))) continue;
        const start = parts[i].start - before.length, end = parts[i + sequence.length - 1].end + after.length;
        if (start < cursor || !text.startsWith(before, start) || !text.startsWith(after, end - after.length)) continue;
        const term = resolve(candidates, language);
        if (!term || !term.status) continue;
        yield {start, end, term};
        cursor = end;
        i += sequence.length - 1;
        break;
      }
    }
  }
  return {find, matches, byId: id => ids.get(id), size: terms.length, hasHighlights: Boolean(first.size)};
}

export function contextFor({prefix = '', text, suffix = '', language}, values = {}) {
  if (values.contextEnabled === false) return '';
  const before = [...prefix].slice(-800).join(''), after = [...suffix].slice(0, 800).join('');
  const passage = before + text + after;
  const splitter = segmenter(language, 'sentence');
  if (values.contextGranularity === 'paragraph' || !splitter) return passage.trim();
  const sentences = splitter.segment(passage);
  const first = sentences.containing(before.length), last = sentences.containing(before.length + text.length - 1);
  return first && last ? passage.slice(first.index, last.index + last.segment.length).trim() : passage.trim();
}
