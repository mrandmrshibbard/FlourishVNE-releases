import { VNProject } from '../../types/project';
import { collectTranslatableText, TextSite } from './walkTranslatable';
import { TranslationGroup } from './translationKeys';
import { compareTokens, describeTokens, explainMismatch } from './tokenGuard';
import { LANGUAGE_NAMES } from './languageScreen';
import { Rows, Sheet, sanitizeSheetName, writeCsv, parseCsv } from './tabular';

export const KEY_HEADER = 'Key';
export const WHERE_HEADER = 'Where it appears';
export const SOURCE_HEADER = 'Original';
export const NOTES_HEADER = 'Notes';
export const GROUP_HEADER = 'Part of the game';

const COLUMN_WIDTHS = { 1: 30, 2: 60, 3: 60, 4: 34 };

export interface BuildSheetOptions {
    languageCode: string;
    languageName?: string;
    existing?: Record<string, Record<string, { text: string }>>;
    onlyUntranslated?: boolean;
}

const targetHeader = (o: BuildSheetOptions) => o.languageName ? `${o.languageName} (${o.languageCode})` : o.languageCode;

const rowFor = (site: TextSite, o: BuildSheetOptions): string[] => [
    site.key,
    site.where,
    site.value,
    o.existing?.[site.key]?.[o.languageCode]?.text || '',
    describeTokens(site.value, site.textEffectGroups),
];

const wanted = (site: TextSite, o: BuildSheetOptions): boolean =>
    !o.onlyUntranslated || !o.existing?.[site.key]?.[o.languageCode]?.text;

export function buildTranslationSheets(project: VNProject, options: BuildSheetOptions): Sheet[] {
    const grouped = new Map<TranslationGroup, Rows>();
    for (const site of collectTranslatableText(project)) {
        if (!wanted(site, options)) continue;
        if (!grouped.has(site.group)) grouped.set(site.group, []);
        grouped.get(site.group)!.push(rowFor(site, options));
    }

    const header = [KEY_HEADER, WHERE_HEADER, SOURCE_HEADER, targetHeader(options), NOTES_HEADER];
    const taken = new Set<string>();
    return [...grouped.entries()].map(([group, rows]) => ({
        name: sanitizeSheetName(group, taken),
        rows: [header, ...rows],
        layout: {
            hiddenColumns: [0],
            columnWidths: COLUMN_WIDTHS,
            editableColumns: [3],
            protect: true,
            freezeRows: 1,
        },
    }));
}

export function buildTranslationCsv(project: VNProject, options: BuildSheetOptions): string {
    const header = [KEY_HEADER, GROUP_HEADER, WHERE_HEADER, SOURCE_HEADER, targetHeader(options), NOTES_HEADER];
    const rows: Rows = [header];
    for (const site of collectTranslatableText(project)) {
        if (!wanted(site, options)) continue;
        const [key, where, source, existing, notes] = rowFor(site, options);
        rows.push([key, site.group, where, source, existing, notes]);
    }
    return writeCsv(rows);
}


export type IssueKind =
    | 'unknown-key'
    | 'token-mismatch'
    | 'stale-source'
    | 'no-key-column'
    | 'no-target-column'
    | 'other-language';

export interface ImportIssue {
    kind: IssueKind;
    blocking: boolean;
    sheet: string;
    row: number;
    key?: string;
    message: string;
}

export interface ImportChange {
    key: string;
    where: string;
    source: string;
    before: string;
    after: string;
    stale: boolean;
    translatedFrom: string;
}

export interface ImportResult {
    language: string;
    changes: ImportChange[];
    issues: ImportIssue[];
    counts: {
        rowsRead: number;
        changed: number;
        unchanged: number;
        blank: number;
        refused: number;
    };
}

const headerIndex = (header: string[], name: string): number =>
    header.findIndex(h => (h || '').trim().toLowerCase() === name.toLowerCase());

const OUR_HEADERS = [KEY_HEADER, GROUP_HEADER, WHERE_HEADER, SOURCE_HEADER, NOTES_HEADER].map(h => h.toLowerCase());

function findTargetColumn(header: string[], code: string, sourceAt: number): number {
    const heads = header.map(h => (h || '').trim().toLowerCase());
    const own = code.trim().toLowerCase();
    const find = (fits: (h: string) => boolean) => heads.findIndex(h => !!h && !OUR_HEADERS.includes(h) && fits(h));
    const word = new RegExp(`(^|[^\\p{L}\\p{N}-])${own.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}-])`, 'u');
    for (const fits of [(h: string) => h.endsWith(`(${own})`), (h: string) => h === own, (h: string) => h.includes(`(${own})`), (h: string) => word.test(h)]) {
        const at = find(fits);
        if (at >= 0) return at;
    }
    const next = heads[sourceAt + 1];
    if (sourceAt < 0 || next === undefined || OUR_HEADERS.includes(next)) return -1;
    return languageOf(next) ? -1 : sourceAt + 1;
}
const languageOf = (heading: string | undefined): string | undefined => {
    const said = (heading || '').trim().toLowerCase(), code = /\(([a-z]{2,3}(?:-[a-z0-9]+)*)\)$/.exec(said)?.[1] ?? said;
    return Object.keys(LANGUAGE_NAMES).find(c => c.toLowerCase() === code);
};

const unsmarten = (text: string, source: string): string => {
    if (/[“”‘’]/.test(source)) return text;
    let out = text;
    if (source.includes('"')) out = out.replace(/[“”]/g, '"');
    if (source.includes("'")) out = out.replace(/[‘’]/g, "'");
    return out;
};

export interface ReadOptions {
    languageCode: string;
    existing?: Record<string, Record<string, { text: string }>>;
}

export function readTranslationSheets(project: VNProject, sheets: Sheet[], options: ReadOptions): ImportResult {
    const sites = new Map<string, TextSite>();
    for (const site of collectTranslatableText(project)) sites.set(site.key, site);

    const changes: ImportChange[] = [];
    const issues: ImportIssue[] = [];
    const counts = { rowsRead: 0, changed: 0, unchanged: 0, blank: 0, refused: 0 };

    for (const sheet of sheets) {
        const [header, ...body] = sheet.rows || [];
        if (!header) continue;

        const keyAt = headerIndex(header, KEY_HEADER);
        if (keyAt < 0) {
            issues.push({
                kind: 'no-key-column', blocking: true, sheet: sheet.name, row: 1,
                message: `The "${sheet.name}" tab has no ${KEY_HEADER} column, so there's no way to tell which lines it belongs to. It was skipped — re-export and translate the new file.`,
            });
            continue;
        }

        const sourceAt = headerIndex(header, SOURCE_HEADER);
        let targetAt = findTargetColumn(header, options.languageCode, sourceAt);
        const named = (code: string) => LANGUAGE_NAMES[code] ? `${LANGUAGE_NAMES[code]} (${code})` : code;
        const other = targetAt < 0 && sourceAt >= 0 ? languageOf(header[sourceAt + 1]) : undefined;
        if (other) {
            targetAt = sourceAt + 1;
            if (!issues.some(i => i.kind === 'other-language')) issues.push({
                kind: 'other-language', blocking: false, sheet: sheet.name, row: 0,
                message: `This file is for ${named(other)}, but ${named(options.languageCode)} is open. Its texts went into ${named(options.languageCode)}. Undo takes them back.`,
            });
        }
        if (targetAt < 0) {
            issues.push({
                kind: 'no-target-column', blocking: true, sheet: sheet.name, row: 1,
                message: `Couldn't find the ${options.languageCode} column on the "${sheet.name}" tab. Its heading needs to contain "${options.languageCode}".`,
            });
            continue;
        }

        body.forEach((row, i) => {
            const rowNumber = i + 2;
            const key = (row[keyAt] || '').trim();
            if (!key) return;
            counts.rowsRead++;

            const site = sites.get(key);
            if (!site) {
                counts.refused++;
                issues.push({
                    kind: 'unknown-key', blocking: true, sheet: sheet.name, row: rowNumber, key,
                    message: `This line no longer exists in the story, so its translation has nowhere to go. It was probably deleted after the file was sent out.`,
                });
                return;
            }

            const translation = unsmarten((row[targetAt] ?? '').trim(), site.value);
            if (!translation) { counts.blank++; return; }

            const tokens = compareTokens(site.value, translation, site.textEffectGroups);
            if (!tokens.ok) {
                counts.refused++;
                issues.push({
                    kind: 'token-mismatch', blocking: true, sheet: sheet.name, row: rowNumber, key,
                    message: explainMismatch(tokens),
                });
                return;
            }

            const sheetSource = sourceAt >= 0 ? (row[sourceAt] ?? '') : site.value;
            const stale = sourceAt >= 0 && sheetSource.trim() !== '' && sheetSource !== site.value;
            if (stale) {
                issues.push({
                    kind: 'stale-source', blocking: false, sheet: sheet.name, row: rowNumber, key,
                    message: `The original line changed after this file was sent out, so this translation is of the older wording. It was brought in and marked "needs review".`,
                });
            }

            const before = options.existing?.[key]?.[options.languageCode]?.text || '';
            if (before === translation) { counts.unchanged++; return; }

            counts.changed++;
            changes.push({
                key, where: site.where, source: site.value, before, after: translation, stale,
                translatedFrom: stale ? sheetSource : site.value,
            });
        });
    }

    return { language: options.languageCode, changes, issues, counts };
}

export function readTranslationCsv(project: VNProject, csv: string, options: ReadOptions): ImportResult {
    return readTranslationSheets(project, [{ name: 'Translations', rows: parseCsv(csv) }], options);
}

export function summarizeImport(result: ImportResult): string {
    const { changed, blank, refused, unchanged } = result.counts;
    const parts = [`${changed} ${changed === 1 ? 'line' : 'lines'} updated`];
    if (unchanged) parts.push(`${unchanged} already up to date`);
    if (blank) parts.push(`${blank} not translated yet`);
    if (refused) parts.push(`${refused} needing attention`);
    return parts.join(' · ');
}
