// Old numbered-step imports appended a synthetic paragraph to a free response.
// Keep the original JSON wire format for those attempts, including drafts.
export function writtenStep(part) {
  const spec = part?.interaction, blank = spec?.blanks?.[0];
  if (spec?.type !== 'fill_blank' || spec.grading !== 'semantic' || spec.blanks?.length !== 1 ||
      blank?.id !== 'result' || blank.label || blank.input_method) return null;
  const html = part.html || '';
  const marker = /<p>\s*\{\{blank:result\}\}\s*<\/p>(?=\s*(?:<\/div>\s*)*$)/i;
  if (!marker.test(html) || html.indexOf('{{blank:') !== html.lastIndexOf('{{blank:')) return null;
  return html.replace(marker, '');
}

export function hasAnswerMarkdown(text) {
  return /(?:^|\n)\s*(?:#{1,6}\s|[-+*] |\d+[.)] |> )|[*_~]{2}\S|`|\[.+?\]\(|(?:^|[\s（(])[*_][^*_\n]+[*_](?!\w)/u.test(text);
}

// Use the site's existing Marked + DOMPurify + KaTeX renderer. Never replace
// the source field or move its caret while composing. Ignore slow stale renders.
export async function renderWrittenAnswer(element, text) {
  element.textContent = text;
  try {
    const {renderChatMarkdown} = await import('./vendor/chat/chat.js?v=74f42df0b4a3e04b');
    if (element.textContent === text) renderChatMarkdown(element, text.replace(/!\[([^\]]*)\]\(help-image:[^)]+\)/gi, '$1'));
  } catch { /* Keep the source readable if the optional renderer is unavailable. */ }
}
