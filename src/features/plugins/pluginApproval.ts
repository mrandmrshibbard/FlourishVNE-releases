import { sha256Hex } from '../../utils/sha256';
import { getAutoSaveMetadata } from '../../utils/storage';
import type { VNProject } from '../../types/project';
import type { VNPlugin } from '../../types/plugins';

const APPROVED = 'flourish:approvedPlugins';
const KNOWN_PROJECTS = 'flourish:pluginApprovalKnownProjects';

function readList(key: string): string[] | null {
    try {
        const value = JSON.parse(localStorage.getItem(key) || 'null');
        return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : null;
    } catch { return null; }
}
function writeList(key: string, list: string[]): void {
    try { localStorage.setItem(key, JSON.stringify(list)); } catch {  }
}

const sessionApprovals = new Set<string>();
const fingerprints = new Map<string, string>();
export function pluginFingerprint(source: string): string {
    let fingerprint = fingerprints.get(source);
    if (!fingerprint) {
        if (fingerprints.size > 50) fingerprints.clear();
        fingerprint = sha256Hex(source);
        fingerprints.set(source, fingerprint);
    }
    return fingerprint;
}

export function isPluginApproved(source: string): boolean {
    const fingerprint = pluginFingerprint(String(source ?? ''));
    return sessionApprovals.has(fingerprint) || (readList(APPROVED) || []).includes(fingerprint);
}

export function approvePlugin(source: string): void {
    const fingerprint = pluginFingerprint(String(source ?? ''));
    sessionApprovals.add(fingerprint);
    const list = readList(APPROVED) || [];
    if (!list.includes(fingerprint)) writeList(APPROVED, [...list, fingerprint]);
}

export function mayRunPlugin(project: VNProject, plugin: VNPlugin): boolean {
    if (isPluginApproved(plugin.source)) return true;
    const known = readList(KNOWN_PROJECTS);
    if (!known?.includes(project.id)) return false;
    for (const each of Object.values(project.plugins || {})) approvePlugin(each.source);
    writeList(KNOWN_PROJECTS, known.filter(id => id !== project.id));
    return true;
}

export interface PluginApprovalGate {
    mayRun: (project: VNProject, plugin: VNPlugin) => boolean;
    isApproved: (source: string) => boolean;
    approve: (source: string) => void;
}
export const pluginApprovalGate: PluginApprovalGate = { mayRun: mayRunPlugin, isApproved: isPluginApproved, approve: approvePlugin };

export function installPluginApproval(manager: { setApprovalGate: (gate: PluginApprovalGate | null) => void }): void {
    manager.setApprovalGate(pluginApprovalGate);
    if (readList(KNOWN_PROJECTS) !== null) return;
    let recents: string[] = [];
    try {
        const list = JSON.parse(localStorage.getItem('flourish:recentProjects') || '[]');
        if (Array.isArray(list)) recents = list.map((entry: any) => entry?.id).filter((id: unknown): id is string => typeof id === 'string');
    } catch {  }
    writeList(KNOWN_PROJECTS, recents);
    void getAutoSaveMetadata()
        .then(metas => writeList(KNOWN_PROJECTS, [...new Set([...(readList(KNOWN_PROJECTS) || []), ...metas.map(meta => meta.projectId)])]))
        .catch(() => {  });
}
