let highlightRuntime;
let syntaxWorker;
let syntaxSequence = 0;
const syntaxRequests = new Map();
function syntaxMarkup(source, language, example) {
  if (syntaxWorker === null) return Promise.resolve(null);
  if (!syntaxWorker) {
    syntaxWorker = new Worker(new URL('./vendor/code-blocks/syntax.js?v=9c2272bdbffa1860', import.meta.url),
      {type: 'module'});
    syntaxWorker.addEventListener('message', ({data}) => syntaxRequests.get(data.id)?.(data.markup));
    syntaxWorker.addEventListener('error', () => {
      syntaxWorker.terminate();
      syntaxWorker = null;
      for (const complete of syntaxRequests.values()) complete(null);
    });
  }
  const id = ++syntaxSequence;
  return new Promise(resolve => {
    const timer = setTimeout(() => syntaxRequests.get(id)?.(null), 5000);
    syntaxRequests.set(id, markup => {
      clearTimeout(timer);
      syntaxRequests.delete(id);
      resolve(markup);
    });
    syntaxWorker.postMessage({id, source, language, example});
  });
}

export async function codeMarkup(source, language, example) {
  if (!language || source.length > 150_000 || example?.kind === 'output' || example?.kind === 'ambiguous' ||
      /^(?:text|plain-?text|no-highlight|(?:input|output)\d*)$/.test(language)) return null;
  let markup;
  try {
    markup = await syntaxMarkup(source, language, example);
  } catch { /* The fallback also works on browsers without the richer syntax engine. */ }
  if (markup == null && example?.kind !== 'transcript') {
    highlightRuntime ||= import('./vendor/code-blocks/highlight.js?v=9c2272bdbffa1860');
    markup = (await highlightRuntime).highlight(source, language);
  }
  return markup;
}
