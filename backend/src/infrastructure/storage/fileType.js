// INFRASTRUCTURE: визначення реального типу файлу за "магічними" байтами (mimetype від клієнта підробляється).
const startsWith = (buf, bytes) => bytes.every((b, i) => buf[i] === b);

function sniffFileType(buf) {
  if (!buf || buf.length < 12) return null;
  if (startsWith(buf, [0xff, 0xd8, 0xff])) return { mime: 'image/jpeg', ext: 'jpg' };
  if (startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: 'image/png', ext: 'png' };
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return { mime: 'image/webp', ext: 'webp' };
  if (buf.toString('ascii', 0, 4) === '%PDF') return { mime: 'application/pdf', ext: 'pdf' };
  return null;
}

module.exports = { sniffFileType };
