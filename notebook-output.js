import {joined} from './notebook-source.js?v=08d67ca5361946d0';

const raster = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
const plotMime = 'application/vnd.plotly.v1+json';
const plotScript = new URL('./vendor/notebook-output/plotly-strict.min.js?v=08d67ca5361946d0', import.meta.url);

function pre(text, className = '') {
  const element = document.createElement('pre');
  element.className = className;
  element.textContent = text.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '');
  return element;
}

function htmlFrame(html) {
  const frame = document.createElement('iframe');
  frame.title = '富文本输出';
  frame.setAttribute('sandbox', '');
  frame.loading = 'lazy';
  frame.referrerPolicy = 'no-referrer';
  const template = document.createElement('template');
  template.innerHTML = html;
  for (const inactive of template.content.querySelectorAll('script,meta,base,iframe,frame,object,embed,link,form')) inactive.remove();
  frame.srcdoc = '<!doctype html><meta charset="utf-8">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">' +
    '<style>body{font:15px system-ui;margin:8px;overflow-wrap:anywhere}pre{white-space:pre-wrap}img,svg{max-width:100%;height:auto}</style>' + template.innerHTML;
  return frame;
}

function chart(value, whenVisible) {
  const frame = document.createElement('iframe');
  frame.title = '交互图表';
  frame.className = 'notebookPlot';
  frame.referrerPolicy = 'no-referrer';
  frame.setAttribute('sandbox', 'allow-scripts');
  const json = JSON.stringify(value).replaceAll('<', '\\u003c');
  const plotSource = plotScript.origin + plotScript.pathname;
  const html = '<!doctype html><meta charset="utf-8">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src ' + plotSource +
    ' \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; base-uri \'none\'; form-action \'none\'">' +
    '<style>body{margin:0;font:14px system-ui}#plot{height:100vh}</style><div id="plot">正在加载图表…</div>' +
    '<script src="' + plotScript.href + '" crossorigin="anonymous" integrity="sha384-tJr69ezEr/i/PYXDsp5lbbNFu/5lK59Q+aYpiwwBrM8fGDXQPelTfQ/H3KIe6b7w"></script>' +
    '<script type="application/json" id="data">' + json + '</script>' +
    '<script>(async()=>{const plot=document.getElementById("plot"); try{const spec=JSON.parse(document.getElementById("data").textContent); ' +
    'plot.textContent=""; await Plotly.newPlot(plot,spec.data,{...spec.layout,autosize:true,width:undefined,height:undefined},' +
    '{responsive:true,displaylogo:false}); if(spec.frames?.length) await Plotly.addFrames(plot,spec.frames);}catch{plot.textContent="图表暂无法显示，可在原始文件中查看数据。";}})();</script>';
  whenVisible(frame, () => { frame.srcdoc = html; });
  return frame;
}

export function renderSavedOutputs(parent, outputs, whenVisible) {
  if (!Array.isArray(outputs) || !outputs.length) return;
  const details = document.createElement('details');
  details.open = true;
  details.className = 'notebookSavedOutput';
  const label = document.createElement('summary');
  label.textContent = '已保存的输出';
  details.append(label);
  for (const output of outputs) {
    if (output?.output_type === 'stream') details.append(pre(joined(output.text)));
    else if (output?.output_type === 'error') details.append(pre(joined(
      Array.isArray(output.traceback) ? output.traceback.join('\n') : output.evalue), 'notebookError'));
    else if (output?.data && typeof output.data === 'object') {
      const bundle = output.data;
      const image = raster.find(type => /^[A-Za-z0-9+/=]+$/.test(joined(bundle[type])));
      if (Array.isArray(bundle[plotMime]?.data)) details.append(chart(bundle[plotMime], whenVisible));
      else if (image) {
        const img = document.createElement('img');
        img.src = 'data:' + image + ';base64,' + joined(bundle[image]);
        img.alt = '单元格输出图片';
        img.loading = 'lazy';
        details.append(img);
      } else if (joined(bundle['text/html'])) details.append(htmlFrame(joined(bundle['text/html'])));
      else if (joined(bundle['image/svg+xml'])) details.append(htmlFrame(joined(bundle['image/svg+xml'])));
      else if (joined(bundle['text/plain'])) details.append(pre(joined(bundle['text/plain'])));
      else details.append(pre('此输出类型保存在原始文件中'));
    }
  }
  parent.append(details);
}
