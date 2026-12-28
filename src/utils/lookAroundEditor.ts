export interface RoomPreviewStatus {
    loading: boolean;
    hasBackground: boolean;
    canMoveX: boolean;
    canMoveY: boolean;
    preview: boolean;
}
const statuses = new Map<string, RoomPreviewStatus>();
const listeners = new Set<() => void>();
const previews = new Map<string, (active: boolean) => void>();
export const getRoomPreviewStatus = (id?: string) => id ? statuses.get(id) : undefined;
export function subscribeRoomPreview(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function publishRoomPreview(id: string, status?: RoomPreviewStatus) {
    if (JSON.stringify(statuses.get(id)) === JSON.stringify(status)) return;
    if (status) statuses.set(id, status); else statuses.delete(id);
    listeners.forEach(listener => listener());
}
export function registerRoomPreview(id: string, setPreview: (active: boolean) => void) {
    previews.set(id, setPreview);
    return () => { if (previews.get(id) === setPreview) { previews.delete(id); publishRoomPreview(id); } };
}
export function requestRoomPreview(id: string, active: boolean) { previews.get(id)?.(active); }
