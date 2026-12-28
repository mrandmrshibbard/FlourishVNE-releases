import { characterEffectLabel } from '../../dialogue-effects/groups';
import JSZip from 'jszip';
import { VNID } from '../../../types';
import { VNProject } from '../../../types/project';
import { VNCharacter, VNCharacterLayer, VNTextboxTheme } from '../types';
import { UIAsset } from '../../ui/types';
import { forEachCharacterArtField } from './characterArtWalk';
import { dataUrlToBlob, fetchUrlToBlob, mimeToExtension, extensionToMime, sanitizeFilename } from '../../../utils/packageHelpers';
import { makeHydrator } from '../../../utils/assetHydrate';
import { refToRelPath, readAssetBytes, deleteAsset, assetStoreOf } from '../../../utils/assetStore';
import { buildIdIndex } from '../../../utils/projectMerge';
import { remapCharacterIds, uniqueCharacterName } from '../copyCharacter';

export { remapCharacterIds, uniqueCharacterName };

export const CHAR_PACKAGE_VERSION = 1;

const gid = () => Math.random().toString(36).substring(2, 9);

export interface CharacterExportIncludes {
    voice?: boolean;
    blip?: boolean;
    ringtone?: boolean;
    font?: boolean;
    textboxTheme?: boolean;
}

interface CharPackageExtras {
    audio?: Record<VNID, any>;
    fonts?: Record<VNID, any>;
    textboxTheme?: VNTextboxTheme;
    backgrounds?: Record<VNID, any>;
    videos?: Record<VNID, any>;
}

export interface CharPackageManifest {
    format: 'flourishchar';
    version: number;
    exportedAt: string;
    characterId: VNID;
    characterName: string;
    counts: { layers: number; assets: number; expressions: number; poses: number; animations: number };
    bundled: {
        audio: Array<{ id: VNID; name: string }>;
        fonts: Array<{ id: VNID; name: string }>;
        textboxTheme?: { id: VNID; name: string };
        backgrounds: Array<{ id: VNID; name: string }>;
        videos: Array<{ id: VNID; name: string }>;
    };
    failures: string[];
}


async function urlToBlob(projectId: VNID, url: string): Promise<{ blob: Blob; mimeType: string } | null> {
    if (url.startsWith('data:')) return dataUrlToBlob(url);
    const rel = refToRelPath(url);
    if (rel) {
        const bytes = await readAssetBytes(assetStoreOf(url, projectId), rel);
        if (bytes) {
            const ext = rel.split('.').pop() || 'bin';
            return { blob: new Blob([bytes as any]), mimeType: extensionToMime(ext) };
        }
        return null;
    }
    return fetchUrlToBlob(url);
}

export async function exportCharacterPackage(
    project: VNProject,
    characterId: VNID,
    include: CharacterExportIncludes = {},
): Promise<{ bytes: Uint8Array; filename: string; missing: string[] }> {
    const source = project.characters[characterId];
    if (!source) throw new Error('That character no longer exists.');
    const character = structuredClone(source) as any;
    const zip = new JSZip();
    const missing: string[] = [];

    zip.file('character.json', '{}');
    zip.file('manifest.json', '{}');

    const pack = async (
        url: string | null | undefined,
        relFolder: string, filenameBase: string,
        assign: (rel: string) => void, failureLabel: string,
    ) => {
        if (!url) return;
        const fetched = await urlToBlob(project.id, url);
        if (!fetched) { missing.push(failureLabel); return; }
        const filename = `${filenameBase}.${mimeToExtension(fetched.mimeType)}`;
        zip.file(`${relFolder}/${filename}`, fetched.blob);
        assign(`${relFolder}/${filename}`);
    };

    const artJobs: Array<Promise<void>> = [];
    forEachCharacterArtField(character, characterId, f => {
        artJobs.push(pack(f.get(), f.relFolder, f.filenameBase, v => f.set(v), `${f.label}: ${f.filenameBase}`));
    });
    await Promise.all(artJobs);

    const extras: CharPackageExtras = {};
    const bundled: CharPackageManifest['bundled'] = { audio: [], fonts: [], backgrounds: [], videos: [] };

    const addAudio = async (audioId: VNID | null | undefined) => {
        if (!audioId) return;
        const a = (project.audio as any)?.[audioId];
        if (!a || extras.audio?.[audioId]) return;
        const clone = structuredClone(a);
        await pack(clone.audioUrl, 'assets/audio', `${audioId}_${sanitizeFilename(clone.name, 'audio')}`,
            v => { clone.audioUrl = v; }, `audio: ${clone.name || audioId}`);
        (extras.audio ??= {})[audioId] = clone;
        bundled.audio.push({ id: audioId, name: clone.name || audioId });
    };
    if (include.voice) await addAudio(character.defaultVoiceId);
    if (include.blip) await addAudio(character.typingBlip?.audioId);
    if (include.ringtone) await addAudio(character.phoneRingtoneAudioId);

    if (include.font && character.fontFamily) {
        const font = (Object.values(project.fonts || {}) as any[])
            .find(f => (f.name || '').trim().toLowerCase() === String(character.fontFamily).trim().toLowerCase());
        if (font) {
            const clone = structuredClone(font);
            await pack(clone.fontUrl, 'assets/fonts', `${font.id}_${sanitizeFilename(clone.name, 'font')}`,
                v => { clone.fontUrl = v; }, `font: ${clone.name || font.id}`);
            (extras.fonts ??= {})[font.id] = clone;
            bundled.fonts.push({ id: font.id, name: clone.name || font.id });
        }
    }

    const addUiAsset = async (ref: UIAsset | null | undefined) => {
        if (!ref?.id) return;
        if (ref.type === 'video') {
            const v = (project.videos as any)?.[ref.id];
            if (!v || extras.videos?.[ref.id]) return;
            const clone = structuredClone(v);
            await pack(clone.videoUrl, 'assets/videos', `${ref.id}_${sanitizeFilename(clone.name, 'video')}`,
                u => { clone.videoUrl = u; }, `video: ${clone.name || ref.id}`);
            (extras.videos ??= {})[ref.id] = clone;
            bundled.videos.push({ id: ref.id, name: clone.name || ref.id });
        } else {
            const b = (project.backgrounds as any)?.[ref.id];
            if (!b || extras.backgrounds?.[ref.id]) return;
            const clone = structuredClone(b);
            await pack(clone.imageUrl, 'assets/backgrounds', `${ref.id}_${sanitizeFilename(clone.name, 'image')}`,
                u => { clone.imageUrl = u; }, `image: ${clone.name || ref.id}`);
            (extras.backgrounds ??= {})[ref.id] = clone;
            bundled.backgrounds.push({ id: ref.id, name: clone.name || ref.id });
        }
    };
    for (const key of ['dialogueBoxImage', 'dialogueBoxBorderImage', 'nameboxImage'] as const) {
        await addUiAsset(character.textbox?.[key]);
    }
    if (include.textboxTheme && character.textboxThemeId) {
        const theme = (project as any).textboxThemes?.[character.textboxThemeId];
        if (theme) {
            const clone = structuredClone(theme) as VNTextboxTheme;
            for (const key of ['dialogueBoxImage', 'dialogueBoxBorderImage', 'nameboxImage'] as const) {
                await addUiAsset((clone as any)[key]);
            }
            extras.textboxTheme = clone;
            bundled.textboxTheme = { id: theme.id, name: theme.name || theme.id };
        }
    }

    const manifest: CharPackageManifest = {
        format: 'flourishchar',
        version: CHAR_PACKAGE_VERSION,
        exportedAt: new Date().toISOString(),
        characterId,
        characterName: characterEffectLabel(character) || 'Character',
        counts: {
            layers: Object.keys(character.layers ?? {}).length,
            assets: (Object.values(character.layers ?? {}) as VNCharacterLayer[])
                .reduce((n, l) => n + Object.keys(l.assets ?? {}).length, 0),
            expressions: Object.keys(character.expressions ?? {}).length,
            poses: Object.keys(character.poses ?? {}).length,
            animations: Object.keys(character.animations ?? {}).length,
        },
        bundled,
        failures: missing,
    };

    if (Object.keys(extras).length) zip.file('extras.json', JSON.stringify(extras));
    zip.file('manifest.json', JSON.stringify(manifest, null, 2));
    zip.file('character.json', JSON.stringify(character));

    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
    return {
        bytes,
        filename: `${sanitizeFilename(characterEffectLabel(character), 'character')}.flourishchar`,
        missing,
    };
}


export function validateCharManifest(m: unknown): asserts m is CharPackageManifest {
    const obj = m as any;
    if (!obj || obj.format !== 'flourishchar') {
        throw new Error("That file isn't a Flourish character file.");
    }
    if (typeof obj.version !== 'number' || obj.version > CHAR_PACKAGE_VERSION) {
        throw new Error('This character file was made with a newer version of Flourish — update the app to open it.');
    }
}

export interface CharacterImportResult {
    project: VNProject;
    characterId: VNID;
    characterName: string;
    counts: CharPackageManifest['counts'];
    added: { audio: string[]; fonts: string[]; textboxTheme?: string; images: string[]; videos: string[] };
    reused: { audio: string[]; fonts: string[]; textboxTheme?: string; images: string[]; videos: string[] };
}

export async function importCharacterPackage(
    project: VNProject,
    data: File | Blob | ArrayBuffer | Uint8Array,
): Promise<CharacterImportResult> {
    let zip: JSZip;
    try {
        zip = await new JSZip().loadAsync(data as any);
    } catch {
        throw new Error("That file isn't a Flourish character file.");
    }
    const manifestFile = zip.file('manifest.json');
    const charFile = zip.file('character.json');
    if (!manifestFile || !charFile) throw new Error("That file isn't a Flourish character file.");
    const manifest = JSON.parse(await manifestFile.async('string'));
    validateCharManifest(manifest);

    const rawCharacter = JSON.parse(await charFile.async('string')) as VNCharacter;
    const extras: CharPackageExtras = zip.file('extras.json')
        ? JSON.parse(await zip.file('extras.json')!.async('string'))
        : {};

    const existingIds = new Set<string>(buildIdIndex(project).keys());
    const { character } = remapCharacterIds(rawCharacter, existingIds);
    (character as any).name = uniqueCharacterName(
        (character as any).name || manifest.characterName,
        (Object.values(project.characters) as VNCharacter[]).map(ch => ch.name || ''),
    );

    const merged = structuredClone(project);
    const hydrate = makeHydrator(zip, project.id);
    const written: string[] = [];
    const hydrateField = async (v: string | null | undefined): Promise<string> => {
        const out = await hydrate(v);
        const rel = out && out.startsWith('flourish-asset://') ? refToRelPath(out) : null;
        if (rel) written.push(rel);
        return out;
    };

    const added: CharacterImportResult['added'] = { audio: [], fonts: [], images: [], videos: [] };
    const reused: CharacterImportResult['reused'] = { audio: [], fonts: [], images: [], videos: [] };

    try {
        const byName = (coll: Record<string, any> | undefined, name: string) =>
            (Object.values(coll || {}) as any[])
                .find(e => (e.name || '').trim().toLowerCase() === (name || '').trim().toLowerCase());

        const extraIdMap = new Map<string, string>();

        const landExtra = async (
            oldId: string, entry: any, coll: 'audio' | 'fonts' | 'backgrounds' | 'videos',
            urlKey: 'audioUrl' | 'fontUrl' | 'imageUrl' | 'videoUrl',
            addedList: string[], reusedList: string[], idPrefix: string,
        ) => {
            const hit = byName((merged as any)[coll], entry.name);
            if (hit) {
                extraIdMap.set(oldId, hit.id);
                reusedList.push(entry.name || oldId);
                return;
            }
            const clone = structuredClone(entry);
            let nid: string;
            do { nid = `${idPrefix}-${gid()}`; } while (existingIds.has(nid));
            existingIds.add(nid);
            clone.id = nid;
            if (typeof clone[urlKey] === 'string' && clone[urlKey]) {
                clone[urlKey] = await hydrateField(clone[urlKey]);
            }
            ((merged as any)[coll] ??= {})[nid] = clone;
            extraIdMap.set(oldId, nid);
            addedList.push(clone.name || nid);
        };

        for (const [oldId, a] of Object.entries(extras.audio ?? {})) await landExtra(oldId, a, 'audio', 'audioUrl', added.audio, reused.audio, 'audio');
        for (const [oldId, f] of Object.entries(extras.fonts ?? {})) await landExtra(oldId, f, 'fonts', 'fontUrl', added.fonts, reused.fonts, 'font');
        for (const [oldId, b] of Object.entries(extras.backgrounds ?? {})) await landExtra(oldId, b, 'backgrounds', 'imageUrl', added.images, reused.images, 'bg');
        for (const [oldId, v] of Object.entries(extras.videos ?? {})) await landExtra(oldId, v, 'videos', 'videoUrl', added.videos, reused.videos, 'video');

        if (extras.textboxTheme) {
            const th = extras.textboxTheme as any;
            const hit = byName((merged as any).textboxThemes, th.name);
            if (hit) {
                extraIdMap.set(th.id, hit.id);
                reused.textboxTheme = th.name;
            } else {
                const clone = structuredClone(th);
                let nid: string;
                do { nid = `tbtheme-${gid()}`; } while (existingIds.has(nid));
                existingIds.add(nid);
                extraIdMap.set(th.id, nid);
                clone.id = nid;
                for (const key of ['dialogueBoxImage', 'dialogueBoxBorderImage', 'nameboxImage']) {
                    const ref = clone[key];
                    if (ref?.id && extraIdMap.has(ref.id)) ref.id = extraIdMap.get(ref.id);
                }
                ((merged as any).textboxThemes ??= {})[nid] = clone;
                added.textboxTheme = clone.name;
            }
        }

        const ch = character as any;
        const mapRef = (id: string | null | undefined): string | null | undefined =>
            id == null ? id : (extraIdMap.get(id) ?? ((merged as any).audio?.[id] || (merged as any).textboxThemes?.[id] ? id : undefined));
        if (ch.defaultVoiceId != null) {
            const m = mapRef(ch.defaultVoiceId);
            if (m !== undefined) ch.defaultVoiceId = m; else delete ch.defaultVoiceId;
        }
        if (ch.typingBlip?.audioId != null) {
            const m = extraIdMap.get(ch.typingBlip.audioId);
            if (m) ch.typingBlip.audioId = m;
            else if (!(merged as any).audio?.[ch.typingBlip.audioId]) ch.typingBlip.audioId = null;
        }
        if (ch.phoneRingtoneAudioId != null) {
            const m = mapRef(ch.phoneRingtoneAudioId);
            if (m !== undefined) ch.phoneRingtoneAudioId = m; else delete ch.phoneRingtoneAudioId;
        }
        if (ch.textboxThemeId != null) {
            const m = extraIdMap.get(ch.textboxThemeId);
            if (m) ch.textboxThemeId = m;
            else if (!(merged as any).textboxThemes?.[ch.textboxThemeId]) delete ch.textboxThemeId;
        }
        for (const key of ['dialogueBoxImage', 'dialogueBoxBorderImage', 'nameboxImage']) {
            const ref = ch.textbox?.[key];
            if (ref?.id && extraIdMap.has(ref.id)) ref.id = extraIdMap.get(ref.id);
        }

        const jobs: Array<Promise<void>> = [];
        forEachCharacterArtField(character, (character as any).id, f => {
            const v = f.get();
            if (typeof v === 'string' && v) jobs.push(hydrateField(v).then(out => f.set(out)));
        });
        await Promise.all(jobs);

        merged.characters[(character as any).id] = character;
    } catch (err) {
        await Promise.allSettled(written.map(rel => deleteAsset(project.id, rel)));
        throw err;
    }

    return {
        project: merged,
        characterId: (character as any).id,
        characterName: (character as any).name,
        counts: manifest.counts,
        added,
        reused,
    };
}
