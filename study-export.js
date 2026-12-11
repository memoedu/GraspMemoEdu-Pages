import {ct} from './context-library-messages.js?v=a177ec676a8b4e5b';
import {t} from './i18n.js?v=a177ec676a8b4e5b';

export function downloadText(filename, type, text) {
  const url = URL.createObjectURL(new Blob([text], {type}));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// The reader stores plain text. Preserve it when pasted into a Markdown renderer.
function markdownText(text) {
  return text.replace(/\r\n?/g, '\n').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/[\\\x60*_{}[\]()#|~>!$^=]/g, '\\$&')
    .replace(/^(\s*)([-+]|\d+[.)])(?=\s)/gm, (_, space, marker) => space + marker.slice(0, -1) + '\\' + marker.at(-1));
}
const quote = text => markdownText(text).split('\n').map(line => '> ' + line).join('\n');

export function readingMarkdown(data) {
  const order = new Map(data.material.paragraphs.map((paragraph, i) => [paragraph.id, i]));
  const current = data.records.filter(record => !record.stale).sort((a, b) =>
    order.get(a.paragraph_id) - order.get(b.paragraph_id) || a.quote.start - b.quote.start || a.quote.end - b.quote.end);
  const lines = ['# ' + markdownText(data.material.title.replace(/[\r\n]+/g, ' '))];
  function append(record, heading) {
    lines.push('### ' + heading + (record.marked ? ct(' · 疑惑') : ''), quote(record.quote.exact));
    if (record.context && record.context !== record.quote.exact) lines.push('**' + ct('原文') + '**', quote(record.context));
    if (record.note) lines.push('**' + ct('笔记') + '**', markdownText(record.note));
  }
  for (const record of current) append(record, ct('第 {n} 段', {n: order.get(record.paragraph_id) + 1}));
  const earlier = data.records.filter(record => record.stale);
  if (earlier.length) lines.push('## ' + ct('旧版摘记'));
  for (const record of earlier) append(record, markdownText(record.content_version));
  return lines.join('\n\n') + '\n';
}

function icsText(text) {
  return text.replace(/\\/g, '\\\\').replace(/\r\n?|\n/g, '\\n').replace(/[,;]/g, '\\$&');
}

// RFC 5545 counts UTF-8 octets, including the space on continuation lines.
function foldLine(line) {
  const encoder = new TextEncoder();
  let result = '', width = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (width + bytes > 75) { result += '\r\n '; width = 1; }
    result += char;
    width += bytes;
  }
  return result;
}

export async function reviewCalendar(month, dates, learner, generated, timezone) {
  const encoder = new TextEncoder();
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode('GraspMemoEdu/reviews/' + learner));
  const owner = Array.from(new Uint8Array(hash).slice(0, 16), byte => byte.toString(16).padStart(2, '0')).join('');
  const stamp = generated.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const generatedDay = new Intl.DateTimeFormat('en-CA', {timeZone: timezone, dateStyle: 'short'}).format(generated);
  const description = t('students.calendarSnapshot', {date: generatedDay});
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GraspMemoEdu//Review Calendar//EN', 'CALSCALE:GREGORIAN'];
  const date = new Date(month + '-01T00:00:00Z');
  while (date.toISOString().startsWith(month + '-')) {
    const key = date.toISOString().slice(0, 10), start = key.replace(/-/g, '');
    date.setUTCDate(date.getUTCDate() + 1);
    const counts = dates.get(key) || {count: 0, blocked: 0};
    lines.push('BEGIN:VEVENT', 'UID:' + owner + '-' + start + '@graspmemoedu', 'DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + start, 'DTEND;VALUE=DATE:' + date.toISOString().slice(0, 10).replace(/-/g, ''),
      'SUMMARY:' + icsText(t('students.calendarEvent', counts)), 'DESCRIPTION:' + icsText(description),
      'TRANSP:TRANSPARENT', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
