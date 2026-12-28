import { repairFlourishArchive } from './zipRepair';
import { recordMissingMedia } from './missingMediaReport';
import {inventoryProjectReferences,referenceValue} from './projectReferences';
import { getAutoSaveMetadata } from './storage';
import JSZip from 'jszip';
import { saveFileAs } from './saveFile';

import { VNProject } from '../types/project';
import { VNID } from '../types';
import { refToRelPath } from './assetStore';
import { isUsableProjectId, newProjectId } from './projectIds';
import { askSameGame, openedCopy, playersIdOf, rememberOpenedCopy } from '../features/project/copyIdentity';
import { ArchiveSource, isArchiveSource, jszipSource } from './projectArchiveSource';
import { writeZip64 } from './zip64Writer';
import { recordSavedVersion } from '../features/project-history/projectHistory';
import type { MigrationProgress } from './assetMigration';
import { VNCharacter, VNCharacterLayer, VNLayerAsset } from '../features/character/types';
import { VNBackground, VNAudio, VNVideo, VNImage } from '../features/assets/types';
import { VNCommand, CommandType, SetBackgroundCommand, ShowCharacterCommand, HideCharacterCommand, PlayMusicCommand, StopMusicCommand, PlaySoundEffectCommand, PlayMovieCommand, ShowImageCommand, ShowButtonCommand, VNScene } from '../features/scene/types';
import { UIElementType, UIButtonElement, UIImageElement, UISettingsSliderElement, UISettingsToggleElement, UIMeterElement, UIAsset, VNUIScreen, VNUIElement, UICharacterPreviewElement } from '../features/ui/types';
import { UIActionType, VNUIAction } from '../types/shared';

import { fileToBase64 } from './file';
import { dataUrlToBlob, fetchUrlToBlob as fetchLinkedAsset, mimeToExtension, sanitizeFilename } from './packageHelpers';
import { makeHydrator } from './assetHydrate';
import { forEachCharacterArtField } from '../features/character/package/characterArtWalk';
import { createInitialProject, createDefaultUIScreens } from '../constants';
import { MigrationService } from '../features/migration/MigrationService';

const migrationService = new MigrationService();

export type ExportManifest = {
    schemaVersion: 1;
    exportedAt: string;
    project: { id: VNID; title: string };
    embedded: { backgrounds: string[]; images: string[]; audio: string[]; videos: string[]; characters: string[]; ui: string[]; fonts: string[] };
    fetchFailures: string[];
    danglingRefs?: string[];
};

export const exportProject = async (project: VNProject, options?: { overwritePath?: string }): Promise<{ saved: boolean; filePath?: string; missingAssets?: string[] }> => {
    const result = await exportProjectFile(project, options);
    if (result.saved) void recordSavedVersion(project);
    return result;
};

const exportProjectFile = async (project: VNProject, options?: { overwritePath?: string }): Promise<{ saved: boolean; filePath?: string; missingAssets?: string[] }> => {
    if (!project) {
        throw new Error('A valid project object must be provided for export.');
    }

    const zip = new JSZip();
    const projectClone = (typeof structuredClone === 'function'
        ? structuredClone(project)
        : JSON.parse(JSON.stringify(project))) as VNProject;

    const managedFields: { obj: any; key: string; url: string }[] = [];
    const collectManagedFields = (node: any): void => {
        if (!node || typeof node !== 'object') return;
        for (const key of Object.keys(node)) {
            const value = node[key];
            if (typeof value === 'string' && /^(flourish-asset:|assets\/)/.test(value)) managedFields.push({ obj: node, key, url: value });
            else if (value && typeof value === 'object') collectManagedFields(value);
        }
    };
    collectManagedFields(projectClone);
    const deferredToCopyPass = (url: string | null | undefined) => typeof url === 'string' && /^(flourish-asset:|assets\/)/.test(url);
    const fetchUrlToBlob = (url: string) => deferredToCopyPass(url) ? Promise.resolve(null) : fetchLinkedAsset(url);

    zip.file('project.json', '');
    zip.file('manifest.json', '');

    const assetFolder = zip.folder('assets');
    if (!assetFolder) throw new Error("Could not create assets folder in zip");

    const processedAssetIds = new Set<VNID>();
    const manifest: ExportManifest = {
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        project: { id: project.id, title: project.title },
        embedded: { backgrounds: [], images: [], audio: [], videos: [], characters: [], ui: [], fonts: [] },
        fetchFailures: [],
    };

    const addEmbedded = (group: keyof ExportManifest['embedded'], path: string) => {
        if (!path) return;
        const list = manifest.embedded[group];
        if (!list.includes(path)) list.push(path);
    };

    const addFailure = (id: string) => {
        if (!manifest.fetchFailures.includes(id)) {
            manifest.fetchFailures.push(id);
        }
    };

    const assetProcessors = {
        backgrounds: async (id: VNID) => {
            if (processedAssetIds.has(id)) return;
            const asset = projectClone.backgrounds[id];
            if (asset?.imageUrl) {
                if (asset.imageUrl.startsWith('data:')) {
                    const { blob, mimeType } = await dataUrlToBlob(asset.imageUrl);
                    const filename = `${asset.id}_${sanitizeFilename(asset.name, 'background')}.${mimeToExtension(mimeType)}`;
                    assetFolder.folder('backgrounds')?.file(filename, blob);
                    asset.imageUrl = `assets/backgrounds/${filename}`;
                    processedAssetIds.add(id);
                    addEmbedded('backgrounds', asset.imageUrl);
                } else {
                    const fetched = await fetchUrlToBlob(asset.imageUrl);
                    if (fetched) {
                        const { blob, mimeType } = fetched;
                        const filename = `${asset.id}_${sanitizeFilename(asset.name, 'background')}.${mimeToExtension(mimeType)}`;
                        assetFolder.folder('backgrounds')?.file(filename, blob);
                        asset.imageUrl = `assets/backgrounds/${filename}`;
                        processedAssetIds.add(id);
                        addEmbedded('backgrounds', asset.imageUrl);
                    } else {
                        if (!deferredToCopyPass(asset.imageUrl)) addFailure(`backgrounds:${asset.id}`);
                    }
                }
            }
        },
        images: async (id: VNID) => {
            if (processedAssetIds.has(id)) return;
            const asset = projectClone.images[id];
            if (asset?.imageUrl) {
                if (asset.imageUrl.startsWith('data:')) {
                    const { blob, mimeType } = await dataUrlToBlob(asset.imageUrl);
                    const filename = `${asset.id}_${sanitizeFilename(asset.name, 'image')}.${mimeToExtension(mimeType)}`;
                    assetFolder.folder('images')?.file(filename, blob);
                    asset.imageUrl = `assets/images/${filename}`;
                    processedAssetIds.add(id);
                    addEmbedded('images', asset.imageUrl);
                } else {
                    const fetched = await fetchUrlToBlob(asset.imageUrl);
                    if (fetched) {
                        const { blob, mimeType } = fetched;
                        const filename = `${asset.id}_${sanitizeFilename(asset.name, 'image')}.${mimeToExtension(mimeType)}`;
                        assetFolder.folder('images')?.file(filename, blob);
                        asset.imageUrl = `assets/images/${filename}`;
                        processedAssetIds.add(id);
                        addEmbedded('images', asset.imageUrl);
                    } else {
                        if (!deferredToCopyPass(asset.imageUrl)) addFailure(`images:${asset.id}`);
                    }
                }
            }
        },
        audio: async (id: VNID) => {
            if (processedAssetIds.has(id)) return;
            const asset = projectClone.audio[id];
            if (asset?.audioUrl) {
                if (asset.audioUrl.startsWith('data:')) {
                    const { blob, mimeType } = await dataUrlToBlob(asset.audioUrl);
                    const filename = `${asset.id}_${sanitizeFilename(asset.name, 'audio')}.${mimeToExtension(mimeType)}`;
                    assetFolder.folder('audio')?.file(filename, blob);
                    asset.audioUrl = `assets/audio/${filename}`;
                    processedAssetIds.add(id);
                    addEmbedded('audio', asset.audioUrl);
                } else {
                    const fetched = await fetchUrlToBlob(asset.audioUrl);
                    if (fetched) {
                        const { blob, mimeType } = fetched;
                        const filename = `${asset.id}_${sanitizeFilename(asset.name, 'audio')}.${mimeToExtension(mimeType)}`;
                        assetFolder.folder('audio')?.file(filename, blob);
                        asset.audioUrl = `assets/audio/${filename}`;
                        processedAssetIds.add(id);
                        addEmbedded('audio', asset.audioUrl);
                    } else {
                        if (!deferredToCopyPass(asset.audioUrl)) addFailure(`audio:${asset.id}`);
                    }
                }
            }
        },
        videos: async (id: VNID) => {
            if (processedAssetIds.has(id)) return;
            const asset = projectClone.videos[id];
            if (asset?.videoUrl) {
                if (asset.videoUrl.startsWith('data:')) {
                    const { blob, mimeType } = await dataUrlToBlob(asset.videoUrl);
                    const filename = `${asset.id}_${sanitizeFilename(asset.name, 'video')}.${mimeToExtension(mimeType)}`;
                    assetFolder.folder('videos')?.file(filename, blob);
                    asset.videoUrl = `assets/videos/${filename}`;
                    processedAssetIds.add(id);
                    addEmbedded('videos', asset.videoUrl);
                } else {
                    const fetched = await fetchUrlToBlob(asset.videoUrl);
                    if (fetched) {
                        const { blob, mimeType } = fetched;
                        const filename = `${asset.id}_${sanitizeFilename(asset.name, 'video')}.${mimeToExtension(mimeType)}`;
                        assetFolder.folder('videos')?.file(filename, blob);
                        asset.videoUrl = `assets/videos/${filename}`;
                        processedAssetIds.add(id);
                        addEmbedded('videos', asset.videoUrl);
                    } else {
                        if (!deferredToCopyPass(asset.videoUrl)) addFailure(`videos:${asset.id}`);
                    }
                }
            }
        },
    };

    const assetsToProcess = {
        backgrounds: new Set<VNID>(Object.keys(project.backgrounds)),
        images: new Set<VNID>(Object.keys(project.images || {})),
        audio: new Set<VNID>(Object.keys(project.audio)),
        videos: new Set<VNID>(Object.keys(project.videos)),
    };

    for (const scene of Object.values(project.scenes) as VNScene[]) {
        for (const command of scene.commands) {
            switch (command.type) {
                case CommandType.SetBackground: {
                    const bgId = (command as SetBackgroundCommand).backgroundId;
                    if (project.backgrounds[bgId]) {
                        assetsToProcess.backgrounds.add(bgId);
                    } else if (project.images && project.images[bgId]) {
                        assetsToProcess.images.add(bgId);
                    }
                    break;
                }
                case CommandType.ShowImage: assetsToProcess.images.add((command as ShowImageCommand).imageId); break;
                case CommandType.ShowButton: {
                    const cmd = command as ShowButtonCommand;
                    if (cmd.image) {
                        if (cmd.image.type === 'image') assetsToProcess.images.add(cmd.image.id);
                        else if (cmd.image.type === 'video') assetsToProcess.videos.add(cmd.image.id);
                    }
                    if (cmd.hoverImage) {
                        if (cmd.hoverImage.type === 'image') assetsToProcess.images.add(cmd.hoverImage.id);
                        else if (cmd.hoverImage.type === 'video') assetsToProcess.videos.add(cmd.hoverImage.id);
                    }
                    if (cmd.clickSound) assetsToProcess.audio.add(cmd.clickSound);
                    break;
                }
                case CommandType.PlayMusic: assetsToProcess.audio.add((command as PlayMusicCommand).audioId); break;
                case CommandType.PlaySoundEffect: assetsToProcess.audio.add((command as PlaySoundEffectCommand).audioId); break;
                case CommandType.PlayMovie: assetsToProcess.videos.add((command as PlayMovieCommand).videoId); break;
            }
        }
    }

    for (const screen of Object.values(project.uiScreens) as VNUIScreen[]) {
        if (screen.background.type === 'image' && screen.background.assetId) assetsToProcess.backgrounds.add(screen.background.assetId);
        if (screen.background.type === 'video' && screen.background.assetId) assetsToProcess.videos.add(screen.background.assetId);
        if (screen.music.audioId) assetsToProcess.audio.add(screen.music.audioId);
        if (screen.ambientNoise?.audioId) assetsToProcess.audio.add(screen.ambientNoise.audioId);

        for (const element of Object.values(screen.elements) as VNUIElement[]) {
            if (element.type === UIElementType.Button) {
                const btn = element as UIButtonElement;
                const enqueueUiAsset = (asset?: UIAsset | null) => {
                    if (!asset?.id) return;
                    if (asset.type === 'video') {
                        assetsToProcess.videos.add(asset.id);
                    } else {
                        assetsToProcess.images.add(asset.id);
                    }
                };

                enqueueUiAsset(btn.image);
                enqueueUiAsset(btn.hoverImage);
                if (btn.clickSoundId) assetsToProcess.audio.add(btn.clickSoundId);
                if (btn.hoverSoundId) assetsToProcess.audio.add(btn.hoverSoundId);
            }
            if (element.type === UIElementType.Image) {
                const img = element as UIImageElement;
                if (img.image?.type === 'image' && img.image.id) assetsToProcess.images.add(img.image.id);
                if (img.image?.type === 'video' && img.image.id) assetsToProcess.videos.add(img.image.id);
                if (img.background && (img.background.type === 'image' || img.background.type === 'video') && img.background.assetId) {
                    if (img.background.type === 'image') assetsToProcess.images.add(img.background.assetId);
                    else assetsToProcess.videos.add(img.background.assetId);
                }
            }
            if (element.type === UIElementType.SettingsSlider) {
                const slider = element as UISettingsSliderElement;
                const enqueueSliderAsset = (asset?: UIAsset | null) => {
                    if (!asset?.id) return;
                    if (asset.type === 'video') assetsToProcess.videos.add(asset.id);
                    else assetsToProcess.images.add(asset.id);
                };
                enqueueSliderAsset(slider.thumbImage);
                enqueueSliderAsset(slider.trackImage);
            }
            if (element.type === UIElementType.SettingsToggle) {
                const toggle = element as UISettingsToggleElement;
                const enqueueToggleAsset = (asset?: UIAsset | null) => {
                    if (!asset?.id) return;
                    if (asset.type === 'video') assetsToProcess.videos.add(asset.id);
                    else assetsToProcess.images.add(asset.id);
                };
                enqueueToggleAsset(toggle.checkedImage);
                enqueueToggleAsset(toggle.uncheckedImage);
            }
            if (element.type === UIElementType.Meter) {
                const meter = element as UIMeterElement;
                const enqueueMeterAsset = (asset?: UIAsset | null) => {
                    if (!asset?.id) return;
                    if (asset.type === 'video') assetsToProcess.videos.add(asset.id);
                    else assetsToProcess.images.add(asset.id);
                };
                enqueueMeterAsset(meter.fillImage);
                enqueueMeterAsset(meter.backgroundImage);
            }
        }

        if ((screen as any).hotZoneElements) {
            for (const el of Object.values((screen as any).hotZoneElements) as any[]) {
                if (el.imageId) assetsToProcess.images.add(el.imageId);
                if (el.videoId) assetsToProcess.videos.add(el.videoId);
                if (el.clickSoundId) assetsToProcess.audio.add(el.clickSoundId);
                if (el.hoverSoundId) assetsToProcess.audio.add(el.hoverSoundId);
            }
        }
        if ((screen as any).hotSpots) {
            for (const spot of Object.values((screen as any).hotSpots) as any[]) {
                if (spot.imageId) assetsToProcess.images.add(spot.imageId);
            }
        }

        const collectActionAssets = (actions: VNUIAction[]) => {
            for (const action of actions) {
                if (action.type === UIActionType.ChangeImage && 'newImageId' in action && action.newImageId) {
                    assetsToProcess.images.add(action.newImageId);
                }
            }
        };
        for (const element of Object.values(screen.elements) as VNUIElement[]) {
            if ('action' in element && element.action) collectActionAssets([element.action as VNUIAction]);
            if ('actions' in element && Array.isArray(element.actions)) collectActionAssets(element.actions as VNUIAction[]);
        }
        if ((screen as any).hotZoneElements) {
            for (const el of Object.values((screen as any).hotZoneElements) as any[]) {
                if (el.actions && Array.isArray(el.actions)) collectActionAssets(el.actions);
            }
        }
        if ((screen as any).hotSpots) {
            for (const spot of Object.values((screen as any).hotSpots) as any[]) {
                if (spot.actions && Array.isArray(spot.actions)) collectActionAssets(spot.actions);
            }
        }
        if ((screen as any).winCondition?.actions) {
            collectActionAssets((screen as any).winCondition.actions);
        }
    }

    const processingPromises: Promise<void>[] = [];
    assetsToProcess.backgrounds.forEach(id => processingPromises.push(assetProcessors.backgrounds(id)));
    assetsToProcess.images.forEach(id => processingPromises.push(assetProcessors.images(id)));
    assetsToProcess.audio.forEach(id => processingPromises.push(assetProcessors.audio(id)));
    assetsToProcess.videos.forEach(id => processingPromises.push(assetProcessors.videos(id)));
    await Promise.all(processingPromises);
    

        if (!projectClone.fonts) projectClone.fonts = {};
        const fontsFolder = assetFolder.folder('fonts');
        if (fontsFolder) {
            for (const fontId in projectClone.fonts) {
                const font = projectClone.fonts[fontId] as any;
                if (!font?.fontUrl || !font?.fontFamily) continue;

                const safeName = sanitizeFilename(font.name || font.fontFamily || fontId, 'font');

                if (font.fontUrl.startsWith('data:')) {
                    const { blob, mimeType } = await dataUrlToBlob(font.fontUrl);
                    const filename = `${fontId}_${safeName}.${mimeToExtension(mimeType)}`;
                    fontsFolder.file(filename, blob);
                    font.fontUrl = `assets/fonts/${filename}`;
                    addEmbedded('fonts', font.fontUrl);
                } else {
                    const fetched = await fetchUrlToBlob(font.fontUrl);
                    if (fetched) {
                        const { blob, mimeType } = fetched;
                        const filename = `${fontId}_${safeName}.${mimeToExtension(mimeType)}`;
                        fontsFolder.file(filename, blob);
                        font.fontUrl = `assets/fonts/${filename}`;
                        addEmbedded('fonts', font.fontUrl);
                    } else {
                        if (!deferredToCopyPass(font.fontUrl)) addFailure(`fonts:${fontId}`);
                    }
                }
            }
        }
    {
        const packCharArt = async (
            url: string | null | undefined,
            relFolder: string,
            filenameBase: string,
            assign: (rel: string) => void,
            failureKey: string,
            kind: 'image' | 'video' | 'font',
        ): Promise<void> => {
            if (!url) return;
            const fetched = url.startsWith('data:') ? await dataUrlToBlob(url) : await fetchUrlToBlob(url);
            if (!fetched) { if (!deferredToCopyPass(url)) addFailure(failureKey); return; }
            const { blob, mimeType } = fetched;
            const ext = kind === 'font'
                ? ((mimeType === 'font/otf' || url.toLowerCase().includes('.otf')) ? 'otf' : 'ttf')
                : mimeToExtension(mimeType);
            const filename = `${filenameBase}.${ext}`;
            zip.folder(relFolder)?.file(filename, blob);
            const rel = `${relFolder}/${filename}`;
            assign(rel);
            addEmbedded('characters', rel);
        };
        for (const charId in projectClone.characters) {
            const character = projectClone.characters[charId];
            const jobs: Promise<void>[] = [];
            forEachCharacterArtField(character, charId, f => {
                jobs.push(packCharArt(f.get(), f.relFolder, f.filenameBase, rel => f.set(rel), `characters:${charId}:${f.filenameBase}`, f.kind));
            });
            await Promise.all(jobs);
        }
    }

    if (projectClone.ui.dialogueBoxImage) {
        const assetType = projectClone.ui.dialogueBoxImage.type;
        const assetId = projectClone.ui.dialogueBoxImage.id;
        const asset = assetType === 'video' ? projectClone.videos[assetId] : projectClone.backgrounds[assetId];
        const assetUrl = assetType === 'video' ? (asset as VNVideo)?.videoUrl : (asset as VNBackground)?.imageUrl;
        
        if (assetUrl && assetUrl.startsWith('data:')) {
            const { blob, mimeType } = await dataUrlToBlob(assetUrl);
            const filename = `dialogue_box_${assetId}.${mimeToExtension(mimeType)}`;
            assetFolder.folder('ui')?.file(filename, blob);
            const embeddedPath = `assets/ui/${filename}`;
            addEmbedded('ui', embeddedPath);
            if (assetType === 'video') {
                (projectClone.videos[assetId] as VNVideo).videoUrl = embeddedPath;
            } else {
                (projectClone.backgrounds[assetId] as VNBackground).imageUrl = embeddedPath;
            }
        } else if (assetUrl) {
            const fetched = await fetchUrlToBlob(assetUrl);
            if (fetched) {
                const { blob, mimeType } = fetched;
                const filename = `dialogue_box_${assetId}.${mimeToExtension(mimeType)}`;
                assetFolder.folder('ui')?.file(filename, blob);
                const embeddedPath = `assets/ui/${filename}`;
                addEmbedded('ui', embeddedPath);
                if (assetType === 'video') {
                    (projectClone.videos[assetId] as VNVideo).videoUrl = embeddedPath;
                } else {
                    (projectClone.backgrounds[assetId] as VNBackground).imageUrl = embeddedPath;
                }
            } else {
                if (!deferredToCopyPass(assetUrl)) addFailure(`ui:dialogueBox`);
            }
        }
    }
    
    if (projectClone.ui.choiceButtonImage) {
        const assetType = projectClone.ui.choiceButtonImage.type;
        const assetId = projectClone.ui.choiceButtonImage.id;
        const asset = assetType === 'video' ? projectClone.videos[assetId] : projectClone.backgrounds[assetId];
        const assetUrl = assetType === 'video' ? (asset as VNVideo)?.videoUrl : (asset as VNBackground)?.imageUrl;
        
        if (assetUrl && assetUrl.startsWith('data:')) {
            const { blob, mimeType } = await dataUrlToBlob(assetUrl);
            const filename = `choice_button_${assetId}.${mimeToExtension(mimeType)}`;
            assetFolder.folder('ui')?.file(filename, blob);
            const embeddedPath = `assets/ui/${filename}`;
            addEmbedded('ui', embeddedPath);
            if (assetType === 'video') {
                (projectClone.videos[assetId] as VNVideo).videoUrl = embeddedPath;
            } else {
                (projectClone.backgrounds[assetId] as VNBackground).imageUrl = embeddedPath;
            }
        } else if (assetUrl) {
            const fetched = await fetchUrlToBlob(assetUrl);
            if (fetched) {
                const { blob, mimeType } = fetched;
                const filename = `choice_button_${assetId}.${mimeToExtension(mimeType)}`;
                assetFolder.folder('ui')?.file(filename, blob);
                const embeddedPath = `assets/ui/${filename}`;
                addEmbedded('ui', embeddedPath);
                if (assetType === 'video') {
                    (projectClone.videos[assetId] as VNVideo).videoUrl = embeddedPath;
                } else {
                    (projectClone.backgrounds[assetId] as VNBackground).imageUrl = embeddedPath;
                }
            } else {
                if (!deferredToCopyPass(assetUrl)) addFailure(`ui:choiceButton`);
            }
        }
    }

    if (projectClone.ui.nameboxImage) {
        const assetId = projectClone.ui.nameboxImage.id;
        const asset = projectClone.images[assetId] || projectClone.backgrounds[assetId];
        const assetUrl = (asset as any)?.imageUrl;
        if (assetUrl && !processedAssetIds.has(assetId)) {
            if (assetUrl.startsWith('data:')) {
                const { blob, mimeType } = await dataUrlToBlob(assetUrl);
                const filename = `namebox_${assetId}.${mimeToExtension(mimeType)}`;
                assetFolder.folder('ui')?.file(filename, blob);
                const embeddedPath = `assets/ui/${filename}`;
                addEmbedded('ui', embeddedPath);
                (asset as any).imageUrl = embeddedPath;
                processedAssetIds.add(assetId);
            } else {
                const fetched = await fetchUrlToBlob(assetUrl);
                if (fetched) {
                    const { blob, mimeType } = fetched;
                    const filename = `namebox_${assetId}.${mimeToExtension(mimeType)}`;
                    assetFolder.folder('ui')?.file(filename, blob);
                    const embeddedPath = `assets/ui/${filename}`;
                    addEmbedded('ui', embeddedPath);
                    (asset as any).imageUrl = embeddedPath;
                    processedAssetIds.add(assetId);
                } else {
                    if (!deferredToCopyPass(assetUrl)) addFailure(`ui:namebox`);
                }
            }
        }
    }

    {
        const cursorSlots: any = (projectClone.ui as any).cursors;
        for (const slotName of ['normal', 'hand', 'drag'] as const) {
            const assetId = cursorSlots?.[slotName]?.image?.id;
            if (!assetId || processedAssetIds.has(assetId)) continue;
            const asset = projectClone.images[assetId] || projectClone.backgrounds[assetId];
            const assetUrl = (asset as any)?.imageUrl;
            if (!assetUrl) continue;
            if (assetUrl.startsWith('data:')) {
                const { blob, mimeType } = await dataUrlToBlob(assetUrl);
                const filename = `cursor_${slotName}_${assetId}.${mimeToExtension(mimeType)}`;
                assetFolder.folder('ui')?.file(filename, blob);
                const embeddedPath = `assets/ui/${filename}`;
                addEmbedded('ui', embeddedPath);
                (asset as any).imageUrl = embeddedPath;
                processedAssetIds.add(assetId);
            } else {
                const fetched = await fetchUrlToBlob(assetUrl);
                if (fetched) {
                    const { blob, mimeType } = fetched;
                    const filename = `cursor_${slotName}_${assetId}.${mimeToExtension(mimeType)}`;
                    assetFolder.folder('ui')?.file(filename, blob);
                    const embeddedPath = `assets/ui/${filename}`;
                    addEmbedded('ui', embeddedPath);
                    (asset as any).imageUrl = embeddedPath;
                    processedAssetIds.add(assetId);
                } else {
                    if (!deferredToCopyPass(assetUrl)) addFailure(`ui:cursor:${slotName}`);
                }
            }
        }
    }

    if (projectClone.ui.inputBoxImage) {
        const assetId = projectClone.ui.inputBoxImage.id;
        const asset = projectClone.images[assetId] || projectClone.backgrounds[assetId];
        const assetUrl = (asset as any)?.imageUrl;
        if (assetUrl && !processedAssetIds.has(assetId)) {
            if (assetUrl.startsWith('data:')) {
                const { blob, mimeType } = await dataUrlToBlob(assetUrl);
                const filename = `inputbox_${assetId}.${mimeToExtension(mimeType)}`;
                assetFolder.folder('ui')?.file(filename, blob);
                const embeddedPath = `assets/ui/${filename}`;
                addEmbedded('ui', embeddedPath);
                (asset as any).imageUrl = embeddedPath;
                processedAssetIds.add(assetId);
            } else {
                const fetched = await fetchUrlToBlob(assetUrl);
                if (fetched) {
                    const { blob, mimeType } = fetched;
                    const filename = `inputbox_${assetId}.${mimeToExtension(mimeType)}`;
                    assetFolder.folder('ui')?.file(filename, blob);
                    const embeddedPath = `assets/ui/${filename}`;
                    addEmbedded('ui', embeddedPath);
                    (asset as any).imageUrl = embeddedPath;
                    processedAssetIds.add(assetId);
                } else {
                    if (!deferredToCopyPass(assetUrl)) addFailure(`ui:inputBox`);
                }
            }
        }
    }

    {
        const flatUiImages: { ref: any; prefix: string }[] = [
            { ref: (projectClone.ui as any).inputBoxBorderImage, prefix: 'input_border' },
            { ref: (projectClone.ui as any).inputSubmitImage, prefix: 'input_submit' },
            { ref: (projectClone.ui as any).inputSubmitHoverImage, prefix: 'input_submit_hover' },
            { ref: (projectClone.ui as any).inputOverlayImage, prefix: 'input_overlay' },
            { ref: (projectClone.ui as any).historyBgImage, prefix: 'history_bg' },
            { ref: (projectClone.ui as any).advanceIndicatorImage, prefix: 'advance_indicator' },
        ];
        for (const { ref, prefix } of flatUiImages) {
            const assetId = ref?.id;
            if (!assetId || processedAssetIds.has(assetId)) continue;
            const asset = projectClone.images[assetId] || projectClone.backgrounds[assetId];
            const assetUrl = (asset as any)?.imageUrl;
            if (!assetUrl) continue;
            if (assetUrl.startsWith('data:')) {
                const { blob, mimeType } = await dataUrlToBlob(assetUrl);
                const filename = `${prefix}_${assetId}.${mimeToExtension(mimeType)}`;
                assetFolder.folder('ui')?.file(filename, blob);
                const embeddedPath = `assets/ui/${filename}`;
                addEmbedded('ui', embeddedPath);
                (asset as any).imageUrl = embeddedPath;
                processedAssetIds.add(assetId);
            } else {
                const fetched = await fetchUrlToBlob(assetUrl);
                if (fetched) {
                    const { blob, mimeType } = fetched;
                    const filename = `${prefix}_${assetId}.${mimeToExtension(mimeType)}`;
                    assetFolder.folder('ui')?.file(filename, blob);
                    const embeddedPath = `assets/ui/${filename}`;
                    addEmbedded('ui', embeddedPath);
                    (asset as any).imageUrl = embeddedPath;
                    processedAssetIds.add(assetId);
                } else {
                    if (!deferredToCopyPass(assetUrl)) addFailure(`ui:${prefix}`);
                }
            }
        }
    }

    if (projectClone.ui.dialogueBoxBorderImage) {
        const assetId = projectClone.ui.dialogueBoxBorderImage.id;
        const asset = projectClone.images[assetId] || projectClone.backgrounds[assetId];
        const assetUrl = (asset as VNBackground)?.imageUrl || (asset as any)?.imageUrl;
        
        if (assetUrl && assetUrl.startsWith('data:')) {
            const { blob, mimeType } = await dataUrlToBlob(assetUrl);
            const filename = `dialogue_border_${assetId}.${mimeToExtension(mimeType)}`;
            assetFolder.folder('ui')?.file(filename, blob);
            const embeddedPath = `assets/ui/${filename}`;
            addEmbedded('ui', embeddedPath);
            if (projectClone.images[assetId]) {
                (projectClone.images[assetId] as any).imageUrl = embeddedPath;
            } else {
                (projectClone.backgrounds[assetId] as VNBackground).imageUrl = embeddedPath;
            }
        } else if (assetUrl) {
            const fetched = await fetchUrlToBlob(assetUrl);
            if (fetched) {
                const { blob, mimeType } = fetched;
                const filename = `dialogue_border_${assetId}.${mimeToExtension(mimeType)}`;
                assetFolder.folder('ui')?.file(filename, blob);
                const embeddedPath = `assets/ui/${filename}`;
                addEmbedded('ui', embeddedPath);
                if (projectClone.images[assetId]) {
                    (projectClone.images[assetId] as any).imageUrl = embeddedPath;
                } else {
                    (projectClone.backgrounds[assetId] as VNBackground).imageUrl = embeddedPath;
                }
            } else {
                if (!deferredToCopyPass(assetUrl)) addFailure(`ui:dialogueBorder`);
            }
        }
    }

    if (projectClone.ui.choiceButtonBorderImage) {
        const assetId = projectClone.ui.choiceButtonBorderImage.id;
        const asset = projectClone.images[assetId] || projectClone.backgrounds[assetId];
        const assetUrl = (asset as VNBackground)?.imageUrl || (asset as any)?.imageUrl;
        
        if (assetUrl && assetUrl.startsWith('data:')) {
            const { blob, mimeType } = await dataUrlToBlob(assetUrl);
            const filename = `choice_border_${assetId}.${mimeToExtension(mimeType)}`;
            assetFolder.folder('ui')?.file(filename, blob);
            const embeddedPath = `assets/ui/${filename}`;
            addEmbedded('ui', embeddedPath);
            if (projectClone.images[assetId]) {
                (projectClone.images[assetId] as any).imageUrl = embeddedPath;
            } else {
                (projectClone.backgrounds[assetId] as VNBackground).imageUrl = embeddedPath;
            }
        } else if (assetUrl) {
            const fetched = await fetchUrlToBlob(assetUrl);
            if (fetched) {
                const { blob, mimeType } = fetched;
                const filename = `choice_border_${assetId}.${mimeToExtension(mimeType)}`;
                assetFolder.folder('ui')?.file(filename, blob);
                const embeddedPath = `assets/ui/${filename}`;
                addEmbedded('ui', embeddedPath);
                if (projectClone.images[assetId]) {
                    (projectClone.images[assetId] as any).imageUrl = embeddedPath;
                } else {
                    (projectClone.backgrounds[assetId] as VNBackground).imageUrl = embeddedPath;
                }
            } else {
                if (!deferredToCopyPass(assetUrl)) addFailure(`ui:choiceBorder`);
            }
        }
    }

    if (projectClone.ui.inputBoxBorderImage) {
        const assetId = projectClone.ui.inputBoxBorderImage.id;
        const asset = projectClone.images[assetId] || projectClone.backgrounds[assetId];
        const assetUrl = (asset as VNBackground)?.imageUrl || (asset as any)?.imageUrl;
        
        if (assetUrl && assetUrl.startsWith('data:')) {
            const { blob, mimeType } = await dataUrlToBlob(assetUrl);
            const filename = `input_border_${assetId}.${mimeToExtension(mimeType)}`;
            assetFolder.folder('ui')?.file(filename, blob);
            const embeddedPath = `assets/ui/${filename}`;
            addEmbedded('ui', embeddedPath);
            if (projectClone.images[assetId]) {
                (projectClone.images[assetId] as any).imageUrl = embeddedPath;
            } else {
                (projectClone.backgrounds[assetId] as VNBackground).imageUrl = embeddedPath;
            }
        } else if (assetUrl) {
            const fetched = await fetchUrlToBlob(assetUrl);
            if (fetched) {
                const { blob, mimeType } = fetched;
                const filename = `input_border_${assetId}.${mimeToExtension(mimeType)}`;
                assetFolder.folder('ui')?.file(filename, blob);
                const embeddedPath = `assets/ui/${filename}`;
                addEmbedded('ui', embeddedPath);
                if (projectClone.images[assetId]) {
                    (projectClone.images[assetId] as any).imageUrl = embeddedPath;
                } else {
                    (projectClone.backgrounds[assetId] as VNBackground).imageUrl = embeddedPath;
                }
            } else {
                if (!deferredToCopyPass(assetUrl)) addFailure(`ui:inputBorder`);
            }
        }
    }

    if (projectClone.ui.choiceHoverImage) {
        const assetId = projectClone.ui.choiceHoverImage.id;
        const asset = projectClone.images[assetId] || projectClone.backgrounds[assetId];
        const assetUrl = (asset as VNBackground)?.imageUrl || (asset as any)?.imageUrl;
        
        if (assetUrl && assetUrl.startsWith('data:')) {
            const { blob, mimeType } = await dataUrlToBlob(assetUrl);
            const filename = `choice_hover_${assetId}.${mimeToExtension(mimeType)}`;
            assetFolder.folder('ui')?.file(filename, blob);
            const embeddedPath = `assets/ui/${filename}`;
            addEmbedded('ui', embeddedPath);
            if (projectClone.images[assetId]) {
                (projectClone.images[assetId] as any).imageUrl = embeddedPath;
            } else {
                (projectClone.backgrounds[assetId] as VNBackground).imageUrl = embeddedPath;
            }
        } else if (assetUrl) {
            const fetched = await fetchUrlToBlob(assetUrl);
            if (fetched) {
                const { blob, mimeType } = fetched;
                const filename = `choice_hover_${assetId}.${mimeToExtension(mimeType)}`;
                assetFolder.folder('ui')?.file(filename, blob);
                const embeddedPath = `assets/ui/${filename}`;
                addEmbedded('ui', embeddedPath);
                if (projectClone.images[assetId]) {
                    (projectClone.images[assetId] as any).imageUrl = embeddedPath;
                } else {
                    (projectClone.backgrounds[assetId] as VNBackground).imageUrl = embeddedPath;
                }
            } else {
                if (!deferredToCopyPass(assetUrl)) addFailure(`ui:choiceHover`);
            }
        }
    }

    const cdSettings = projectClone.ui.confirmDialogs;
    if (cdSettings) {
        const cdImageFields: { field: string; prefix: string }[] = [
            { field: 'backgroundImage', prefix: 'cd_bg' },
            { field: 'borderImage', prefix: 'cd_border' },
            { field: 'confirmButtonImage', prefix: 'cd_confirm_btn' },
            { field: 'cancelButtonImage', prefix: 'cd_cancel_btn' },
            { field: 'confirmHoverImage', prefix: 'cd_confirm_hover' },
            { field: 'cancelHoverImage', prefix: 'cd_cancel_hover' },
            { field: 'overlayImage', prefix: 'cd_overlay' },
        ];
        const cdSources = [cdSettings, cdSettings.variants?.quit, cdSettings.variants?.newGame, cdSettings.variants?.eraseSave].filter(Boolean) as Record<string, any>[];
        const cdProcessed = new Set<string>();
        for (const src of cdSources)
        for (const { field, prefix } of cdImageFields) {
            const uiAsset = src[field] as { id: string } | null | undefined;
            if (!uiAsset?.id) continue;
            const assetId = uiAsset.id;
            if (cdProcessed.has(assetId)) continue;
            cdProcessed.add(assetId);
            const asset = projectClone.images[assetId] || projectClone.backgrounds[assetId];
            const assetUrl = (asset as any)?.imageUrl;
            if (assetUrl && assetUrl.startsWith('data:')) {
                const { blob, mimeType } = await dataUrlToBlob(assetUrl);
                const filename = `${prefix}_${assetId}.${mimeToExtension(mimeType)}`;
                assetFolder.folder('ui')?.file(filename, blob);
                const embeddedPath = `assets/ui/${filename}`;
                addEmbedded('ui', embeddedPath);
                if (projectClone.images[assetId]) {
                    (projectClone.images[assetId] as any).imageUrl = embeddedPath;
                } else {
                    (projectClone.backgrounds[assetId] as VNBackground).imageUrl = embeddedPath;
                }
            } else if (assetUrl) {
                const fetched = await fetchUrlToBlob(assetUrl);
                if (fetched) {
                    const { blob, mimeType } = fetched;
                    const filename = `${prefix}_${assetId}.${mimeToExtension(mimeType)}`;
                    assetFolder.folder('ui')?.file(filename, blob);
                    const embeddedPath = `assets/ui/${filename}`;
                    addEmbedded('ui', embeddedPath);
                    if (projectClone.images[assetId]) {
                        (projectClone.images[assetId] as any).imageUrl = embeddedPath;
                    } else {
                        (projectClone.backgrounds[assetId] as VNBackground).imageUrl = embeddedPath;
                    }
                } else {
                    if (!deferredToCopyPass(assetUrl)) addFailure(`ui:${field}`);
                }
            }
        }
    }

    const electronAPIForAssets = typeof window !== 'undefined' ? (window as any).electronAPI : undefined;
    const managedOutputs = new Map<string, string>();
    let managedIndex = 0;
    for (const field of managedFields) {
        let store = project.id;
        let rel = field.url;
        let valid = true;
        try {
            if (field.url.startsWith('flourish-asset:')) {
                const parsed = new URL(field.url);
                store = parsed.hostname;
                rel = decodeURIComponent(parsed.pathname).replace(/^\//, '');
                if (!store || parsed.username || parsed.password || parsed.port || parsed.search || parsed.hash) valid = false;
            }
            if (!rel.startsWith('assets/') || /[\\\x00-\x1f]/.test(rel)
                || rel.split('/').some(part => !part || part === '.' || part === '..')) valid = false;
        } catch { valid = false; }
        const identity = valid ? store + '/' + rel : field.url;
        let output = managedOutputs.get(identity);
        if (!output) {
            const group = rel.split('/')[1];
            const type = ['backgrounds', 'images', 'audio', 'videos', 'fonts', 'characters'].includes(group) ? group : 'images';
            const ext = rel.match(/\.([a-zA-Z0-9]+)$/)?.[1] || 'bin';
            do { output = 'assets/' + type + '/__managed__/' + (++managedIndex) + '.' + ext; } while (zip.file(output));
            managedOutputs.set(identity, output);
            let ok = false;
            try {
                if (valid && electronAPIForAssets?.readProjectAsset) {
                    const res = await electronAPIForAssets.readProjectAsset(store, rel);
                    const bytes = res?.success && res.data ? new Uint8Array(res.data) : null;
                    if (bytes?.byteLength) { zip.file(output, bytes); addEmbedded(type as keyof ExportManifest['embedded'], output); ok = true; }
                } else if (valid && !field.url.startsWith('flourish-asset:')) {
                    const fetched = await fetchLinkedAsset(field.url);
                    if (fetched?.blob.size && !/^text\/html\b/i.test(fetched.mimeType)) {
                        zip.file(output, fetched.blob);
                        addEmbedded(type as keyof ExportManifest['embedded'], output);
                        ok = true;
                    }
                }
            } catch {  }
            if (!ok) addFailure(output);
        }
        field.obj[field.key] = output;
    }

    const danglingRefs: string[] = [];
    {
        const seenRefs = new Set<string>();
        const checkRef = (val: string): void => {
            const rel = refToRelPath(val);
            if (rel && !seenRefs.has(rel)) {
                seenRefs.add(rel);
                if (!zip.file(rel)) danglingRefs.push(rel);
            }
        };
        const collectRefs = (node: any): void => {
            if (Array.isArray(node)) {
                for (const v of node) {
                    if (typeof v === 'string') checkRef(v);
                    else if (v && typeof v === 'object') collectRefs(v);
                }
            } else if (node && typeof node === 'object') {
                for (const k in node) {
                    const v = node[k];
                    if (typeof v === 'string') checkRef(v);
                    else if (v && typeof v === 'object') collectRefs(v);
                }
            }
        };
        collectRefs(projectClone);
    }
    manifest.danglingRefs = danglingRefs;
    const missingSources=inventoryProjectReferences(projectClone).references.filter(r=>r.encoding==='media'&&danglingRefs.includes(refToRelPath(r.value)??r.value)).map(r=>({archivePath:refToRelPath(r.value)??r.value,referencePath:r.path,sourceValue:String(referenceValue(project,r.path)??'')}));

    zip.file('project.json', JSON.stringify(projectClone, null, 2));
    zip.file('manifest.json', JSON.stringify(manifest, null, 2));

    const safeTitle = (project.title || '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/\s+/g, ' ').replace(/[. ]+$/, '').trim().slice(0, 120);
    const filename = `${/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(safeTitle) || !safeTitle ? 'project' : safeTitle}.flourish`;

    const electronAPI = typeof window !== 'undefined' ? (window as any).electronAPI : undefined;

    if (electronAPI?.exportStreamStart && typeof (zip as any).generateInternalStream === 'function') {
        const start = await electronAPI.exportStreamStart(filename, options?.overwritePath);
        if (start?.canceled) return { saved: false };
        if (!start?.success) throw new Error(start?.error || 'Could not open the file for writing.');
        try {
            const helper = (zip as any).generateInternalStream({ type: 'uint8array', streamFiles: true, compression: 'DEFLATE', compressionOptions: { level: 1 } });
            await new Promise<void>((resolve, reject) => {
                let chain: Promise<void> = Promise.resolve();
                helper.on('data', (chunk: Uint8Array) => {
                    helper.pause();
                    chain = chain
                        .then(() => electronAPI.exportStreamChunk(chunk))
                        .then((res: any) => { if (!res?.success) throw Object.assign(new Error(res?.error || 'Write failed.'), { tooLarge: res?.tooLarge === true }); helper.resume(); })
                        .catch(reject);
                });
                helper.on('error', (e: any) => reject(e instanceof Error ? e : new Error(String(e))));
                helper.on('end', () => { chain.then(() => resolve()).catch(reject); });
                helper.resume();
            });
            const end = await electronAPI.exportStreamEnd();
            if (!end?.success) throw new Error(end?.error || 'Could not finalize the file.');
            recordMissingMedia(project.id,danglingRefs,missingSources);
            return { saved: true, filePath: end.filePath || start.filePath, missingAssets: danglingRefs.length ? [...danglingRefs] : undefined };
        } catch (err) {
            try { await electronAPI.exportStreamAbort(); } catch {  }
            if (!(err as any)?.tooLarge) throw err;
            const large = await electronAPI.exportStreamStart(filename, start.filePath, { zip64: true });
            if (large?.canceled) return { saved: false };
            if (!large?.success) throw new Error(large?.error || 'Could not open the file for writing.');
            try {
                await writeZip64(zip, async chunk => {
                    const res = await electronAPI.exportStreamChunk(chunk);
                    if (!res?.success) throw new Error(res?.error || 'Write failed.');
                });
                const end = await electronAPI.exportStreamEnd();
                if (!end?.success) throw new Error(end?.error || 'Could not finalize the file.');
                recordMissingMedia(project.id,danglingRefs,missingSources);
                return { saved: true, filePath: end.filePath || large.filePath, missingAssets: danglingRefs.length ? [...danglingRefs] : undefined };
            } catch (largeError) {
                try { await electronAPI.exportStreamAbort(); } catch {  }
                throw largeError;
            }
        }
    }

    const archiveData = await zip.generateAsync({ type: 'uint8array' });
    if (electronAPI?.saveProjectExport) {
        const result = await electronAPI.saveProjectExport(archiveData, filename, options?.overwritePath);

        if (!result?.success) {
            if (result?.canceled) {
                return { saved: false };
            }
            throw new Error(result?.error || 'Failed to save project export.');
        }

        recordMissingMedia(project.id,danglingRefs,missingSources);
        return { saved: true, filePath: result.filePath, missingAssets: danglingRefs.length ? [...danglingRefs] : undefined };
    }

    const blob = new Blob([archiveData], { type: 'application/octet-stream' });
    saveFileAs(blob, filename);
    recordMissingMedia(project.id,danglingRefs,missingSources);
    return { saved: true, missingAssets: danglingRefs.length ? [...danglingRefs] : undefined };
};

export let lastImportRepair: { recovered: string[]; lost: string[] } | null = null;
export let lastImportUnread: string[] = [];

async function toBytes(file: File | Blob | ArrayBuffer | Uint8Array): Promise<Uint8Array> {
    if (file instanceof Uint8Array) return file;
    if (file instanceof ArrayBuffer) return new Uint8Array(file);
    return new Uint8Array(await (file as Blob).arrayBuffer());
}


export async function renamespaceOnCollision(project: VNProject, filePath?: string, opening = false): Promise<void> {
    const incomingTitle = (project.title || '').trim();
    let collision = false, known = false, likely = true;
    try {
        const recents = JSON.parse(localStorage.getItem('flourish:recentProjects') || '[]') as Array<{ id: string; title?: string; filePath?: string }>;
        const hit = recents.find(r => r.id === project.id);
        known = !!hit;
        if (hit?.filePath && filePath && sameFilePath(hit.filePath, filePath)) return;
        const before = openedCopy(filePath, project.id);
        if (before) { project.id = before.id; project.copyOf = before.copyOf; return; }
        if (hit && (hit.title || '').trim() !== incomingTitle) { collision = true; likely = false; }
        else if (hit?.filePath && filePath && !sameFilePath(hit.filePath, filePath)) {
            const exists = (window as any).electronAPI?.projectFileExists;
            if (exists && await exists(hit.filePath)) collision = true;
        }
    } catch {  }
    if (!collision && !known) {
        try {
            const metas = await getAutoSaveMetadata();
            const hit = metas.find(m => m.projectId === project.id && !m.isCheckpoint && !m.isRetained);
            if (hit && (hit.title || '').trim() !== incomingTitle) { collision = true; likely = false; }
        } catch {  }
    }
    if (!collision) return;
    const oldId = project.id, original = playersIdOf(project);
    const sameGame = opening && await askSameGame({ title: project.title || '', likely });
    project.id = newProjectId();
    if (opening) { project.copyOf = { id: original, sameGame }; rememberOpenedCopy(filePath, oldId, project); }
    console.warn(`Imported project id "${oldId}" already belongs to a different local project — re-namespaced to "${project.id}" so neither can overwrite the other.`);
}

const sameFilePath = (a: string, b: string) => a.replace(/\\/g, '/').toLowerCase() === b.replace(/\\/g, '/').toLowerCase();

async function inBatches<T>(items: T[], limit: number, work: (item: T) => Promise<void>): Promise<void> {
    let next = 0;
    const worker = async () => { while (next < items.length) await work(items[next++]); };
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

export const importProject = async (file: File | Blob | ArrayBuffer | Uint8Array | ArchiveSource, onProgress?: (p: MigrationProgress) => void, options: {staged?:boolean; filePath?: string; opening?: boolean} = {}): Promise<{ project: VNProject; manifest?: ExportManifest }> => {
    lastImportRepair = null;
    lastImportUnread = [];

    let archive: ArchiveSource;
    if (isArchiveSource(file)) archive = file;
    else {
        let zip: any;
        try {
            zip = await JSZip.loadAsync(file);
        } catch (err) {
            const repaired = await repairFlourishArchive(await toBytes(file));
            if (!repaired) throw err;
            lastImportRepair = { recovered: repaired.recovered, lost: repaired.lost };
            zip = await JSZip.loadAsync(repaired.archive);
        }
        archive = jszipSource(zip);
    }

    if (!archive.has('project.json')) {
        throw new Error('project.json not found in the zip file.');
    }

    const projectContent = await archive.text('project.json');
    let project: VNProject;
    try {
        project = JSON.parse(projectContent);
    } catch (e) {
        throw new Error('Could not parse project.json. The file may be corrupt.');
    }
    if (!project || typeof project !== 'object' || Array.isArray(project)) {
        throw new Error('The project data in this file is damaged, so it can’t be opened. The file hasn’t been changed.');
    }

    if (migrationService.needsMigration(project)) {
        try {
            const plan = await migrationService.createMigrationPlan(project);
            const result = await migrationService.executeMigration(project, plan);

            if (result.warnings.length > 0) {
                result.warnings.forEach(w => console.warn('[Migration]', w));
            }
            if (result.errors.length > 0) {
                result.errors.forEach(err => console.error('[Migration]', err.message));
            }

            if (!result.success) {
                throw new Error('Project format migration failed. The original archive is unchanged.');
            }
        } catch (migrationError) {
            console.error('[Migration] Unexpected error during migration:', migrationError);
            throw migrationError;
        }
    }

    const ensureCommandIds = (commands: Array<{ id?: string } | null | undefined> | undefined) => {
        for (const cmd of commands || []) {
            if (cmd && (typeof cmd.id !== 'string' || !cmd.id)) {
                cmd.id = `cmd-${Math.random().toString(36).substring(2, 9)}`;
            }
        }
    };
    for (const scene of Object.values(project.scenes || {})) ensureCommandIds((scene as any)?.commands);
    for (const ev of Object.values((project as any).commonEvents || {})) ensureCommandIds((ev as any)?.commands);

    let parsedManifest: ExportManifest | undefined = undefined;
    if (archive.has('manifest.json')) {
        try {
            const manifestContent = await archive.text('manifest.json');
            parsedManifest = JSON.parse(manifestContent);
            if (parsedManifest.schemaVersion && parsedManifest.schemaVersion !== 1) {
                console.warn('Imported project manifest schemaVersion mismatch:', parsedManifest.schemaVersion);
            }
            if (parsedManifest.fetchFailures && parsedManifest.fetchFailures.length > 0) {
                console.warn('Some assets could not be embedded during export:', parsedManifest.fetchFailures);
            }
        } catch (e) {
            console.warn('Failed to parse manifest.json from import:', e);
            parsedManifest = undefined;
        }
    }

    if(!isUsableProjectId(project.id)){console.warn(`Imported project id "${String(project.id)}" can't name a media folder — given a new id.`);project.id=newProjectId();}
    await renamespaceOnCollision(project, options.filePath, options.opening);

    if (!project.images) project.images = {};
    if (!project.fonts) project.fonts = {} as any;
    if (!project.itemCollections) project.itemCollections = {};
    if (!project.scripts) project.scripts = {};
    if (!project.plugins) project.plugins = {};
    if (!project.pluginRegistry) project.pluginRegistry = {};
    if (project.characters) {
        for (const charId in project.characters) {
            const char = project.characters[charId];
            if (!char.layers) char.layers = {};
            if (!char.expressions) char.expressions = {};
        }
    }

    const defaultProj = createInitialProject();
    project.ui = {
        ...defaultProj.ui,
        ...(project.ui || {}),
        dialogueNameFont: { ...defaultProj.ui.dialogueNameFont, ...(project.ui?.dialogueNameFont || {}) },
        dialogueTextFont: { ...defaultProj.ui.dialogueTextFont, ...(project.ui?.dialogueTextFont || {}) },
        choiceTextFont: { ...defaultProj.ui.choiceTextFont, ...(project.ui?.choiceTextFont || {}) },
    };
    
    if (!project.uiScreens) {
        const { screens, specialIds } = createDefaultUIScreens();
        project.uiScreens = screens;
        project.ui = { ...project.ui, ...specialIds };
    }

    if (project.uiScreens) {
        for (const screenId in project.uiScreens) {
            const screen = project.uiScreens[screenId];
            if (!screen.ambientNoise) {
                screen.ambientNoise = { audioId: null, policy: 'continue' };
            }
            
            for (const elementId in screen.elements) {
                const element = screen.elements[elementId];
                if (element.type === UIElementType.CharacterPreview) {
                    const charPreview = element as UICharacterPreviewElement;
                    if (charPreview.expressionId === undefined && charPreview.characterId) {
                        const char = project.characters[charPreview.characterId];
                        if (char) {
                            const firstExprId = Object.keys(char.expressions)[0];
                            charPreview.expressionId = firstExprId;
                        }
                    }
                }
            }
        }
    }

    const unread = new Set<string>();
    const hydrateAsset = makeHydrator(archive, project.id, { ...options, unread });

    type HydrateField = { label: string; get: () => any; set: (v: string) => void };
    const fields: HydrateField[] = [];

    const collections: (keyof VNProject)[] = ['backgrounds', 'images', 'audio', 'videos'];
    const urlKeys = { backgrounds: ['imageUrl', 'videoUrl'], images: ['imageUrl', 'videoUrl'], audio: ['audioUrl'], videos: ['videoUrl'] };
    for (const collectionName of collections) {
        const collection = project[collectionName] as Record<VNID, { id: VNID, name: string, [key: string]: any }>;
        if (!collection) continue;
        const keys = urlKeys[collectionName as keyof typeof urlKeys];
        for (const asset of Object.values(collection)) {
            for (const urlKey of keys) {
                if (typeof asset[urlKey] === 'string') {
                    fields.push({ label: asset.name || asset.id, get: () => asset[urlKey], set: v => { asset[urlKey] = v; } });
                }
            }
        }
    }

    for (const font of Object.values(project.fonts || {}) as any[]) {
        fields.push({ label: `${font.name || font.id} font`, get: () => font.fontUrl, set: v => { font.fontUrl = v; } });
    }

    for (const char of Object.values(project.characters) as VNCharacter[]) {
        forEachCharacterArtField(char, char.id, f => {
            fields.push({ label: f.label, get: f.get, set: f.set });
        });
    }


    const needsWork = (v: any): boolean => typeof v === 'string' && !!v && !v.startsWith('data:') && archive.has(v);
    const total = fields.filter(f => needsWork(f.get())).length;
    let done = 0;
    if (total > 0) onProgress?.({ done: 0, total, bytes: 0, label: '' });

    await inBatches(fields, 4, async (f) => {
        const reference = f.get();
        if (typeof reference !== 'string' || !reference) return;
        const counts = needsWork(reference);
        const hydrated = await hydrateAsset(reference);
        f.set(hydrated);
        if (counts) { done++; onProgress?.({ done, total, bytes: 0, label: f.label }); }
    });
    

    lastImportUnread = [...unread];
    return { project, manifest: parsedManifest };
};
