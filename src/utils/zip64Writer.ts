import type JSZip from 'jszip';

const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        table[n] = c >>> 0;
    }
    return table;
})();

export function crc32(data: Uint8Array): number {
    let crc = 0xffffffff;
    for (let i = 0; i < data.length; i++) crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
}

const MAX32 = 0xffffffff;
const SLICE = 8 * 1024 * 1024;

function dosDateTime(date: Date) {
    const time = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
    const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
    return { time, day };
}

export async function writeZip64(
    zip: JSZip,
    write: (chunk: Uint8Array) => Promise<void>,
    options: { forceZip64?: boolean; now?: Date } = {},
): Promise<void> {
    const files: { name: string; file: JSZip.JSZipObject }[] = [];
    zip.forEach((name, file) => { if (!file.dir) files.push({ name, file }); });
    const { time, day } = dosDateTime(options.now ?? new Date());
    const encoder = new TextEncoder();
    const directory: Uint8Array[] = [];
    let offset = 0;
    const emit = async (bytes: Uint8Array) => {
        for (let start = 0; start < bytes.length; start += SLICE) await write(bytes.subarray(start, Math.min(bytes.length, start + SLICE)));
        offset += bytes.length;
    };

    for (const { name, file } of files) {
        const data = await file.async('uint8array');
        const nameBytes = encoder.encode(name), crc = crc32(data), at = offset;
        const local = new DataView(new ArrayBuffer(30));
        local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true);
        local.setUint16(8, 0, true); local.setUint16(10, time, true); local.setUint16(12, day, true);
        local.setUint32(14, crc, true); local.setUint32(18, data.length, true); local.setUint32(22, data.length, true);
        local.setUint16(26, nameBytes.length, true); local.setUint16(28, 0, true);
        await emit(new Uint8Array(local.buffer));
        await emit(nameBytes);
        await emit(data);

        const wideOffset = options.forceZip64 || at >= MAX32;
        const extra = new DataView(new ArrayBuffer(wideOffset ? 12 : 0));
        if (wideOffset) { extra.setUint16(0, 1, true); extra.setUint16(2, 8, true); extra.setBigUint64(4, BigInt(at), true); }
        const entry = new DataView(new ArrayBuffer(46));
        entry.setUint32(0, 0x02014b50, true); entry.setUint16(4, 45, true); entry.setUint16(6, wideOffset ? 45 : 20, true);
        entry.setUint16(8, 0x0800, true); entry.setUint16(10, 0, true); entry.setUint16(12, time, true); entry.setUint16(14, day, true);
        entry.setUint32(16, crc, true); entry.setUint32(20, data.length, true); entry.setUint32(24, data.length, true);
        entry.setUint16(28, nameBytes.length, true); entry.setUint16(30, extra.byteLength, true);
        entry.setUint32(42, wideOffset ? MAX32 : at, true);
        directory.push(new Uint8Array(entry.buffer), nameBytes, new Uint8Array(extra.buffer));
    }

    const tableOffset = offset;
    for (const part of directory) await emit(part);
    const tableSize = offset - tableOffset;
    const wideEnd = options.forceZip64 || tableOffset >= MAX32 || tableSize >= MAX32 || files.length >= 0xffff;
    if (wideEnd) {
        const recordOffset = offset;
        const record = new DataView(new ArrayBuffer(56));
        record.setUint32(0, 0x06064b50, true); record.setBigUint64(4, 44n, true); record.setUint16(12, 45, true); record.setUint16(14, 45, true);
        record.setBigUint64(24, BigInt(files.length), true); record.setBigUint64(32, BigInt(files.length), true);
        record.setBigUint64(40, BigInt(tableSize), true); record.setBigUint64(48, BigInt(tableOffset), true);
        await emit(new Uint8Array(record.buffer));
        const locator = new DataView(new ArrayBuffer(20));
        locator.setUint32(0, 0x07064b50, true); locator.setBigUint64(8, BigInt(recordOffset), true); locator.setUint32(16, 1, true);
        await emit(new Uint8Array(locator.buffer));
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, wideEnd ? 0xffff : files.length, true); end.setUint16(10, wideEnd ? 0xffff : files.length, true);
    end.setUint32(12, wideEnd ? MAX32 : tableSize, true); end.setUint32(16, wideEnd ? MAX32 : tableOffset, true);
    await emit(new Uint8Array(end.buffer));
}
