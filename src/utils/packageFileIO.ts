
export interface SavePackageResult { saved: boolean; canceled?: boolean }

export async function savePackageFile(
    bytes: Uint8Array,
    filename: string,
    ext: string,
): Promise<SavePackageResult> {
    const api = typeof window !== 'undefined' ? (window as any).electronAPI : undefined;
    if (api?.saveProjectToPath) {
        const res = await api.saveProjectToPath(bytes, filename, undefined, ext, undefined);
        if (res?.canceled) return { saved: false, canceled: true };
        if (!res?.success) throw new Error(res?.error || 'save failed');
        return { saved: true };
    }
    const url = URL.createObjectURL(new Blob([bytes as any], { type: 'application/zip' }));
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return { saved: true };
}

export async function openPackageFile(
    title: string,
    filterName: string,
    extensions: string[],
): Promise<Uint8Array | null | undefined> {
    const api = typeof window !== 'undefined' ? (window as any).electronAPI : undefined;
    if (!api?.openFileDialog) return undefined;
    const res = await api.openFileDialog({ title, filters: [{ name: filterName, extensions }] });
    if (res?.success && res.data) return res.data as Uint8Array;
    return null;
}
