import { compareTokens } from './tokenGuard';
import { VNProject } from '../../types/project';
import { visitTranslatableText, setIn, type TextSite } from './walkTranslatable';

const ASSET_URL_FIELDS = ['imageUrl', 'audioUrl', 'videoUrl'];
const ASSET_COLLECTIONS = ['images', 'backgrounds', 'audio', 'videos'] as const;

const repointAssets = (project: any, overrides: Record<string, string>): any => {
    let next = project;
    for (const [originalId, replacementId] of Object.entries(overrides || {})) {
        if (!originalId || !replacementId || originalId === replacementId) continue;
        for (const collection of ASSET_COLLECTIONS) {
            const original = next[collection]?.[originalId];
            const replacement = next[collection]?.[replacementId];
            if (!original || !replacement) continue;
            for (const field of ASSET_URL_FIELDS) {
                if (replacement[field] !== undefined && replacement[field] !== original[field]) {
                    next = setIn(next, [collection, originalId, field], replacement[field]);
                }
            }
        }
    }
    return next;
};

export function translationsOf(project: VNProject, site: TextSite): Record<string, string> {
    if (site.group === 'Characters' && site.value === 'Narrator') return {};
    const texts: Record<string, string> = {};
    for (const [language, entry] of Object.entries<any>((project as any).localization?.strings?.[site.key] ?? {})) {
        const text = entry?.text;
        if (typeof text === 'string' && text !== '' && text !== site.value && (site.textEffectGroups === undefined || compareTokens(site.value, text, site.textEffectGroups).ok)) texts[language] = text;
    }
    return texts;
}

const played = new WeakMap<object, Map<string, VNProject>>();
export function gameIn(project: VNProject | null | undefined, language: string): VNProject | null | undefined {
    if (!project) return project;
    const made = played.get(project) ?? new Map<string, VNProject>();
    played.set(project, made);
    if (!made.has(language)) made.set(language, applyGameLanguage(project, language)!);
    return made.get(language);
}

export function applyGameLanguage(project: VNProject | null | undefined, language: string): VNProject | null | undefined {
    if (!project) return project;
    const localization: any = (project as any).localization;
    if (!localization || !language) return project;
    if (language === localization.sourceLanguage) return project;

    let next: any = project;

    visitTranslatableText(project, site => {
        const text = translationsOf(project, site)[language];
        if (text !== undefined) next = setIn(next, site.path, text);
    });

    const overrides = localization.assetOverrides?.[language];
    if (overrides) next = repointAssets(next, overrides);

    return next;
}

export function playableLanguages(project: VNProject | null | undefined): { code: string; name: string }[] {
    const localization: any = (project as any)?.localization;
    if (!localization?.languages?.length) return [];
    return localization.languages
        .filter((l: any) => l?.enabled && l.code)
        .map((l: any) => ({ code: l.code, name: l.name || l.code }));
}

export function languageChoiceAvailable(project: VNProject | null | undefined): boolean {
    const localization: any = (project as any)?.localization;
    const screenId = (project as any)?.ui?.languageScreenId;
    if (!localization || !screenId || !(project as any)?.uiScreens?.[screenId]) return false;
    return playableLanguages(project).some(l => l.code !== (localization.sourceLanguage || 'en'));
}

export function shouldShowLanguageScreen(
    project: VNProject | null | undefined,
    options: { saved?: string | null; deviceLanguages?: string[] } = {},
): boolean {
    const localization: any = (project as any)?.localization;
    if (!localization) return false;
    if (!(project as any)?.ui?.languageScreenId) return false;
    if (!playableLanguages(project).length) return false;
    if(!playableLanguages(project).some(l=>l.code!==localization.sourceLanguage))return false;

    const mode = localization.showLanguageScreen ?? 'firstRun';
    if (mode === 'never') return false;
    if (mode === 'everyBoot') return true;

    {
        const source=localization.sourceLanguage||'en',available=[source,...playableLanguages(project).map(l=>l.code)];
        if(options.saved&&available.includes(options.saved))return false;
        if(localization.autoDetectLanguage===false)return true;
        const devices=options.deviceLanguages??(typeof navigator!=='undefined'?navigator.languages??[navigator.language]:[]);
        return !devices.some(wanted=>available.some(code=>code.toLowerCase()===String(wanted).toLowerCase()||code.split('-')[0].toLowerCase()===String(wanted).split('-')[0].toLowerCase()));
    }
    if (options.saved) return false;
    const detected = detectStartLanguage(project, options);
    return detected === (localization.sourceLanguage || 'en');
}

export function detectStartLanguage(
    project: VNProject | null | undefined,
    options: { saved?: string | null; deviceLanguages?: string[] } = {},
): string {
    const localization: any = (project as any)?.localization;
    const source = localization?.sourceLanguage || 'en';
    const available = playableLanguages(project).map(l => l.code);
    if (!available.length) return source;

    if (options.saved && (available.includes(options.saved) || options.saved === source)) return options.saved;
    if (localization?.autoDetectLanguage === false) return source;

    const candidates = options.deviceLanguages
        || (typeof navigator !== 'undefined' ? (navigator.languages || [navigator.language]) : [])
        || [];

    for (const raw of candidates) {
        if (!raw) continue;
        const wanted = String(raw);
        const exact = available.find(code => code.toLowerCase() === wanted.toLowerCase());
        if (exact) return exact;
        if (wanted.toLowerCase() === source.toLowerCase()) return source;
        const base = wanted.split('-')[0].toLowerCase();
        const loose = available.find(code => code.split('-')[0].toLowerCase() === base);
        if (loose) return loose;
        if (source.split('-')[0].toLowerCase() === base) return source;
    }
    return source;
}
