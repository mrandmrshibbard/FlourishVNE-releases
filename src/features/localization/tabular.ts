
export type Rows = string[][];

const BOM = '﻿';

const normalizeCellText = (value: string): string => value.replace(/\r\n?/g, '\n');


const needsQuoting = (value: string): boolean =>
    value.includes(',') || value.includes('"') || value.includes('\n') || value.includes('\r')
    || value !== value.trim();

const quote = (value: string): string =>
    needsQuoting(value) ? `"${value.replace(/"/g, '""')}"` : value;

export interface WriteCsvOptions {
    bom?: boolean;
    crlf?: boolean;
}

export function writeCsv(rows: Rows, options: WriteCsvOptions = {}): string {
    const eol = options.crlf === false ? '\n' : '\r\n';
    const body = rows.map(row => row.map(cell => quote(cell ?? '')).join(',')).join(eol);
    return (options.bom === false ? '' : BOM) + body + (rows.length ? eol : '');
}

export function parseCsv(text: string): Rows {
    if (!text) return [];
    let src = text.startsWith(BOM) ? text.slice(1) : text;

    const rows: Rows = [];
    let row: string[] = [];
    let field = '';
    let inQuotes = false;
    let fieldWasQuoted = false;

    const endField = () => { row.push(normalizeCellText(field)); field = ''; fieldWasQuoted = false; };
    const endRow = () => { endField(); rows.push(row); row = []; };

    for (let i = 0; i < src.length; i++) {
        const ch = src[i];

        if (inQuotes) {
            if (ch === '"') {
                if (src[i + 1] === '"') { field += '"'; i++; }
                else inQuotes = false;
            } else {
                field += ch;
            }
            continue;
        }

        if (ch === '"' && field === '') { inQuotes = true; fieldWasQuoted = true; continue; }
        if (ch === ',') { endField(); continue; }
        if (ch === '\r') {
            if (src[i + 1] === '\n') i++;
            endRow();
            continue;
        }
        if (ch === '\n') { endRow(); continue; }
        field += ch;
    }

    if (inQuotes || field !== '' || fieldWasQuoted || row.length > 0) endRow();

    return rows;
}


export interface SheetLayout {
    hiddenColumns?: number[];
    columnWidths?: Record<number, number>;
    editableColumns?: number[];
    protect?: boolean;
    freezeRows?: number;
}

export interface Sheet {
    name: string;
    rows: Rows;
    layout?: SheetLayout;
}

export function sanitizeSheetName(name: string, taken: Set<string> = new Set()): string {
    let clean = (name || 'Sheet').replace(/[\\/*?:[\]]/g, ' ').trim().slice(0, 31) || 'Sheet';
    if (!taken.has(clean)) { taken.add(clean); return clean; }
    for (let n = 2; ; n++) {
        const suffix = ` (${n})`;
        const candidate = clean.slice(0, 31 - suffix.length) + suffix;
        if (!taken.has(candidate)) { taken.add(candidate); return candidate; }
    }
}

const xmlEscape = (s: string): string => s
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');

export function columnName(index: number): string {
    let n = index, out = '';
    do { out = String.fromCharCode(65 + (n % 26)) + out; n = Math.floor(n / 26) - 1; } while (n >= 0);
    return out;
}

export async function writeXlsx(sheets: Sheet[], JSZipCtor: any): Promise<Uint8Array> {
    const zip = new JSZipCtor();
    const taken = new Set<string>();
    const named = sheets.map(s => ({ ...s, name: sanitizeSheetName(s.name, taken) }));

    zip.file('[Content_Types].xml',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
        `<Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
        `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
        named.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') +
        `</Types>`);

    zip.file('_rels/.rels',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
        `</Relationships>`);

    zip.file('xl/workbook.xml',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
        `<sheets>` +
        named.map((s, i) => `<sheet name="${xmlEscape(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') +
        `</sheets></workbook>`);

    zip.file('xl/_rels/workbook.xml.rels',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        named.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
        `<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
        `</Relationships>`);

    zip.file('xl/styles.xml',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
        `<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>` +
        `<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>` +
        `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
        `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
        `<cellXfs count="4">` +
        `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
        `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyProtection="1"><protection locked="0"/></xf>` +
        `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>` +
        `<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>` +
        `</cellXfs>` +
        `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
        `</styleSheet>`);

    named.forEach((sheet, si) => {
        const layout = sheet.layout || {};
        const editable = new Set(layout.editableColumns || []);
        const hidden = new Set(layout.hiddenColumns || []);
        const widths = layout.columnWidths || {};

        const rowsXml = sheet.rows.map((row, ri) => {
            const cells = row.map((cell, ci) => {
                const value = cell ?? '';
                const style = ri === 0 ? 3 : editable.has(ci) ? 1 : 2;
                if (value === '') return editable.has(ci) ? `<c r="${columnName(ci)}${ri + 1}" s="${style}"/>` : '';
                return `<c r="${columnName(ci)}${ri + 1}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`;
            }).join('');
            return `<row r="${ri + 1}">${cells}</row>`;
        }).join('');

        const freeze = layout.freezeRows
            ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${layout.freezeRows}" topLeftCell="A${layout.freezeRows + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
            : '';

        const colIndexes = new Set<number>([...hidden, ...editable, ...Object.keys(widths).map(Number)]);
        const cols = colIndexes.size
            ? `<cols>${[...colIndexes].sort((a, b) => a - b).map(ci =>
                `<col min="${ci + 1}" max="${ci + 1}"${hidden.has(ci) ? ' hidden="1"' : ''}` +
                `${widths[ci] ? ` width="${widths[ci]}" customWidth="1"` : ''}` +
                `${editable.has(ci) ? ' style="1"' : ''}/>`).join('')}</cols>`
            : '';

        const protection = layout.protect
            ? `<sheetProtection sheet="1" objects="1" scenarios="1" formatColumns="0" formatRows="0" sort="0" autoFilter="0"/>`
            : '';

        zip.file(`xl/worksheets/sheet${si + 1}.xml`,
            `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
            `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
            `${freeze}${cols}<sheetData>${rowsXml}</sheetData>${protection}</worksheet>`);
    });

    return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

function parseCellRef(ref: string): { col: number; row: number } | null {
    const m = /^([A-Z]+)(\d+)$/.exec(ref || '');
    if (!m) return null;
    let col = 0;
    for (const ch of m[1]) col = col * 26 + (ch.charCodeAt(0) - 64);
    return { col: col - 1, row: parseInt(m[2], 10) - 1 };
}

const xmlUnescape = (s: string): string => s
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(parseInt(d, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&amp;/g, '&');

function textRuns(source: string): string {
    const xml = source.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '');
    let out = '';
    const re = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t(?:\s[^>]*)?\/>/g;
    for (let m = re.exec(xml); m; m = re.exec(xml)) out += xmlUnescape(m[1] ?? '');
    return normalizeCellText(out);
}

export async function parseXlsx(bytes: Uint8Array, JSZipCtor: any): Promise<Sheet[]> {
    const zip = await JSZipCtor.loadAsync(bytes);

    const sharedFile = zip.file('xl/sharedStrings.xml');
    const shared: string[] = [];
    if (sharedFile) {
        const xml = await sharedFile.async('string');
        const re = /<si\b[\s\S]*?<\/si>|<si\b[^>]*\/>/g;
        for (let m = re.exec(xml); m; m = re.exec(xml)) shared.push(textRuns(m[0]));
    }

    const workbookFile = zip.file('xl/workbook.xml');
    if (!workbookFile) throw new Error('Not a spreadsheet: xl/workbook.xml is missing.');
    const workbookXml = await workbookFile.async('string');
    const relsFile = zip.file('xl/_rels/workbook.xml.rels');
    const relsXml = relsFile ? await relsFile.async('string') : '';
    const relTarget = new Map<string, string>();
    for (const m of relsXml.matchAll(/<Relationship\b[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"/g)) {
        relTarget.set(m[1], m[2].replace(/^\/?xl\//, '').replace(/^\//, ''));
    }

    const sheets: Sheet[] = [];
    const sheetTags = [...workbookXml.matchAll(/<sheet\b[^>]*\/>|<sheet\b[^>]*>/g)].map(m => m[0]);
    let fallbackIndex = 0;
    for (const tag of sheetTags) {
        const name = xmlUnescape(/name="([^"]*)"/.exec(tag)?.[1] ?? `Sheet${fallbackIndex + 1}`);
        const rid = /r:id="([^"]+)"/.exec(tag)?.[1];
        fallbackIndex++;
        const path = (rid && relTarget.get(rid)) || `worksheets/sheet${fallbackIndex}.xml`;
        const file = zip.file(`xl/${path}`) || zip.file(path);
        if (!file) continue;

        const xml = await file.async('string');
        const rows: Rows = [];
        for (const rowMatch of xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
            const declared = /r="(\d+)"/.exec(rowMatch[1])?.[1];
            const rowIndex = declared ? parseInt(declared, 10) - 1 : rows.length;
            const cells: string[] = [];
            for (const cellMatch of rowMatch[2].matchAll(/<c\b([^>]*)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
                const attrs = cellMatch[1];
                const inner = cellMatch[2] ?? '';
                const type = /t="([^"]+)"/.exec(attrs)?.[1] ?? 'n';
                let value: string;
                if (type === 's') {
                    const idx = parseInt(textRuns(inner) || /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1] || '', 10);
                    value = Number.isFinite(idx) ? (shared[idx] ?? '') : '';
                } else if (type === 'inlineStr') {
                    value = textRuns(inner);
                } else {
                    value = xmlUnescape(/<v>([\s\S]*?)<\/v>/.exec(inner)?.[1] ?? '');
                }
                const ref = parseCellRef(/r="([A-Z]+\d+)"/.exec(attrs)?.[1] ?? '');
                const col = ref ? ref.col : cells.length;
                while (cells.length < col) cells.push('');
                cells[col] = value;
            }
            while (rows.length < rowIndex) rows.push([]);
            rows[rowIndex] = cells;
        }
        sheets.push({ name, rows });
    }

    if (sheets.length === 0) throw new Error('That spreadsheet has no readable sheets.');
    return sheets;
}
