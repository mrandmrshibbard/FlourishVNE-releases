export type MenuCommand = 'new-project' | 'reload' | 'force-reload';

let editorTakes: ((command: MenuCommand) => void) | null = null;
let newProjectAsked = false;
export const NEW_PROJECT_ASKED = 'flourish-new-project-asked';

export function takeMenuCommands(take: (command: MenuCommand) => void): () => void {
    editorTakes = take;
    return () => { if (editorTakes === take) editorTakes = null; };
}

export function runMenuCommand(command: MenuCommand): void {
    if (editorTakes) { editorTakes(command); return; }
    if (command === 'new-project') askForNewProject();
    else reloadWindow();
}

export function askForNewProject(): void {
    newProjectAsked = true;
    window.dispatchEvent(new Event(NEW_PROJECT_ASKED));
}

export function takeNewProjectRequest(): boolean {
    const asked = newProjectAsked;
    newProjectAsked = false;
    return asked;
}

export function reloadWindow(): void {
    window.location.reload();
}
