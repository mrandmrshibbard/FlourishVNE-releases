const fs = require('fs');
const zlib = require('zlib');


class ArchiveDamaged extends Error {}
const damaged = () => new ArchiveDamaged('The project file’s table of contents is damaged.');
const MAX_ENTRY = 2 ** 31 - 1;

async function readAt(handle, position, length) {
  const buffer = Buffer.alloc(length);
  let done = 0;
  while (done < length) {
    const { bytesRead } = await handle.read(buffer, done, length - done, position + done);
    if (!bytesRead) throw damaged();
    done += bytesRead;
  }
  return buffer;
}

function zip64Values(extra, wanted) {
  for (let p = 0; p + 4 <= extra.length;) {
    const id = extra.readUInt16LE(p), size = extra.readUInt16LE(p + 2);
    if (id === 1) {
      const values = [];
      for (let q = p + 4; q + 8 <= p + 4 + size && values.length < wanted; q += 8) values.push(Number(extra.readBigUInt64LE(q)));
      return values;
    }
    p += 4 + size;
  }
  return [];
}

async function openArchive(filePath) {
  const handle = await fs.promises.open(filePath, 'r');
  try {
    const { size } = await handle.stat();
    if (size < 22) throw damaged();
    const tailLength = Math.min(size, 22 + 0xffff + 20);
    const tail = await readAt(handle, size - tailLength, tailLength);
    let end = -1;
    for (let i = tail.length - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { end = i; break; }
    if (end < 0) throw damaged();
    let count = tail.readUInt16LE(end + 10), tableSize = tail.readUInt32LE(end + 12), tableOffset = tail.readUInt32LE(end + 16);
    if ((count === 0xffff || tableSize === 0xffffffff || tableOffset === 0xffffffff) && end >= 20 && tail.readUInt32LE(end - 20) === 0x07064b50) {
      const record = await readAt(handle, Number(tail.readBigUInt64LE(end - 12)), 56);
      if (record.readUInt32LE(0) !== 0x06064b50) throw damaged();
      count = Number(record.readBigUInt64LE(32)); tableSize = Number(record.readBigUInt64LE(40)); tableOffset = Number(record.readBigUInt64LE(48));
    }
    if (tableOffset + tableSize > size) throw damaged();
    const table = await readAt(handle, tableOffset, tableSize);
    const entries = new Map();
    let p = 0;
    for (let n = 0; n < count; n++) {
      if (p + 46 > table.length || table.readUInt32LE(p) !== 0x02014b50) throw damaged();
      const flags = table.readUInt16LE(p + 8), method = table.readUInt16LE(p + 10);
      let compressed = table.readUInt32LE(p + 20), uncompressed = table.readUInt32LE(p + 24);
      const nameLength = table.readUInt16LE(p + 28), extraLength = table.readUInt16LE(p + 30), commentLength = table.readUInt16LE(p + 32);
      let offset = table.readUInt32LE(p + 42);
      const name = table.toString('utf8', p + 46, p + 46 + nameLength);
      const extra = table.subarray(p + 46 + nameLength, p + 46 + nameLength + extraLength);
      const wide = zip64Values(extra, 3);
      if (uncompressed === 0xffffffff) uncompressed = wide.shift() ?? uncompressed;
      if (compressed === 0xffffffff) compressed = wide.shift() ?? compressed;
      if (offset === 0xffffffff) offset = wide.shift() ?? offset;
      if (!name.endsWith('/')) entries.set(name, { flags, method, compressed, uncompressed, offset });
      p += 46 + nameLength + extraLength + commentLength;
    }
    return { handle, size, entries };
  } catch (error) {
    await handle.close().catch(() => {});
    throw error;
  }
}

async function readEntry(archive, name) {
  const entry = archive.entries.get(name);
  if (!entry) throw new Error('That file isn’t in the project archive.');
  if (entry.flags & 1) throw new Error('Encrypted project files aren’t supported.');
  if (entry.uncompressed > MAX_ENTRY || entry.compressed > MAX_ENTRY) throw new Error(`“${name}” in this project is over 2 GB, which is too large to open.`);
  const header = await readAt(archive.handle, entry.offset, 30);
  if (header.readUInt32LE(0) !== 0x04034b50) throw damaged();
  const start = entry.offset + 30 + header.readUInt16LE(26) + header.readUInt16LE(28);
  if (start + entry.compressed > archive.size) throw damaged();
  const data = await readAt(archive.handle, start, entry.compressed);
  if (entry.method === 0) return data;
  if (entry.method !== 8) throw new Error(`“${name}” uses a compression Flourish can’t read.`);
  return new Promise((resolve, reject) => zlib.inflateRaw(data, { maxOutputLength: Math.max(1, entry.uncompressed) }, (error, result) => {
    if (error) reject(error.code === 'ERR_BUFFER_TOO_LARGE' ? new Error(`“${name}” is larger than the project file says.`) : damaged());
    else resolve(result);
  }));
}

module.exports = { openArchive, readEntry, ArchiveDamaged };
