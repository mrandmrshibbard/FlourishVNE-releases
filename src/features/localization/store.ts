import { VNProject, VNLocalization, VNTranslatedString } from '../../types/project';
import { collectTranslatableText } from './walkTranslatable';
import { ImportChange, ImportResult } from './translationSheet';

export function hashSource(text: string): string {
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash.toString(36);
}

export const emptyLocalization = (sourceLanguage = 'en'): VNLocalization =>
    ({ sourceLanguage, languages: [], strings: {} });

export function upsertTranslation(
    localization: VNLocalization | undefined,
    key: string,
    language: string,
    entry: VNTranslatedString,
): VNLocalization {
    const base = localization || emptyLocalization();
    return {
        ...base,
        strings: {
            ...base.strings,
            [key]: { ...(base.strings?.[key] || {}), [language]: entry },
        },
    };
}

export interface ApplyOptions {
    language: string;
    origin?: 'human' | 'machine';
}

export function applyTranslations(project: VNProject, changes: ImportChange[], options: ApplyOptions): VNProject {
    if (!changes.length) return project;
    let localization = project.localization || emptyLocalization();

    for (const change of changes) {
        localization = upsertTranslation(localization, change.key, options.language, {
            text: change.after,
            origin: options.origin || 'human',
            needsReview: options.origin === 'machine' || change.stale,
            sourceHash: hashSource(change.translatedFrom ?? change.source),
        });
    }
    return { ...project, localization };
}

export function applyImportResult(project: VNProject, result: ImportResult): VNProject {
    return applyTranslations(project, result.changes, { language: result.language });
}

export interface LanguageProgress {
    language: string;
    total: number;
    translated: number;
    needsReview: number;
    stale: number;
    percent: number;
}

export function languageProgress(project: VNProject, language: string): LanguageProgress {
    const sites = collectTranslatableText(project);
    const strings = project.localization?.strings || {};
    let translated = 0, needsReview = 0, stale = 0;

    for (const site of sites) {
        const entry = strings[site.key]?.[language];
        if (!entry?.text) continue;
        translated++;
        if (entry.needsReview) needsReview++;
        if (entry.sourceHash && entry.sourceHash !== hashSource(site.value)) stale++;
    }

    return {
        language,
        total: sites.length,
        translated,
        needsReview,
        stale,
        percent: sites.length ? Math.round((translated / sites.length) * 100) : 0,
    };
}

export function orphanedKeys(project: VNProject): string[] {
    const live = new Set(collectTranslatableText(project).map(s => s.key));
    return Object.keys(project.localization?.strings || {}).filter(key => !live.has(key));
}
