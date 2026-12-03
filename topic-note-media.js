const imageName = /^[a-f0-9]{64}\.png$/;
const maxImage = 6 * 1024 * 1024;

function decode(data) {
  return Uint8Array.from(atob(data), character => character.charCodeAt(0));
}

function encode(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function imageBytes(source, root) {
  const data = /^data:(image\/(?:png|jpeg|webp|gif|avif));base64,([a-z0-9+/=]+)$/i.exec(source);
  if (data && data[2].length <= maxImage * 4 / 3) {
    const blob = new Blob([decode(data[2])], {type: data[1]});
    if (blob.type === 'image/png') return blob;
    const bitmap = await createImageBitmap(blob);
    try { return await png(bitmap, bitmap.width, bitmap.height); }
    finally { bitmap.close(); }
  }
  // The parent can use the actual displayed image, including a Blob URL from
  // an authenticated course response. The editor cannot instruct it to fetch a URL.
  const image = [...root.querySelectorAll('#lessonContent img, #portalContent img')].find(item => item.complete && item.naturalWidth && item.getClientRects().length &&
    (item.currentSrc === source || item.src === source));
  if (!image) throw Error('image_source_unavailable');
  if (source.startsWith('blob:')) {
    const blob = await (await fetch(source)).blob();
    if (blob.type === 'image/png') return blob;
  }
  return png(image, image.naturalWidth, image.naturalHeight);
}

async function png(image, width, height) {
  if (!width || !height || width * height > 24_000_000) throw Error('image_size');
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').drawImage(image, 0, 0);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw Error('image_encode');
  return blob;
}

export async function noteAsset(path, request, root, action, value, owned, readSource) {
  if (action === 'read' && typeof value === 'string') {
    if (imageName.test(value)) {
      const {data} = await request(path + '&name=' + value, {fresh: true});
      return {bytes: decode(data)};
    }
    if (value.length <= 2048 && owned()) {
      const blob = await readSource(value);
      if (blob.size <= maxImage && /^image\//.test(blob.type)) return {bytes: new Uint8Array(await blob.arrayBuffer())};
    }
    throw Error('image_source_unavailable');
  }
  let blob;
  if (action === 'save' && value instanceof Uint8Array && value.byteLength <= maxImage) {
    if (value[0] === 0x89 && value[1] === 0x50 && value[2] === 0x4e && value[3] === 0x47) {
      blob = new Blob([value], {type: 'image/png'});
    } else {
      const bitmap = await createImageBitmap(new Blob([value]));
      try { blob = await png(bitmap, bitmap.width, bitmap.height); }
      finally { bitmap.close(); }
    }
  } else if (action === 'import' && typeof value === 'string' && value.length <= maxImage * 4 / 3 + 64) {
    blob = await imageBytes(value, root);
  }
  if (!blob || blob.size > maxImage) throw Error('image_size');
  const data = await encode(blob);
  if (!owned()) throw Error('image_owner_changed');
  const {name} = await request(path, {method: 'POST', body: {data}, timeout: 25_000});
  return {name, ...(action === 'import' ? {bytes: decode(data)} : {})};
}
