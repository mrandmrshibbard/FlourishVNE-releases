'use strict';
const fs = require('fs');
const path = require('path');

const TYPES = {
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg',
  '.wav': 'audio/wav', '.flac': 'audio/flac', '.weba': 'audio/webm',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.ogv': 'video/ogg', '.mkv': 'video/x-matroska',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bmp': 'image/bmp',
};

function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header || '').trim());
  if (!m || (m[1] === '' && m[2] === '')) return null;
  let start, end;
  if (m[1] === '') {
    const n = Number(m[2]);
    if (n === 0) return 'unsatisfiable';
    start = Math.max(0, size - n); end = size - 1;
  } else {
    start = Number(m[1]); end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || start > end) return 'unsatisfiable';
  return { start, end };
}

const contentType = filePath => TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';

function fileBody(filePath, start, end) {
  const file = fs.createReadStream(filePath, { start, end });
  let over = false;
  file.pause();
  return new ReadableStream({
    start(controller) {
      file.on('data', chunk => {
        if (over) return;
        try { controller.enqueue(new Uint8Array(chunk)); } catch { over = true; file.destroy(); return; }
        if (!(controller.desiredSize > 0)) file.pause();
      });
      file.on('end', () => { if (over) return; over = true; try { controller.close(); } catch {  } });
      file.on('error', err => { if (over) return; over = true; try { controller.error(err); } catch {  } });
    },
    pull() { if (!over) file.resume(); },
    cancel() { over = true; file.destroy(); },
  });
}

function rangeResponse(filePath, rangeHeader) {
  if (!rangeHeader) return null;
  const size = fs.statSync(filePath).size;
  const range = parseRange(rangeHeader, size);
  if (range === null) return null;
  if (range === 'unsatisfiable') return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}`, 'Accept-Ranges': 'bytes' } });
  const body = fileBody(filePath, range.start, range.end);
  return new Response(body, {
    status: 206,
    headers: {
      'Content-Type': contentType(filePath),
      'Content-Length': String(range.end - range.start + 1),
      'Content-Range': `bytes ${range.start}-${range.end}/${size}`,
      'Accept-Ranges': 'bytes',
    },
  });
}

module.exports = { parseRange, rangeResponse, contentType, fileBody };
