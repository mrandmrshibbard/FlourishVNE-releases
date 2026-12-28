export const isFolderMarker = (asset: unknown): boolean => {
    const a = asset as { isPlaceholder?: boolean; name?: string } | null | undefined;
    return !!a && (a.isPlaceholder === true || a.name === '.folder_marker');
};

export const assetValues = <T>(collection: Record<string, T> | null | undefined): T[] =>
    Object.values(collection || {}).filter(asset => !isFolderMarker(asset));

export const assetIds = (collection: Record<string, unknown> | null | undefined): string[] =>
    Object.entries(collection || {}).filter(([, asset]) => !isFolderMarker(asset)).map(([id]) => id);

export const assetEntries = <T>(collection: Record<string, T> | null | undefined): [string, T][] =>
    Object.entries(collection || {}).filter(([, asset]) => !isFolderMarker(asset));
