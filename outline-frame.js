export function outlineFrame({origin, title, document, editable, mode, language, onMessage}) {
  const frame = window.document.createElement('iframe');
  frame.title = title;
  frame.sandbox = 'allow-scripts allow-same-origin allow-downloads';
  frame.referrerPolicy = 'no-referrer';
  const url = new URL('/topic-editor/', origin);
  const {port1, port2} = new MessageChannel();
  port1.onmessage = ({data}) => onMessage(data);
  let loaded = false, connected = false;
  const connect = () => {
    if (!loaded || document === undefined || connected) return;
    connected = true;
    frame.contentWindow.postMessage({channel: 'graspmemoedu-tine-v1', document, editable, mode, language},
      url.origin, [port2]);
  };
  const open = outline => { document = outline; connect(); };
  frame.addEventListener('load', () => { loaded = true; connect(); }, {once: true});
  frame.src = url.href;
  return {frame, port: port1, open};
}
