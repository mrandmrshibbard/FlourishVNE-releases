import type { NavigationTab } from '../components/NavigationTabs';

export const EDITOR_TABS: NavigationTab[] = ['scenes', 'characters', 'ui', 'assets', 'variables', 'commonEvents', 'storyBible', 'systems', 'miniGames', 'settings'];
export const WINDOW_TABS: NavigationTab[] = ['scenes', 'characters', 'ui', 'assets', 'variables', 'commonEvents'];
export const tabKey = (tab: NavigationTab) => String((EDITOR_TABS.indexOf(tab) + 1) % 10);
export function keyboardTab(event: Pick<KeyboardEvent, 'code' | 'key'>): NavigationTab | undefined {
    const key = /^(Digit|Numpad)[0-9]$/.test(event.code) ? event.code.slice(-1) : event.key;
    return /^[0-9]$/.test(key) ? EDITOR_TABS[(Number(key) + 9) % 10] : undefined;
}

export function inGameSectionForPath(path:(string|number)[]):string {
    const [root,field]=path;
    if(root==='textboxThemes')return 'textboxThemes';
    if(root==='customTransitions')return 'sceneTransitions';
    const key=String(field);
    if(key.startsWith('namebox'))return 'nameBox';
    if(key.startsWith('choice'))return 'choiceButtons';
    if(key.startsWith('input'))return 'inputBox';
    if(key.startsWith('phone'))return 'phone';
    if(key.startsWith('history'))return 'history';
    if(key.startsWith('confirm'))return 'confirmDialogs';
    if(key.startsWith('quickMenu'))return 'quickMenu';
    if(key.startsWith('playback')||key==='playerControls')return 'playback';
    return 'dialogueBox';
}
