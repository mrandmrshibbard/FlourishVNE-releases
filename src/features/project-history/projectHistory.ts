import type { VNProject } from '../../types/project';
import { diffProjects } from '../../utils/projectDiff';

export interface VersionSummary {
    cats: Record<string, { added: number; changed: number; removed: number }>;
    settings?: boolean;
    first?: boolean;
}

export function summarizeChange(prev: VNProject | null, next: VNProject): VersionSummary {
    if (!prev) return { cats: {}, first: true };
    const cats: VersionSummary['cats'] = {};
    for (const c of diffProjects(prev, next).categories) {
        const { new: added, changed, yoursOnly: removed } = c.counts;
        if (added || changed || removed) cats[c.key] = { added, changed, removed };
    }
    const settings = !Object.keys(cats).length && JSON.stringify(prev) !== JSON.stringify(next);
    return settings ? { cats, settings } : { cats };
}

const lastKept = new Map<string, VNProject>();
const api = () => (typeof window !== 'undefined' ? (window as any).electronAPI : undefined);

export async function recordSavedVersion(project: VNProject): Promise<void> {
    const a = api();
    if (!a?.projectVersionsRecord) return;
    try {
        let prev = lastKept.get(project.id) ?? null;
        if (!prev) {
            const listed = await a.projectVersionsList(project.id);
            const latest = listed?.versions?.[0];
            if (latest) { const read = await a.projectVersionsRead(project.id, latest.id); if (read?.success) prev = JSON.parse(read.json); }
        }
        const result = await a.projectVersionsRecord(project.id, JSON.stringify(project), project.title ?? '', summarizeChange(prev, project));
        if (result?.success) lastKept.set(project.id, project);
    } catch {  }
}
