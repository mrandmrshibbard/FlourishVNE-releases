import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface HowDoIItem { key: string; guide?: string }

export const HOW_DO_I_ITEMS: Record<string, HowDoIItem[]> = {
    scenes: [
        { key: 'writeFast', guide: 'guide-fast-writing.html' },
        { key: 'choice' },
        { key: 'testMiddle', guide: 'guide-test-play-tools.html' },
        { key: 'importScript', guide: 'guide-script-import.html' },
    ],
    characters: [
        { key: 'expressions', guide: 'character-poses-and-expressions.html' },
        { key: 'poses', guide: 'character-poses-and-expressions.html' },
        { key: 'wander', guide: 'guide-movement-per-pose.html' },
    ],
    variables: [
        { key: 'meter' },
        { key: 'checkLater' },
        { key: 'byItself', guide: 'how-do-i.html' },
    ],
    ui: [
        { key: 'button' },
        { key: 'showScreen' },
        { key: 'showValue' },
    ],
    general: [
        { key: 'rename', guide: 'guide-find-and-replace.html' },
        { key: 'olderVersion', guide: 'guide-version-history.html' },
        { key: 'wordCount', guide: 'guide-word-count.html' },
    ],
};

const EN: Record<string, [string, string]> = {
    'scenes.writeFast': ['Write lines quickly', 'Click the “Type a line…” box under the commands. Type Mia: Hello! and press Enter. A line without a name is the narrator’s. You can paste many lines at once.'],
    'scenes.choice': ['Make a choice change the story', 'Add a Choice. In each answer’s Actions, set a variable, for example Route to Mia. Later, add a Branch and set its If part to check Route.'],
    'scenes.testMiddle': ['Test from the middle of a scene', 'Point at a command and click its ▶ to test from there. While testing, the buttons at the top left show your variables and let you jump to any scene.'],
    'scenes.importScript': ['Bring in a script I wrote', 'Click Script ▾ in the Scenes panel, then Import a script…. Paste it, or open a Word, .txt or .md file. You see what it makes before anything is added.'],
    'characters.expressions': ['Give a character expressions', 'Add a layer for each part that changes (Eyes, Mouth…) and put its pictures in it. Then make expressions that pick one picture from each layer.'],
    'characters.poses': ['Add another pose', 'Add a pose (for example Side) and give it its own pictures. A pose can have its own layers, expressions and animations too. Switch to it in a scene with Change Pose.'],
    'characters.wander': ['Make a character walk around', 'Show the character in a scene. In the scene’s Player controls, click Wander on its own (or Move with keys), then pick its animations under While it moves.'],
    'variables.meter': ['Make an affection meter', 'Add a Number variable called Affection. In a choice’s answer, add Set Variable: Add 1 to Affection. To show it, add Show Text with {Affection}.'],
    'variables.checkLater': ['Check a variable later', 'Add a Branch and give its If part a condition, such as Affection is at least 5. What’s inside runs only then. Click + Otherwise for what happens if not.'],
    'variables.byItself': ['Make a number change by itself', 'Add a Start Timer command. Pick the number variable, how often it changes (Tick every) and by how much (Change by each tick).'],
    'ui.button': ['Make a button do something', 'Select the button on the screen. In its Logic section, pick a Primary Action, such as Start New Game or Go To Screen.'],
    'ui.showScreen': ['Show a screen during the story', 'Add a Show Screen command in a scene and pick the screen. The screen’s While it’s open setting decides whether the story waits.'],
    'ui.showValue': ['Show a variable on a screen', 'Add a Text element and type the variable’s name in curly brackets, like {Gold}. It shows the value while the game plays.'],
    'general.rename': ['Rename a word everywhere', 'Click Find in project, then Replace…. Type the old and new words, untick any place to keep, and click Replace ticked. One Undo puts it all back.'],
    'general.olderVersion': ['Go back to an older version', 'Open Tools → History. Flourish keeps a version at each save. Restore one, or save it as a copy.'],
    'general.wordCount': ['See how long my story is', 'Open Tools → Word count for the words, lines and reading time, by scene and by speaker.'],
};

export function HowDoIButton({ tab }: { tab: string }) {
    const { t } = useTranslation('ui');
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    const openDocs: ((page: string) => Promise<unknown>) | undefined = (window as any).electronAPI?.openDocs;
    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); setOpen(false); } };
        const onDown = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
        window.addEventListener('keydown', onKey);
        window.addEventListener('mousedown', onDown);
        return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('mousedown', onDown); };
    }, [open]);
    const groups: [string, HowDoIItem[]][] = HOW_DO_I_ITEMS[tab] ? [[tab, HOW_DO_I_ITEMS[tab]], ['general', HOW_DO_I_ITEMS.general]] : [['general', HOW_DO_I_ITEMS.general]];
    const text = (id: string, part: 'q' | 'a') => t(`howDoI.${id}.${part}`, EN[id]?.[part === 'q' ? 0 : 1] ?? id);
    return <div ref={box} className="relative">
        <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} data-testid="how-do-i-button">💡 {t('howDoI.button', 'How do I…?')}</button>
        {open && <div role="dialog" aria-label={t('howDoI.button', 'How do I…?')} data-testid="how-do-i"
            className="absolute left-0 top-full mt-1 z-[1000] w-[380px] max-w-[90vw] max-h-[70vh] overflow-y-auto rounded-lg border border-[var(--border-default)] bg-[var(--bg-secondary)] shadow-2xl p-2">
            {groups.map(([group, items], gi) => <div key={group} className={gi ? 'mt-2 pt-2 border-t border-[var(--border-subtle)]' : ''}>
                {items.map(item => {
                    const id = `${group}.${item.key}`;
                    return <details key={id} className="rounded-md px-2 py-1 hover:bg-[var(--bg-primary)]" data-testid="how-do-i-item">
                        <summary className="cursor-pointer text-sm font-medium">{text(id, 'q')}</summary>
                        <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">{text(id, 'a')}</p>
                        {item.guide && openDocs && <button type="button" className="mt-1 mb-1 text-xs text-[var(--accent-cyan)] hover:underline" onClick={() => { void openDocs(item.guide!); }} data-testid="how-do-i-guide">
                            {t('howDoI.openGuide', 'Open the guide')} →
                        </button>}
                    </details>;
                })}
            </div>)}
            {openDocs && <div className="mt-2 pt-2 border-t border-[var(--border-subtle)] px-2">
                <button type="button" className="text-xs text-[var(--accent-cyan)] hover:underline" onClick={() => { void openDocs('how-do-i.html'); }}>{t('howDoI.allRecipes', 'All “How do I…?” recipes')} →</button>
            </div>}
        </div>}
    </div>;
}

export default HowDoIButton;
