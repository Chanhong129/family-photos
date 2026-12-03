// JPEG/WebP 앞부분에서 찍은 시각만 읽습니다. 사진 픽셀은 건드리지 않습니다.

export function readExifDateFromBuffer(buffer) {
  try {
    return read(buffer);
  } catch {
    return null;
  }
}

function read(buffer) {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 16) return null;
  let tiff = -1;
  if (view.getUint16(0) === 0xffd8) {
    let p = 2;
    while (p + 4 < bytes.length) {
      if (bytes[p] !== 0xff) break;
      const marker = bytes[p + 1];
      if (marker === 0xda || marker === 0xd9) break;
      const size = view.getUint16(p + 2);
      if (size < 2 || p + 2 + size > bytes.length) break;
      if (marker === 0xe1 && size >= 8) {
        if (bytes[p + 4] === 0x45 && bytes[p + 5] === 0x78 && bytes[p + 6] === 0x69 && bytes[p + 7] === 0x66) {
          tiff = p + 10;
          break;
        }
      }
      p += 2 + size;
    }
  } else if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") {
    let p = 12;
    while (p + 8 <= bytes.length) {
      const tag = ascii(bytes, p, 4);
      const size = view.getUint32(p + 4, true);
      if (tag === "EXIF") {
        tiff = p + 8;
        break;
      }
      p += 8 + size + (size % 2);
    }
  }
  if (tiff < 0 || tiff + 8 > bytes.length) return null;
  return parseTiff(view, tiff);
}

function parseTiff(view, tiff) {
  const le = view.getUint16(tiff) === 0x4949;
  const u16 = (offset) => (offset + 2 <= view.byteLength ? view.getUint16(offset, le) : 0);
  const u32 = (offset) => (offset + 4 <= view.byteLength ? view.getUint32(offset, le) : 0);
  if (u16(tiff + 2) !== 42) return null;
  const ifd0 = tiff + u32(tiff + 4);
  let dateTime = null;
  let exifPtr = null;
  for (const entry of entries(view, ifd0, tiff, le)) {
    if (entry.tag === 0x0132) dateTime = readAscii(view, entry.offset, entry.count);
    if (entry.tag === 0x8769) exifPtr = tiff + u32(entry.offset);
  }
  let original = null;
  let digitized = null;
  if (exifPtr) {
    for (const entry of entries(view, exifPtr, tiff, le)) {
      if (entry.tag === 0x9003) original = readAscii(view, entry.offset, entry.count);
      if (entry.tag === 0x9004) digitized = readAscii(view, entry.offset, entry.count);
    }
  }
  return parseExifDate(original || digitized || dateTime);
}

function entries(view, ifd, tiff, le) {
  if (ifd + 2 > view.byteLength) return [];
  const count = view.getUint16(ifd, le);
  const list = [];
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > view.byteLength) break;
    const tag = view.getUint16(entry, le);
    const type = view.getUint16(entry + 2, le);
    const n = view.getUint32(entry + 4, le);
    const typeSize = type === 2 ? 1 : type === 3 ? 2 : type === 4 ? 4 : 1;
    const bytes = n * typeSize;
    const offset = bytes <= 4 ? entry + 8 : tiff + view.getUint32(entry + 8, le);
    list.push({ tag, count: n, offset });
  }
  return list;
}

function readAscii(view, offset, count) {
  if (offset < 0 || count <= 0 || offset + count > view.byteLength) return null;
  let text = "";
  const bytes = new Uint8Array(view.buffer, view.byteOffset + offset, count);
  for (const byte of bytes) {
    if (byte === 0) break;
    text += String.fromCharCode(byte);
  }
  return text;
}

function parseExifDate(raw) {
  if (!raw) return null;
  const match = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(raw.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const local = new Date(year, month - 1, day, Number(match[4]), Number(match[5]), Number(match[6]));
  if (Number.isNaN(local.getTime())) return null;
  const date = `${match[1]}-${match[2]}-${match[3]}`;
  return { date, iso: local.toISOString() };
}

function ascii(bytes, offset, length) {
  let text = "";
  for (let i = 0; i < length; i++) text += String.fromCharCode(bytes[offset + i] ?? 0);
  return text;
}
