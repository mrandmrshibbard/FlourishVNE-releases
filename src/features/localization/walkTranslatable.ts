import { characterEffectLabel } from '../dialogue-effects/groups';
import { VNID } from '../../types';
import { actionSites } from '../dialogue-actions/actionWalk';
import { UIActionType, type DisplayDialogueAction } from '../../types/shared';
import { characterSites, characterSiteKey } from '../character-actions/sites';
import { validIdentity } from '../player-controls/runtimeIdentity';
import { CommandType } from '../../features/scene/types';
import { translationKey, TranslationGroup, TranslationKey } from './translationKeys';

export interface TextSite {
    textEffectGroups?: import('../dialogue-effects/groups').TextEffectGroups;
    key: TranslationKey;
    value: string;
    where: string;
    group: TranslationGroup;
    owner?: { kind: 'scene' | 'event'; id: string; label: string };
    path: (string | number)[];
}

export type TextVisitor = (site: TextSite) => void;

const COMMAND_TEXT_FIELDS: Partial<Record<string, string[]>> = {
    [CommandType.Dialogue]: ['text'],
    [CommandType.ShowText]: ['text'],
    [CommandType.ShowButton]: ['text'],
    [CommandType.TextInput]: ['prompt', 'placeholder', 'defaultValue'],
    [CommandType.ShowPhoneText]: ['text'],
    [CommandType.PhoneIncomingText]: ['text'],
    [CommandType.PhoneNotify]: ['title', 'text'],
    [CommandType.PhoneGroupEvent]: ['newName', 'text'],
    [CommandType.StartTimer]: ['displayLabel'],
};

const commandGroup = (type: string): TranslationGroup => {
    if (type === CommandType.Choice) return 'Choices';
    if (type === CommandType.CreditRoll) return 'Credits';
    if (typeof type === 'string' && type.startsWith('Phone')) return 'Phone';
    if (type === CommandType.ShowPhoneText) return 'Phone';
    return 'Dialogue';
};

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

export function visitTranslatableText(project: any, visitor: TextVisitor): void {
    const visit: TextVisitor = site => {
        const parent=site.path.slice(0,-1).reduce((v:any,k)=>v?.[k],project);
        const groups=parent?.[site.path.at(-1)==='name'?'nameTextEffectGroups':'textEffectGroups'];
        visitor(groups===undefined?site:{...site,textEffectGroups:groups});
    };
    if (!project) return;
    const encounters = characterSites(project), encounterCounts = new Map<string, number>();
    for (const site of encounters) encounterCounts.set(characterSiteKey(site), (encounterCounts.get(characterSiteKey(site)) ?? 0) + 1);
    for (const site of encounters) {
        const label = site.content.encounter?.interaction?.label;
        if (validIdentity(site.id) && encounterCounts.get(characterSiteKey(site)) === 1 && isText(label)) visit({
            key: translationKey.characterEncounter(site.kind, site.id), value: label, group: 'Interface',
            where: characterEffectLabel(project.characters?.[site.content.characterId]) || 'Character', path: [...site.path, 'encounter', 'interaction', 'label'],
        });
    }
    const dialogues = actionSites(project).filter(site => site.action.type === UIActionType.DisplayDialogue);
    const counts = new Map<string, number>();
    for (const { action } of dialogues) { const id = (action as DisplayDialogueAction).id; counts.set(id, (counts.get(id) ?? 0) + 1); }
    for (const site of dialogues) {
        const a = site.action as DisplayDialogueAction;
        if (!validIdentity(a.id) || counts.get(a.id) !== 1 || !isText(a.text)) continue;
        const [root, id] = site.path, record = project[String(root)]?.[String(id)];
        const owner: TextSite['owner'] = root === 'scenes' || root === 'commonEvents'
            ? { kind: root === 'scenes' ? 'scene' : 'event', id: String(id), label: record?.name || '' } : undefined;
        visit({ key: translationKey.action(a.id), value: a.text, path: [...site.path, 'text'], group: 'Dialogue', owner,
            where: [record?.name || 'Interface', 'Display Dialogue', a.characterSource === 'player' ? "Player's Character" : characterEffectLabel(project.characters?.[a.characterId || '']) || 'Narrator'].join(' · ') });
    }

    const controls = (value: any, path: (string | number)[], scope: string) => {
        (value?.movements ?? []).forEach((m: any, i: number) => { if(isText(m?.name))visit({key:translationKey.part('movement',scope,m.id,'name'),value:m.name,where:'Player controls',group:'Interface',path:[...path,'movements',i,'name']}); });
        (value?.bindings ?? []).forEach((b: any, i: number) => {
            if (isText(b?.name)) visit({ key: translationKey.part('control', scope, b.id, 'name'),
                value: b.name, where: 'Player controls', group: 'Interface', path: [...path, 'bindings', i, 'name'] });
        });
    };
    controls(project.playerControls, ['playerControls'], 'global');
    for (const [id, scene] of Object.entries<any>(project.scenes ?? {})) controls(scene.playerControls, ['scenes', id, 'playerControls'], 'scene:' + id);
    for (const [id, screen] of Object.entries<any>(project.uiScreens ?? {})) controls(screen.playerControls, ['uiScreens', id, 'playerControls'], 'screen:' + id);

    const characterName = (id: VNID | null | undefined): string =>
        (id && characterEffectLabel(project.characters?.[id])) || '';

    const walkFollowUps = (followUps: any[] | undefined, keyBase: (string | number)[],
        basePath: (string | number)[], where: string, owner?: TextSite['owner']) => {
        (followUps || []).forEach((fu: any, fi: number) => {
            if (!isText(fu?.text)) return;
            visit({
                key: translationKey.part(...keyBase, 'fu', fi, 'text'),
                value: fu.text, where, group: 'Phone', owner,
                path: [...basePath, 'followUps', fi, 'text'],
            });
        });
    };
    const walkReplies = (replies: any[] | undefined, keyBase: (string | number)[],
        basePath: (string | number)[], where: string, owner?: TextSite['owner']) => {
        (replies || []).forEach((reply: any, ri: number) => {
            if (!reply?.id) return;
            const replyKey = [...keyBase, 'reply', reply.id];
            if (isText(reply.text)) {
                visit({
                    key: translationKey.part(...replyKey, 'text'),
                    value: reply.text, where, group: 'Phone', owner,
                    path: [...basePath, 'replies', ri, 'text'],
                });
            }
            walkFollowUps(reply.followUps, replyKey, [...basePath, 'replies', ri], where, owner);
        });
    };
    const walkConversation = (conversation: any, keyBase: (string | number)[],
        basePath: (string | number)[], where: string, owner?: TextSite['owner']) => {
        (conversation?.lines || []).forEach((line: any, li: number) => {
            if (!line?.id) return;
            const lineKey = [...keyBase, 'line', line.id];
            if (isText(line.text)) {
                visit({
                    key: translationKey.part(...lineKey, 'text'),
                    value: line.text, where, group: 'Phone', owner,
                    path: [...basePath, 'lines', li, 'text'],
                });
            }
            walkReplies(line.replies, lineKey, [...basePath, 'lines', li], where, owner);
        });
    };

    const walkCommands = (commands: any[] | Record<string, any> | undefined, basePath: (string | number)[], context: string, owner: TextSite['owner']) => {
        const entries: Array<[any, string | number]> = Array.isArray(commands)
            ? commands.map((cmd, index) => [cmd, index])
            : Object.entries(commands || {}).map(([key, cmd]) => [cmd, key]);
        entries.forEach(([cmd, index]) => {
            if (!cmd?.id) return;
            const at = [...basePath, index];
            const speaker = cmd.characterId ? characterName(cmd.characterId) : '';
            const where = speaker ? `${context} · ${speaker}` : context;
            const group = commandGroup(cmd.type);

            for (const field of COMMAND_TEXT_FIELDS[cmd.type] || []) {
                if (isText(cmd[field])) {
                    visit({ key: translationKey.command(cmd.id, field), value: cmd[field], where, group, owner, path: [...at, field] });
                }
            }

            if (cmd.type === CommandType.Choice) {
                (cmd.options || []).forEach((opt: any, oi: number) => {
                    if (!opt?.id || !isText(opt.text)) return;
                    visit({
                        key: translationKey.choiceOption(cmd.id, opt.id),
                        value: opt.text, where: `${context} · choice`, group: 'Choices', owner,
                        path: [...at, 'options', oi, 'text'],
                    });
                });
            }

            if (cmd.type === CommandType.CreditRoll) {
                (cmd.entries || []).forEach((entry: any, ei: number) => {
                    for (const field of ['label', 'value']) {
                        if (!isText(entry?.[field])) continue;
                        visit({
                            key: translationKey.commandEntry(cmd.id, 'credit', ei, field),
                            value: entry[field], where: `${context} · credits`, group: 'Credits', owner,
                            path: [...at, 'entries', ei, field],
                        });
                    }
                });
            }

            for (const listName of ['replies', 'followUps', 'lines']) {
                (cmd[listName] || []).forEach((entry: any, ei: number) => {
                    if (isText(entry?.text)) {
                        visit({
                            key: translationKey.commandEntry(cmd.id, listName, ei, 'text'),
                            value: entry.text, where: `${context} · phone`, group: 'Phone', owner,
                            path: [...at, listName, ei, 'text'],
                        });
                    }
                    walkReplies(entry?.replies, ['cmd', cmd.id, listName, ei], [...at, listName, ei], `${context} · phone`, owner);
                    walkFollowUps(entry?.followUps, ['cmd', cmd.id, listName, ei], [...at, listName, ei], `${context} · phone`, owner);
                });
            }

            if (cmd.conversation?.lines) {
                walkConversation(cmd.conversation, ['cmd', cmd.id, 'convo'], [...at, 'conversation'], `${context} · phone`, owner);
            }
        });
    };

    for (const [sceneId, scene] of Object.entries<any>(project.scenes || {})) {
        walkCommands(scene?.commands, ['scenes', sceneId, 'commands'], `Scene "${scene?.name || sceneId}"`, { kind: 'scene', id: sceneId, label: scene?.name || sceneId });
    }
    for (const [eventId, event] of Object.entries<any>(project.commonEvents || {})) {
        walkCommands(event?.commands, ['commonEvents', eventId, 'commands'], `Event "${event?.name || eventId}"`, { kind: 'event', id: eventId, label: event?.name || eventId });
    }

    for (const [id, character] of Object.entries<any>(project.characters || {})) {
        if (isText(character?.name)) {
            visit({ key: translationKey.character(id), value: character.name, where: 'Character', group: 'Characters', path: ['characters', id, 'name'] });
        }
    }

    for (const [id, item] of Object.entries<any>(project.items || {})) {
        for (const field of ['name', 'description']) {
            if (isText(item?.[field])) {
                visit({ key: translationKey.item(id, field), value: item[field], where: `Item "${item.name || id}"`, group: 'Items', path: ['items', id, field] });
            }
        }
    }
    for (const [id, collection] of Object.entries<any>(project.itemCollections || {})) {
        for (const field of ['name', 'description']) {
            if (isText(collection?.[field])) {
                visit({ key: translationKey.itemCollection(id, field), value: collection[field], where: `Item list "${collection.name || id}"`, group: 'Items', path: ['itemCollections', id, field] });
            }
        }
    }

    const ELEMENT_TEXT_FIELDS = ['text', 'label', 'placeholder', 'emptyText', 'emptySlotText',
        'prevButtonText', 'nextButtonText', 'prevPageText', 'nextPageText', 'useButtonText',
        'randomizeLabel', 'resetLabel', 'noSongText', 'lockedText',
        'slotLabelText', 'autosaveLabel', 'quickSaveLabel', 'storageWarningText', 'eraseTooltip', 'unknownSceneText',
        'otherCategoryLabel', 'viewerCloseHint'];
    for (const [screenId, screen] of Object.entries<any>(project.uiScreens || {})) {
        const where = `Screen "${screen?.name || screenId}"`;
        for (const [elementId, element] of Object.entries<any>(screen?.elements || {})) {
            for (const field of ELEMENT_TEXT_FIELDS) {
                if (isText(element?.[field])) {
                    visit({ key: translationKey.screenElement(screenId, elementId, field), value: element[field], where, group: 'Screens', path: ['uiScreens', screenId, 'elements', elementId, field] });
                }
            }
            (element?.options || []).forEach((opt: any, oi: number) => {
                if (!opt?.id || !isText(opt.label)) return;
                visit({ key: translationKey.dropdownOption(screenId, elementId, opt.id), value: opt.label, where, group: 'Screens', path: ['uiScreens', screenId, 'elements', elementId, 'options', oi, 'label'] });
            });
            (element?.slotDesign?.parts || []).forEach((part: any, pi: number) => {
                if (!part?.id || !isText(part.text)) return;
                visit({ key: translationKey.slotDesignPart(screenId, elementId, part.id, 'text'), value: part.text, where, group: 'Screens', path: ['uiScreens', screenId, 'elements', elementId, 'slotDesign', 'parts', pi, 'text'] });
            });
            (element?.categories || []).forEach((cat: any, ci: number) => {
                if (!cat?.layerId || !isText(cat.label)) return;
                visit({ key: translationKey.customizerCategory(screenId, elementId, cat.layerId), value: cat.label, where, group: 'Screens', path: ['uiScreens', screenId, 'elements', elementId, 'categories', ci, 'label'] });
            });
        }
    }

    for (const [id, entry] of Object.entries<any>(project.chapters?.entries || {})) {
        const where = `Chapter "${entry?.name || id}"`;
        if (isText(entry?.name)) visit({ key: translationKey.chapter(id, 'name'), value: entry.name, where, group: 'Chapters', path: ['chapters', 'entries', id, 'name'] });
        if (isText(entry?.description)) visit({ key: translationKey.chapter(id, 'description'), value: entry.description, where, group: 'Chapters', path: ['chapters', 'entries', id, 'description'] });
    }
    for (const [id, entry] of Object.entries<any>(project.cgGallery?.entries || {})) {
        if (isText(entry?.name)) visit({ key: translationKey.galleryEntry('cg', id, 'name'), value: entry.name, where: `CG "${entry?.name || id}"`, group: 'Galleries', path: ['cgGallery', 'entries', id, 'name'] });
    }
    for (const [id, entry] of Object.entries<any>(project.musicGallery?.entries || {})) {
        const where = `Song "${entry?.name || id}"`;
        if (isText(entry?.name)) visit({ key: translationKey.galleryEntry('music', id, 'name'), value: entry.name, where, group: 'Galleries', path: ['musicGallery', 'entries', id, 'name'] });
        if (isText(entry?.artist)) visit({ key: translationKey.galleryEntry('music', id, 'artist'), value: entry.artist, where, group: 'Galleries', path: ['musicGallery', 'entries', id, 'artist'] });
    }

    for (const [id, entry] of Object.entries<any>(project.glossary?.entries || {})) {
        for (const field of ['term', 'title', 'description', 'extra']) {
            if (isText(entry?.[field])) {
                visit({ key: translationKey.glossary(id, field), value: entry[field], where: `Glossary "${entry.term || id}"`, group: 'Glossary', path: ['glossary', 'entries', id, field] });
            }
        }
        (entry?.alternatives || []).forEach((alt: string, ai: number) => {
            if (!isText(alt)) return;
            visit({ key: translationKey.glossaryAlternative(id, ai), value: alt, where: `Glossary "${entry.term || id}"`, group: 'Glossary', path: ['glossary', 'entries', id, 'alternatives', ai] });
        });
    }

    for (const [mapId, map] of Object.entries<any>(project.maps || {})) {
        if (isText(map?.confirmText)) {
            visit({ key: translationKey.map(mapId, 'confirmText'), value: map.confirmText, where: `Map "${map.name || mapId}"`, group: 'Map', path: ['maps', mapId, 'confirmText'] });
        }
        for(const field of ['travelLabel','cancelLabel'])if(isText(map?.[field]))visit({key:translationKey.map(mapId,field),value:map[field],where:'Map controls',group:'Map',path:['maps',mapId,field]});
        (map?.locations || []).forEach((loc: any, li: number) => {
            if (!loc?.id) return;
            for (const field of ['name', 'label', 'lockedLabel']) {
                if (isText(loc?.[field])) {
                    visit({ key: translationKey.mapLocation(mapId, loc.id, field), value: loc[field], where: `Map "${map.name || mapId}"`, group: 'Map', path: ['maps', mapId, 'locations', li, field] });
                }
            }
        });
    }

    for (const [gameId, game] of Object.entries<any>(project.miniGames || {})) {
        const where = `Mini-game "${game?.name || gameId}"`;
        for (const field of ['title', 'instructions', 'introText', 'skipLabel']) {
            if (isText(game?.[field])) {
                visit({ key: translationKey.miniGame(gameId, field), value: game[field], where, group: 'Mini-games', path: ['miniGames', gameId, field] });
            }
        }
        for (const msg of ['winMessage', 'failMessage']) {
            if (isText(game?.[msg]?.text)) {
                visit({ key: translationKey.miniGamePart(gameId, msg, 'text'), value: game[msg].text, where, group: 'Mini-games', path: ['miniGames', gameId, msg, 'text'] });
            }
        }
        (game?.stages || []).forEach((stage: any, si: number) => {
            if (!stage?.id) return;
            const stagePath = ['miniGames', gameId, 'stages', si];
            for (const field of ['instructions', 'hintLabel', 'icon', 'clue', 'hitLabel', 'standLabel', 'dealerLabel', 'youLabel', 'rollLabel', 'opponentLabel', 'turnLabel']) {
                if (isText(stage[field])) {
                    visit({ key: translationKey.miniGameStage(gameId, stage.id, field), value: stage[field], where, group: 'Mini-games', path: [...stagePath, field] });
                }
            }
            for (const msg of ['hitFeedback', 'missFeedback']) {
                if (isText(stage[msg]?.text)) {
                    visit({ key: translationKey.miniGamePart(gameId, 'stage', stage.id, msg, 'text'), value: stage[msg].text, where, group: 'Mini-games', path: [...stagePath, msg, 'text'] });
                }
            }
            if (isText(stage.cutscene?.text)) {
                visit({ key: translationKey.miniGamePart(gameId, 'stage', stage.id, 'cutscene', 'text'), value: stage.cutscene.text, where, group: 'Mini-games', path: [...stagePath, 'cutscene', 'text'] });
            }
            (stage.prompts || []).forEach((prompt: any, pi: number) => {
                if (!prompt?.id) return;
                if (isText(prompt.label)) {
                    visit({ key: translationKey.miniGamePart(gameId, 'stage', stage.id, 'prompt', prompt.id, 'label'), value: prompt.label, where, group: 'Mini-games', path: [...stagePath, 'prompts', pi, 'label'] });
                }
                for (const msg of ['hitFeedback', 'missFeedback']) {
                    if (isText(prompt[msg]?.text)) {
                        visit({ key: translationKey.miniGamePart(gameId, 'stage', stage.id, 'prompt', prompt.id, msg, 'text'), value: prompt[msg].text, where, group: 'Mini-games', path: [...stagePath, 'prompts', pi, msg, 'text'] });
                    }
                }
            });
            (stage.faces || []).forEach((face: any, fi: number) => {
                if (!face?.id) return;
                for (const field of ['label', 'pairLabel']) {
                    if (!isText(face[field])) continue;
                    visit({ key: translationKey.miniGamePart(gameId, 'stage', stage.id, 'face', face.id, field), value: face[field], where, group: 'Mini-games', path: [...stagePath, 'faces', fi, field] });
                }
            });
            if (stage.showFindList) (stage.hotspots || []).forEach((spot: any, hi: number) => {
                if (!spot?.id || !isText(spot.name)) return;
                visit({ key: translationKey.miniGamePart(gameId, 'stage', stage.id, 'spot', spot.id, 'name'), value: spot.name, where, group: 'Mini-games', path: [...stagePath, 'hotspots', hi, 'name'] });
            });
            (stage.questions || []).forEach((q: any, qi: number) => {
                if (!q?.id) return;
                if (isText(q.text)) visit({ key: translationKey.miniGamePart(gameId, 'stage', stage.id, 'q', q.id, 'text'), value: q.text, where, group: 'Mini-games', path: [...stagePath, 'questions', qi, 'text'] });
                (q.answers || []).forEach((a: any, ai: number) => {
                    if (a?.id && isText(a.text)) visit({ key: translationKey.miniGamePart(gameId, 'stage', stage.id, 'q', q.id, 'a', a.id), value: a.text, where, group: 'Mini-games', path: [...stagePath, 'questions', qi, 'answers', ai, 'text'] });
                });
            });
            (stage.palettes || []).forEach((pal: any, pj: number) => {
                if (!pal?.id || !isText(pal.name)) return;
                visit({ key: translationKey.miniGamePart(gameId, 'stage', stage.id, 'palette', pal.id, 'name'), value: pal.name, where, group: 'Mini-games', path: [...stagePath, 'palettes', pj, 'name'] });
            });
            (stage.coloring?.palettes || []).forEach((pal: any, pj: number) => {
                if (!pal?.id || !isText(pal.name)) return;
                visit({ key: translationKey.miniGamePart(gameId, 'stage', stage.id, 'palette', pal.id, 'name'), value: pal.name, where, group: 'Mini-games', path: [...stagePath, 'coloring', 'palettes', pj, 'name'] });
            });
        });
    }

    (project.artPalettes || []).forEach((pal: any, pi: number) => {
        if (!pal?.id || !isText(pal.name)) return;
        visit({ key: translationKey.artPalette(pal.id, 'name'), value: pal.name, where: 'Art palette', group: 'Mini-games', path: ['artPalettes', pi, 'name'] });
    });

    const ui: any = project.ui || {};

    const logoText=project.buildOptions?.companyLogo?.continueText;
    if(isText(logoText))visit({key:translationKey.ui('companyLogo','continueText'),value:logoText,where:'Company logo',group:'Interface',path:['buildOptions','companyLogo','continueText']});

    for(const field of ['savePageLabel','historyCountLabel','inputConfirmLabel','galleryCloseLabel','galleryPreviousLabel','galleryNextLabel','galleryCloseHint','timerPrefix','quickSavedLabel','quickSaveFailedLabel','quickLoadEmptyLabel','saveBlockedLabel','keyboardDoneLabel']) {
        if(isText(ui.playerControls?.[field]))visit({key:translationKey.ui('playerControls',field),value:ui.playerControls[field],where:'Player labels and controls',group:'Interface',path:['ui','playerControls',field]});
    }
    const UI_TEXT_FIELDS: Array<[field: string, where: string]> = [
        ['historyTitle', 'History log'],
        ['historyCloseLabel', 'History log'],
        ['historyEmptyText', 'History log'],
        ['historyChoiceCaption', 'History log'],
        ['historyInputCaption', 'History log'],
        ['inputSubmitLabel', 'Text input'],
        ['playbackSkipHint', 'Playback'],
    ];
    for (const [field, where] of UI_TEXT_FIELDS) {
        if (isText(ui[field])) {
            visit({ key: translationKey.ui(field), value: ui[field], where, group: 'Interface', path: ['ui', field] });
        }
    }
    for (const field of ['quitTitle', 'quitMessage', 'quitConfirmLabel', 'quitCancelLabel',
        'newGameTitle', 'newGameMessage', 'newGameConfirmLabel', 'newGameCancelLabel',
        'eraseSaveTitle', 'eraseSaveMessage', 'eraseSaveConfirmLabel', 'eraseSaveCancelLabel']) {
        if (isText(ui.confirmDialogs?.[field])) {
            visit({ key: translationKey.ui('confirmDialogs', field), value: ui.confirmDialogs[field], where: 'Confirm dialog', group: 'Interface', path: ['ui', 'confirmDialogs', field] });
        }
    }
    for (const [btnKey, cfg] of Object.entries<any>(ui.quickMenuButtons || {})) {
        if (isText(cfg?.label)) {
            visit({ key: translationKey.ui('quickMenu', btnKey, 'label'), value: cfg.label, where: 'Quick menu', group: 'Interface', path: ['ui', 'quickMenuButtons', btnKey, 'label'] });
        }
        if (isText(cfg?.tooltip)) {
            visit({ key: translationKey.ui('quickMenu', btnKey, 'tooltip'), value: cfg.tooltip, where: 'Quick menu', group: 'Interface', path: ['ui', 'quickMenuButtons', btnKey, 'tooltip'] });
        }
    }
    for (const field of ['miniGameStepLabel', 'miniGameTapToStart', 'miniGameTapToContinue',
        'miniGameQtePrompt', 'miniGameHoldText', 'miniGameMashText', 'miniGameRetryText', 'miniGameRestartText', 'miniGameUnavailableText']) {
        if (isText(ui[field])) {
            visit({ key: translationKey.ui(field), value: ui[field], where: 'Mini-game chrome', group: 'Mini-games', path: ['ui', field] });
        }
    }
    for (const field of ['mapZoomInLabel', 'mapZoomOutLabel', 'mapZoomResetLabel']) {
        if (isText(ui[field])) {
            visit({ key: translationKey.ui(field), value: ui[field], where: 'Map controls', group: 'Map', path: ['ui', field] });
        }
    }
    (ui.quickMenuCustomButtons || []).forEach((btn: any, bi: number) => {
        if (!btn?.id || !isText(btn.label)) return;
        visit({ key: translationKey.ui('quickMenuCustom', btn.id, 'label'), value: btn.label, where: 'Quick menu', group: 'Interface', path: ['ui', 'quickMenuCustomButtons', bi, 'label'] });
    });

    const UI_PHONE_TEXT_FIELDS = ['phoneClockText', 'phoneHeaderText', 'phoneBadgeLabel',
        'phoneCallAcceptLabel', 'phoneCallDeclineLabel', 'phoneCallEndLabel', 'phoneCallDialingText',
        'phoneSettingsHeader', 'phoneSettingsWallpaperLabel',
        'phoneMapHeader', 'phoneMapTravelLockedText',
        'phoneGalleryHeader', 'phoneGalleryPhotosLabel', 'phoneGalleryCGLabel', 'phoneGalleryEmptyText',
        'phoneMessagesHeader', 'phoneMessagesEmptyText', 'phoneMessagesNewHint',
        'phoneContactsHeader', 'phoneContactCallLabel', 'phoneContactMessageLabel',
        'phoneHistoryHeader',
        'phoneIncomingCallText', 'phoneUnknownNameLabel', 'phoneMissedCallLabel',
        'phoneUnknownCallerLabel', 'phoneNewMessageTooltip', 'phoneNotificationsHeader',
        'phoneCallsHeader', 'phoneNoRecentCallsText', 'phoneCallStatusMissed',
        'phoneCallStatusAccepted', 'phoneCallStatusDeclined', 'phoneNoContactsText',
        'phonePhotoPreviewLabel', 'phoneCallEndedLabel', 'phoneNoActiveCallText',
        'phoneDefaultWallpaperLabel', 'phoneHomeTooltip', 'phoneBackTooltip',
        'phoneGroupJoinedText', 'phoneGroupLeftText', 'phoneGroupRenamedText', 'phoneGroupYouLabel'];
    for (const field of UI_PHONE_TEXT_FIELDS) {
        if (isText(ui[field])) {
            visit({ key: translationKey.ui(field), value: ui[field], where: 'Phone', group: 'Phone', path: ['ui', field] });
        }
    }
    (ui.phoneButtons || []).forEach((btn: any, bi: number) => {
        if (!btn?.id || !isText(btn.label)) return;
        visit({ key: translationKey.ui('phoneButton', btn.id, 'label'), value: btn.label, where: 'Phone button', group: 'Phone', path: ['ui', 'phoneButtons', bi, 'label'] });
    });
    (ui.phoneWallpapers || []).forEach((wp: any, wi: number) => {
        if (!wp?.id || !isText(wp.name)) return;
        visit({ key: translationKey.ui('phoneWallpaper', wp.id, 'name'), value: wp.name, where: 'Phone wallpaper', group: 'Phone', path: ['ui', 'phoneWallpapers', wi, 'name'] });
    });
    (ui.phoneHomeWidgets || []).forEach((widget: any, wi: number) => {
        if (!widget?.id || !isText(widget.text)) return;
        visit({ key: translationKey.ui('phoneWidget', widget.id, 'text'), value: widget.text, where: 'Phone home screen', group: 'Phone', path: ['ui', 'phoneHomeWidgets', wi, 'text'] });
    });
    (ui.phoneContacts || []).forEach((contact: any, ci: number) => {
        if (!contact?.id) return;
        const where = `Phone contact "${contact.displayName || characterName(contact.characterId) || contact.id}"`;
        for (const field of ['displayName', 'statusText']) {
            if (isText(contact[field])) {
                visit({ key: translationKey.ui('phoneContact', contact.id, field), value: contact[field], where, group: 'Phone', path: ['ui', 'phoneContacts', ci, field] });
            }
        }
        if (contact.callConversation?.lines) {
            walkConversation(contact.callConversation, ['ui', 'phoneContact', contact.id, 'call'], ['ui', 'phoneContacts', ci, 'callConversation'], where);
        }
        for (const listName of ['callConversations', 'textConversations']) {
            (contact[listName] || []).forEach((entry: any, ei: number) => {
                if (!entry?.id || !entry.conversation?.lines) return;
                walkConversation(entry.conversation, ['ui', 'phoneConvo', entry.id], ['ui', 'phoneContacts', ci, listName, ei, 'conversation'], where);
            });
        }
    });
    (ui.phoneGroups || []).forEach((group: any, gi: number) => {
        if (!group?.id) return;
        const where = `Phone group chat "${group.name || group.id}"`;
        if (isText(group.name)) {
            visit({ key: translationKey.ui('phoneGroup', group.id, 'name'), value: group.name, where, group: 'Phone', path: ['ui', 'phoneGroups', gi, 'name'] });
        }
        (group.textConversations || []).forEach((entry: any, ei: number) => {
            if (!entry?.id || !entry.conversation?.lines) return;
            walkConversation(entry.conversation, ['ui', 'phoneConvo', entry.id], ['ui', 'phoneGroups', gi, 'textConversations', ei, 'conversation'], where);
        });
    });

    for (const [varId, variable] of Object.entries<any>(project.variables || {})) {
        const where = `Variable "${variable?.name || varId}"`;
        for (const field of ['trueLabel', 'falseLabel']) {
            if (isText(variable?.[field])) {
                visit({ key: translationKey.variable(varId, field), value: variable[field], where, group: 'Variables', path: ['variables', varId, field] });
            }
        }
        (variable?.bands || []).forEach((band: any, bi: number) => {
            if (!band?.id || !isText(band.name)) return;
            visit({ key: translationKey.variable(varId, 'band', band.id, 'name'), value: band.name, where, group: 'Variables', path: ['variables', varId, 'bands', bi, 'name'] });
        });
    }
}

export function collectTranslatableText(project: any): TextSite[] {
    const sites: TextSite[] = [];
    visitTranslatableText(project, site => sites.push(site));
    return sites;
}

export function setIn<T>(root: T, path: (string | number)[], value: unknown): T {
    if (path.length === 0) return value as T;
    const [head, ...rest] = path;
    const node: any = root;
    if (node == null) return root;
    const child = setIn(node[head as any], rest, value);
    if (child === node[head as any]) return root;
    if (Array.isArray(node)) {
        const copy = node.slice();
        copy[head as number] = child;
        return copy as unknown as T;
    }
    return { ...node, [head]: child };
}
