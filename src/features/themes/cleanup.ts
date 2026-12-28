import type { VNProject } from '../../types/project';

const THEME_FONT_FILES: Record<string, string> = {
    'Cairopixel.ttf': 'Cairopixel',
    'OldNewspaperTypes-Regular.ttf': 'OldNewspaper Types',
    'MomoSignature-Regular.woff2': 'Momo Signature',
    'Quicksand-Bold.ttf': 'Quicksand',
    'Capo_Sfogliato.woff2': 'Capo Sfogliato',
};

export interface UnusedThemeFiles {
    pictures: { collection: 'images' | 'backgrounds'; id: string; name: string }[];
    fonts: { id: string; family: string }[];
}

export function unusedThemeFiles(project: VNProject): UnusedThemeFiles {
    const p = project as any;
    const elsewhere = JSON.stringify({ ...p, images: undefined, backgrounds: undefined, fonts: undefined });
    const ownAssets = JSON.stringify(['images', 'backgrounds'].flatMap(c => Object.values(p[c] || {}).filter((a: any) => !a?.themeAsset)));
    const pictures: UnusedThemeFiles['pictures'] = [];
    for (const collection of ['images', 'backgrounds'] as const) {
        for (const asset of Object.values(p[collection] || {}) as any[]) {
            if (!asset?.themeAsset || !asset.id) continue;
            const ref = `"${asset.id}"`;
            if (elsewhere.includes(ref) || ownAssets.includes(ref)) continue;
            pictures.push({ collection, id: asset.id, name: asset.name || asset.id });
        }
    }
    const fonts: UnusedThemeFiles['fonts'] = [];
    for (const font of Object.values(p.fonts || {}) as any[]) {
        const family = THEME_FONT_FILES[font?.fileName];
        if (!family || font.fontFamily !== family) continue;
        if (elsewhere.includes(family)) continue;
        fonts.push({ id: font.id, family });
    }
    return { pictures, fonts };
}

export function removeUnusedThemeFilesActions(project: VNProject, unused: UnusedThemeFiles): any[] {
    const actions: any[] = unused.pictures.map(pic => ({ type: 'DELETE_ASSET', payload: { assetType: pic.collection, assetId: pic.id } }));
    if (unused.fonts.length) {
        const fonts = { ...((project as any).fonts || {}) };
        for (const f of unused.fonts) delete fonts[f.id];
        actions.push({ type: 'UPDATE_PROJECT', payload: { fonts } });
    }
    return actions;
}
