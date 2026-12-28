import type { VNProject } from '../../types/project';
import type { VNCharacter } from '../character/types';
import { groupTagMatcher } from '../dialogue-effects/groups';
import { assetValues } from '../../utils/assetFolders';

export const norm = (s: string) => s.replace(/[’‘ʼ]/g, "'").trim().replace(/\s+/g, ' ').toLowerCase();
export const plainName = (name?: string) => (name ?? '').replace(groupTagMatcher(), '').replace(/\[/g, '(').replace(/\]/g, ')').replace(/\s+/g, ' ').trim() || '?';
export const soundName = (name: string) => name.replace(/\.(ogg|mp3|wav|m4a|flac|opus)$/i, '');

type Named = { id: string; name?: string };
export interface NameBook { label: (id?: string | null) => string; find: (name: string) => string | undefined; labels: () => string[] }

export function nameBook(items: Named[], write: (name?: string) => string = plainName): NameBook {
    const labels = new Map<string, string>(), byLabel = new Map<string, string>(), byName = new Map<string, string>();
    const take = (id: string, label: string) => { labels.set(id, label); byLabel.set(norm(label), id); };
    for (const it of items) {
        if (it.name && !byName.has(norm(it.name))) byName.set(norm(it.name), it.id);
        const label = write(it.name);
        if (!byLabel.has(norm(label))) take(it.id, label);
    }
    for (const it of items) if (!labels.has(it.id)) {
        let n = 2;
        while (byLabel.has(norm(`${write(it.name)} (${n})`))) n++;
        take(it.id, `${write(it.name)} (${n})`);
    }
    return {
        label: id => (id && labels.get(id)) || '',
        find: name => byLabel.get(norm(name)) ?? byName.get(norm(name)) ?? (name.trim() ? byLabel.get(norm(write(name))) : undefined),
        labels: () => [...labels.values()],
    };
}

export interface ProjectBooks { characters: NameBook; scenes: NameBook; variables: NameBook; pictures: NameBook; sounds: NameBook; faces: (c?: VNCharacter) => NameBook }
const named = (list: unknown): Named[] => Object.values((list ?? {}) as Record<string, Named>).filter(Boolean);

export function projectBooks(project: VNProject): ProjectBooks {
    const faces = new Map<VNCharacter | undefined, NameBook>();
    return {
        characters: characterBook(project.characters), scenes: nameBook(named(project.scenes)), variables: nameBook(named(project.variables)),
        pictures: nameBook([project.backgrounds, project.images, project.videos].flatMap(list => assetValues(list as Record<string, Named>))),
        sounds: nameBook(assetValues(project.audio as unknown as Record<string, Named>), name => plainName(soundName(name ?? ''))),
        faces: c => { let book = faces.get(c); if (!book) faces.set(c, book = nameBook(named(c?.expressions))); return book; },
    };
}

export function characterBook(characters: VNProject['characters'] | undefined): NameBook {
    if (!characters) return nameBook([]);
    const kept = books.get(characters);
    if (kept) {
        let i = 0, same = true;
        for (const key in characters) { const c = characters[key]; if (c && !(kept.items[i]?.id === c.id && kept.items[i++].name === c.name)) { same = false; break; } }
        if (same && i === kept.items.length) return kept.book;
    }
    const items = named(characters);
    const book = nameBook(items);
    books.set(characters, { items: items.map(c => ({ id: c.id, name: c.name })), book });
    return book;
}
const books = new WeakMap<object, { items: Named[]; book: NameBook }>();

export const NARRATOR_WORDS = new Set(['narrator', 'narration', 'narrador', 'narradora', 'erzähler', 'erzählerin', 'narrateur', 'narratrice',
    'narratore', 'рассказчик', 'оповідач', 'ナレーター', 'ナレーション', '旁白', '旁白者']);
export const PLAYER_WORDS = new Set(["player's character", 'player character', 'spielerfigur', 'figur des spielers', 'personaje del jugador', 'personnage du joueur',
    'personaggio del giocatore', 'プレイヤーのキャラクター', 'personagem do jogador', 'персонаж игрока', 'персонаж гравця', '玩家角色']);
export const CHOICE_WORDS = new Set(['choice picked', 'gewählte antwort', 'opción elegida', 'choix fait', 'scelta fatta', '選んだ選択肢', 'escolha feita',
    'сделанный выбор', 'зроблений вибір', '所选选项', '所選選項']);
export const ELSE_IF_WORDS = ['otherwise if', 'else if', 'elseif', 'sonst wenn', 'si no, si', 'sinon si', 'altrimenti se', 'それ以外でもし', 'senão se', 'иначе если', 'інакше якщо', '否则如果', '否則如果'];
export const ELSE_WORDS = new Set(['otherwise', 'else', 'sonst', 'si no', 'sinon', 'altrimenti', 'それ以外', 'senão', 'иначе', 'інакше', '否则', '否則']);
export const END_IF_WORDS = new Set(['end if', 'endif', 'ende wenn', 'fin si', 'fine se', 'もし終わり', 'fim se', 'конец если', 'кінець якщо', '结束如果', '結束如果']);

export const isPlayerName = (name: string) => PLAYER_WORDS.has(norm(name.replace(/[⟨⟩]/g, '')));
