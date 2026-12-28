import type { VNID } from '../../types';
import type { VNProject } from '../../types/project';

export interface CopyOf { id: VNID; sameGame: boolean }

export const playersIdOf = (project: Pick<VNProject, 'id' | 'copyOf'>): VNID =>
    project.copyOf?.sameGame && project.copyOf.id ? project.copyOf.id : project.id;

export function projectForPlayers(project: VNProject): VNProject {
    if (!project.copyOf) return project;
    const { copyOf: _copyOf, ...shipped } = project;
    return { ...shipped, id: playersIdOf(project) } as VNProject;
}

export interface CopyQuestionDetails { title: string; likely: boolean }
type Asker = (question: CopyQuestionDetails) => Promise<boolean>;
let asker: Asker | null = null;
export function setCopyAsker(next: Asker): () => void { asker = next; return () => { if (asker === next) asker = null; }; }
export const askSameGame = (question: CopyQuestionDetails): Promise<boolean> => asker ? asker(question) : Promise.resolve(question.likely);

const KEY = 'flourish:openedCopies';
interface OpenedCopy { file: string; fileId: VNID; id: VNID; copyOf: CopyOf }
const fileKey = (path: string) => path.replace(/\\/g, '/').toLowerCase();
function openedCopies(): OpenedCopy[] { try { const list = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(list) ? list : []; } catch { return []; } }
export const openedCopy = (path: string | undefined, fileId: VNID): OpenedCopy | undefined =>
    path ? openedCopies().find(copy => copy.file === fileKey(path) && copy.fileId === fileId) : undefined;
export function rememberOpenedCopy(path: string | undefined, fileId: VNID, project: VNProject): void {
    if (!path || !project.copyOf) return;
    const entry: OpenedCopy = { file: fileKey(path), fileId, id: project.id, copyOf: project.copyOf };
    try { localStorage.setItem(KEY, JSON.stringify([entry, ...openedCopies().filter(copy => copy.file !== entry.file)].slice(0, 30))); } catch {  }
}
