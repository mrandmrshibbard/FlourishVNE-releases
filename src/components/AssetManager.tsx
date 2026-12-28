import {knownAssetBytes} from '../utils/knownAssetBytes';
import {assetReferenceUsage} from '../utils/assetReferenceUsage';
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useRememberedState } from '../hooks/useRememberedState';
import { useTranslation } from 'react-i18next';
import { useInlineRename } from '../hooks/useInlineRename';
import { VNProject } from '../types/project';
import { VNBackground, VNImage, VNAudio, VNVideo } from '../features/assets/types';
import { useProject } from '../contexts/ProjectContext';
import { useToast } from '../contexts/ToastContext';
import {
    PlusIcon, TrashIcon, PhotoIcon, MusicalNoteIcon, FilmIcon,
    PencilIcon, FolderIcon, GridIcon, ListIcon, SearchIcon,
    ChevronRightIcon, XMarkIcon, UploadIcon, CheckIcon,
} from './icons';
import { formatBytes, LARGE_ASSET_WARN_BYTES } from '../utils/projectAssetSize';
import {
    planImport, resolveImport, hasClash, snapshotDrop, readDroppedEntries, shortList,
    planFolderMove, folderMoveUpdates, folderRenameUpdates,
    type ImportPlan, type ImportChoice, type FolderMovePlan,
} from '../features/assets/assetImport';
import { ingestUpload, resolveFieldUrl, refToRelPath, getProjectAssetSizes, isElectronAssetStore } from '../utils/assetStore';
import { bakeReversedCopyFromUrl, reversedAssetName } from '../utils/reverseAudioAsset';
import TrimmedVideo from './ui/TrimmedVideo';
import VideoTrimFields from './ui/VideoTrimFields';
import AudioAdjustFields from './ui/AudioAdjustFields';
import { AssetType } from '../features/assets/state/assetReducer';
import { projectTransaction } from '../state/projectTransaction';


type AssetCategory = 'backgrounds' | 'images' | 'audio' | 'videos';
type ViewMode = 'grid' | 'list';
type SortMode = 'name-asc' | 'name-desc' | 'size-asc' | 'size-desc' | 'type';

interface DirectoryNode {
    name: string;
    path: string;
    children: DirectoryNode[];
    assets: any[];
}

const ASSET_CATEGORIES: Record<AssetCategory, {
    label: string;
    icon: React.ReactNode;
    accept: string;
    color: string;
    bgGradient: string;
}> = {
    backgrounds: {
        label: 'Backgrounds',
        icon: <PhotoIcon className="w-5 h-5" />,
        accept: 'image/*,video/*,.png,.jpg,.jpeg,.gif,.webp,.mp4,.webm,.mov',
        color: 'text-purple-400',
        bgGradient: 'from-purple-500/20 to-violet-500/10',
    },
    images: {
        label: 'Images',
        icon: <PhotoIcon className="w-5 h-5" />,
        accept: 'image/*,video/*,.png,.jpg,.jpeg,.gif,.webp,.mp4,.webm,.mov',
        color: 'text-blue-400',
        bgGradient: 'from-blue-500/20 to-cyan-500/10',
    },
    audio: {
        label: 'Audio',
        icon: <MusicalNoteIcon className="w-5 h-5" />,
        accept: '.mp3,.wav,.ogg,.m4a,.flac,.aac,.wma,audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/flac,audio/aac,audio/*',
        color: 'text-green-400',
        bgGradient: 'from-green-500/20 to-emerald-500/10',
    },
    videos: {
        label: 'Videos',
        icon: <FilmIcon className="w-5 h-5" />,
        accept: 'video/*,.mp4,.webm,.mov,.avi,.mkv',
        color: 'text-pink-400',
        bgGradient: 'from-pink-500/20 to-rose-500/10',
    },
};

const UNIVERSAL_ACCEPT = 'image/*,video/*,audio/*,.png,.jpg,.jpeg,.gif,.webp,.bmp,.svg,.mp4,.webm,.mov,.avi,.mkv,.mp3,.wav,.ogg,.m4a,.flac,.aac,.wma,audio/mpeg';


function formatFileSize(bytes: number | undefined): string {
    if (bytes === undefined) return '—';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getAssetUrl(asset: any): string | null {
    return (asset.isVideo ? asset.videoUrl : asset.imageUrl) || asset.videoUrl || asset.audioUrl || null;
}


const ASSET_DRAG = 'application/x-flourish-asset';
const FOLDER_DRAG = 'application/x-flourish-asset-folder';

const pointerLeft = (e: React.DragEvent) => !(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget));

function makeAsset(category: AssetCategory, id: string, name: string, url: string, path: string, isVideo: boolean): any {
    const asset: any = { id, name, path };
    if (category === 'backgrounds' || category === 'images') {
        if (isVideo) { asset.videoUrl = url; asset.isVideo = true; asset.loop = true; }
        else asset.imageUrl = url;
    } else if (category === 'audio') asset.audioUrl = url;
    else asset.videoUrl = url;
    return asset;
}

function folderMarker(category: AssetCategory, path: string): any {
    const marker: any = { id: `folder-placeholder-${Math.random().toString(36).substring(2, 9)}`, name: '.folder_marker', path, isPlaceholder: true };
    if (category === 'audio') marker.audioUrl = '';
    else if (category === 'videos') marker.videoUrl = '';
    else marker.imageUrl = '';
    return marker;
}

type PendingClash =
    | { kind: 'import'; plan: ImportPlan<File>; readFailed: number }
    | { kind: 'move'; src: string; destParent: string; plan: Extract<FolderMovePlan, { clash: true }> };

function buildDirectoryTree(assets: any[]): DirectoryNode {
    const root: DirectoryNode = { name: 'Root', path: '', children: [], assets: [] };
    const folderMap = new Map<string, DirectoryNode>();
    folderMap.set('', root);

    for (const asset of assets) {
        const assetPath: string = asset.path || '';
        if (!assetPath) continue;
        const parts = assetPath.split('/').filter((p: string) => p);
        let currentPath = '';
        for (const part of parts) {
            const parentPath = currentPath;
            currentPath = currentPath ? `${currentPath}/${part}` : part;
            if (!folderMap.has(currentPath)) {
                const node: DirectoryNode = { name: part, path: currentPath, children: [], assets: [] };
                folderMap.set(currentPath, node);
                folderMap.get(parentPath)!.children.push(node);
            }
        }
    }

    for (const asset of assets) {
        if (asset.isPlaceholder || asset.name === '.folder_marker') continue;
        const folder = folderMap.get(asset.path || '');
        if (folder) folder.assets.push(asset);
    }

    const sortNode = (node: DirectoryNode) => {
        node.children.sort((a, b) => a.name.localeCompare(b.name));
        node.assets.sort((a, b) => a.name.localeCompare(b.name));
        node.children.forEach(sortNode);
    };
    sortNode(root);
    return root;
}


interface AssetManagerProps {
    project?: VNProject;
    initialReference?:{category:string;id:string}|null;
    onReferenceConsumed?:()=>void;
}

const AssetManager: React.FC<AssetManagerProps> = ({ project: projectProp,initialReference,onReferenceConsumed }) => {
    const { t } = useTranslation('assets');
    const { project: ctxProject, dispatch } = useProject();
    const project = projectProp || ctxProject;
    const toast = useToast();

    const [assetSizes, setAssetSizes] = useState<Record<string, number>>({});
    useEffect(() => {
        if (!isElectronAssetStore()) { setAssetSizes({}); return; }
        let cancelled = false;
        getProjectAssetSizes(project.id).then(r => { if (!cancelled) setAssetSizes(r.sizes); });
        return () => { cancelled = true; };
    }, [project.id, project.images, project.backgrounds, project.audio, project.videos]);

    const [selectedCategory, setSelectedCategory] = useRememberedState<AssetCategory>(project.id, 'assets.category', r => r ?? 'backgrounds');
    const [selectedAssetIds, setSelectedAssetIds] = useRememberedState<Set<string>>(project.id, 'assets.selected', r => r ?? new Set());
    const [viewMode, setViewMode] = useRememberedState<ViewMode>(project.id, 'assets.view', r => r ?? 'grid');
    const [sortMode, setSortMode] = useRememberedState<SortMode>(project.id, 'assets.sort', r => r ?? 'name-asc');
    const [searchQuery, setSearchQuery] = useRememberedState<string>(project.id, 'assets.search', r => r ?? '');
    const [currentPath, setCurrentPath] = useRememberedState<string>(project.id, 'assets.path', r => r ?? '');
    useEffect(()=>{
        if(!initialReference)return;
        const folder=(project as any)[initialReference.category]?.[initialReference.id]?.path??'';
        if(selectedCategory!==initialReference.category||currentPath!==folder){setSelectedCategory(initialReference.category as AssetCategory);setCurrentPath(folder);setSearchQuery('');return;}
        setSelectedAssetIds(new Set([initialReference.id]));setSearchQuery('');onReferenceConsumed?.();
    },[initialReference,selectedCategory,currentPath]);

    const [renamingId, setRenamingId] = useState<string | null>(null);
    const [reversingId, setReversingId] = useState<string | null>(null);
    const [renamingFolderPath, setRenamingFolderPath] = useState<string | null>(null);
    const [creatingFolder, setCreatingFolder] = useState(false);
    const [newFolderName, setNewFolderName] = useState('');

    const [showFolderSelector, setShowFolderSelector] = useState(false);
    const [moveAssetData, setMoveAssetData] = useState<{ id: string; name: string; type: AssetType } | null>(null);
    const [moveMultiple, setMoveMultiple] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<{ type: 'asset' | 'folder' | 'multi'; id?: string; path?: string; name: string; count?: number } | null>(null);

    const [draggedAsset, setDraggedAsset] = useState<{ id: string; type: AssetType } | null>(null);
    const [draggedFolder, setDraggedFolder] = useState<string | null>(null);
    const [isDragOverContent, setIsDragOverContent] = useState(false);
    const [hoverCrumb, setHoverCrumb] = useState<string | null>(null);
    const [pendingClash, setPendingClash] = useState<PendingClash | null>(null);
    const [importProgress, setImportProgress] = useState<{ current: number; total: number } | null>(null);
    const internalDragRef = useRef(false);
    useEffect(() => {
        const start = () => { internalDragRef.current = true; };
        const end = () => { internalDragRef.current = false; setIsDragOverContent(false); setHoverCrumb(null); };
        const dropped = () => { setIsDragOverContent(false); setHoverCrumb(null); };
        document.addEventListener('dragstart', start, true);
        document.addEventListener('dragend', end, true);
        window.addEventListener('drop', dropped, true);
        return () => {
            document.removeEventListener('dragstart', start, true);
            document.removeEventListener('dragend', end, true);
            window.removeEventListener('drop', dropped, true);
        };
    }, []);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const inFlightDropRef = useRef<string | null>(null);


    const getAssetsForCategory = useCallback((category: AssetCategory): any[] => {
        switch (category) {
            case 'backgrounds': return Object.values(project.backgrounds || {});
            case 'images': return Object.values(project.images || {});
            case 'audio': return Object.values(project.audio || {});
            case 'videos': return Object.values(project.videos || {});
            default: return [];
        }
    }, [project]);

    const allAssets = useMemo(() => getAssetsForCategory(selectedCategory), [selectedCategory, getAssetsForCategory]);
    const directoryTree = useMemo(() => buildDirectoryTree(allAssets), [allAssets]);

    const getCurrentDirectory = useCallback((): DirectoryNode => {
        if (!currentPath) return directoryTree;
        const parts = currentPath.split('/').filter(p => p);
        let node = directoryTree;
        for (const part of parts) {
            const child = node.children.find(c => c.name === part);
            if (!child) return directoryTree;
            node = child;
        }
        return node;
    }, [currentPath, directoryTree]);

    const currentDirectory = useMemo(() => getCurrentDirectory(), [getCurrentDirectory]);
    const isSearching = searchQuery.trim().length > 0;

    const sortAssets = useCallback((assets: any[]): any[] => {
        const sorted = [...assets];
        switch (sortMode) {
            case 'name-asc':  return sorted.sort((a, b) => a.name.localeCompare(b.name));
            case 'name-desc': return sorted.sort((a, b) => b.name.localeCompare(a.name));
            case 'size-asc': case 'size-desc': return sorted.sort((a,b)=>{const x=knownAssetBytes(getAssetUrl(a),project.id,assetSizes),y=knownAssetBytes(getAssetUrl(b),project.id,assetSizes);return x===undefined?(y===undefined?0:1):y===undefined?-1:sortMode==='size-asc'?x-y:y-x;});
            case 'type':      return sorted.sort((a, b) => {
                const tA = a.imageUrl ? 'image' : a.videoUrl ? 'video' : a.audioUrl ? 'audio' : 'other';
                const tB = b.imageUrl ? 'image' : b.videoUrl ? 'video' : b.audioUrl ? 'audio' : 'other';
                return tA.localeCompare(tB) || a.name.localeCompare(b.name);
            });
            default: return sorted;
        }
    }, [sortMode, project.id, assetSizes]);

    const filteredAssets = useMemo(() => {
        let assets: any[];
        if (isSearching) {
            const q = searchQuery.toLowerCase();
            assets = allAssets.filter(a => !a.isPlaceholder && a.name !== '.folder_marker' && a.name.toLowerCase().includes(q));
        } else {
            assets = currentDirectory.assets.filter(a => !a.isPlaceholder && a.name !== '.folder_marker');
        }
        return sortAssets(assets);
    }, [currentDirectory, allAssets, searchQuery, isSearching, sortAssets]);

    const totalAssetCount = useMemo(() => {
        let count = 0;
        (['backgrounds', 'images', 'audio', 'videos'] as AssetCategory[]).forEach(cat => {
            count += getAssetsForCategory(cat).filter(a => !a.isPlaceholder && a.name !== '.folder_marker').length;
        });
        return count;
    }, [getAssetsForCategory]);

    const categoryCount = useCallback((cat: AssetCategory) =>
        getAssetsForCategory(cat).filter((a: any) => !a.isPlaceholder && a.name !== '.folder_marker').length,
    [getAssetsForCategory]);

    useEffect(() => { if(!initialReference)setSelectedAssetIds(new Set()); }, [selectedCategory, currentPath]);


    const addAsset = useCallback((category: AssetCategory, name: string, url: string, path: string = '', isVideo = false, id?: string) => {
        const newAsset = makeAsset(category, id || `${category.slice(0, 4)}-${Math.random().toString(36).substring(2, 9)}`, name, url, path, isVideo);
        dispatch({ type: 'ADD_ASSET', payload: { assetType: category, asset: newAsset } });
    }, [dispatch]);

    const existingByCategory = useCallback(() => ({
        backgrounds: Object.values(project.backgrounds || {}) as any[],
        images: Object.values(project.images || {}) as any[],
        audio: Object.values(project.audio || {}) as any[],
        videos: Object.values(project.videos || {}) as any[],
    }), [project]);

    const nameList = useCallback((names: string[]) => {
        const { shown, more } = shortList(names);
        return more ? t('import.andMore', '{{names}} and {{count}} more', { names: shown, count: more }) : shown;
    }, [t]);

    const runImport = useCallback(async (plan: ImportPlan<File>, choice: ImportChoice, readFailed = 0) => {
        const resolved = resolveImport(plan, existingByCategory(), choice);
        const added: { category: AssetCategory; asset: any }[] = [];
        const largeNames: string[] = [];
        let fail = readFailed;
        if (resolved.files.length) setImportProgress({ current: 0, total: resolved.files.length });
        try {
            for (let i = 0; i < resolved.files.length; i++) {
                const f = resolved.files[i];
                setImportProgress({ current: i + 1, total: resolved.files.length });
                try {
                    if (f.file.size > LARGE_ASSET_WARN_BYTES) largeNames.push(`${f.file.name} (${formatBytes(f.file.size)})`);
                    const id = `${f.category.slice(0, 4)}-${Math.random().toString(36).substring(2, 9)}`;
                    const url = await ingestUpload(ctxProject.id, f.category as any, id, f.file);
                    added.push({ category: f.category, asset: makeAsset(f.category, id, f.name, url, f.path, f.kind === 'video') });
                } catch { fail++; }
            }
        } finally { setImportProgress(null); }
        const markers = resolved.emptyFolders.map(path => folderMarker(plan.viewed, path));
        if (added.length || markers.length) {
            const accepted = projectTransaction(dispatch, 'Add assets', d => {
                added.forEach(a => d({ type: 'ADD_ASSET', payload: { assetType: a.category, asset: a.asset } }));
                markers.forEach(m => d({ type: 'ADD_ASSET', payload: { assetType: plan.viewed, asset: m } }));
                return true;
            });
            if (!accepted) return;
        }
        if (largeNames.length > 0) {
            toast.warning(t('toastLargeAsset', 'Large file added: {{files}}. Large media slows the editor and makes exports big — consider compressing it.', { files: largeNames.join(', ') }), { duration: 8000 });
        }
        if (fail > 0) toast.warning(t('toastUploadPartial', { ok: added.length, fail }));
        else if (added.length > 0) {
            const counts = new Map<AssetCategory, number>();
            added.forEach(a => counts.set(a.category, (counts.get(a.category) || 0) + 1));
            const base = t('toastUploaded', { count: added.length });
            const elsewhere = counts.size > 1 || !counts.has(plan.viewed);
            const where = [...counts].map(([c, n]) => t('import.where', '{{count}} to {{category}}', { count: n, category: t(`categories.${c}`) })).join(', ');
            const skippedNote = resolved.skipped.length ? ' ' + t('import.skippedSame', 'Already here, so skipped: {{names}}.', { names: nameList(resolved.skipped) }) : '';
            toast.success((elsewhere ? t('import.summary', '{{uploaded}}: {{where}}', { uploaded: base, where }) : base) + skippedNote);
        } else if (resolved.skipped.length) {
            toast.info(t('import.skippedSame', 'Already here, so skipped: {{names}}.', { names: nameList(resolved.skipped) }));
        }
        if (plan.unsupported.length) {
            const pngNote = plan.saveAsPngExts.length ? ' ' + t('import.saveAsPng', 'Save {{types}} files as PNG first, then add them.', { types: plan.saveAsPngExts.join(', ') }) : '';
            const characterNote = plan.layeredArt ? ' ' + t('import.layeredForCharacter', 'To make a character from a .psd or .ora file, use Import sprites on the Characters tab.') : '';
            toast.warning(t('import.unsupported', 'Skipped {{names}}: Flourish can only use pictures, sounds and videos.', { names: nameList(plan.unsupported) }) + pngNote + characterNote, { duration: 9000 });
        }
    }, [existingByCategory, ctxProject.id, dispatch, toast, t, nameList]);

    const importDropped = useCallback(async (drop: { files: File[]; entries: any[] | null }, targetPath: string) => {
        const dropKey = drop.entries
            ? 'folders:' + targetPath + ':' + drop.entries.map(e => e?.fullPath || e?.name || '').join('|')
            : drop.files.map(f => `${f.name}:${f.size}`).sort().join('|');
        if (inFlightDropRef.current === dropKey) return;
        inFlightDropRef.current = dropKey;
        window.setTimeout(() => { if (inFlightDropRef.current === dropKey) inFlightDropRef.current = null; }, 1500);

        const read = drop.entries
            ? await readDroppedEntries(drop.entries)
            : { entries: drop.files.map(file => ({ file, dir: [] as string[] })), dirs: [] as string[][], failed: 0 };
        const plan = planImport({ entries: read.entries, dirs: read.dirs, basePath: targetPath, viewed: selectedCategory, existing: existingByCategory() });
        if (hasClash(plan)) { setPendingClash({ kind: 'import', plan, readFailed: read.failed }); return; }
        await runImport(plan, 'keepBoth', read.failed);
    }, [selectedCategory, existingByCategory, runImport]);

    const handleFileUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;
        const picked = Array.from(files);
        if (fileInputRef.current) fileInputRef.current.value = '';
        await importDropped({ files: picked, entries: null }, currentPath);
    }, [importDropped, currentPath]);

    const handleSaveReversed = useCallback(async (asset: any) => {
        if (reversingId || !asset?.audioUrl) return;
        setReversingId(asset.id);
        try {
            const src = resolveFieldUrl(project.id, asset.audioUrl);
            const result = src ? await bakeReversedCopyFromUrl(src) : null;
            if (!result || 'reason' in result) {
                const reason: string = (result && 'reason' in result) ? result.reason : 'fetch-failed';
                const needsWav = reason === 'desktop-non-wav' || reason === 'bad-wav' || reason === 'decode-failed';
                toast.error(needsWav
                    ? t('reverseNeedsWav', "This sound's format can't be reversed here. Convert it to a WAV file, upload that, then save a reversed copy.")
                    : t('reverseFailed', "Couldn't reverse this sound."));
                return;
            }
            const newId = `audi-${Math.random().toString(36).substring(2, 9)}`;
            const name = reversedAssetName(asset.name, Object.values(project.audio || {}).map((a: any) => a?.name || ''));
            const file = new File([result.bytes], `${name}.${result.ext}`, { type: result.mime });
            const url = await ingestUpload(ctxProject.id, 'audio', newId, file);
            const linked = (project.audio as any)?.[asset.reversedAudioId];
            if (!asset.reverseOf && !linked) {
                projectTransaction(dispatch, 'Save a reversed copy', d => {
                    d({ type: 'ADD_ASSET', payload: { assetType: 'audio', asset: { ...makeAsset('audio', newId, name, url, asset.path || '', false), reverseOf: asset.id } } });
                    d({ type: 'UPDATE_ASSET', payload: { assetType: 'audio', assetId: asset.id, updates: { reversedAudioId: newId } } });
                    return true;
                });
            } else addAsset('audio', name, url, asset.path || '', false, newId);
            setSelectedAssetIds(new Set([newId]));
            toast.success(t('reverseSaved', '"{{name}}" saved to your sounds ({{size}}). It plays backwards everywhere — including as music.', { name, size: formatBytes(result.bytes.byteLength) }), { duration: 7000 });
            if (result.bytes.byteLength > LARGE_ASSET_WARN_BYTES) {
                toast.warning(t('toastLargeAsset', 'Large file added: {{files}}. Large media slows the editor and makes exports big — consider compressing it.', { files: `${name}.${result.ext} (${formatBytes(result.bytes.byteLength)})` }), { duration: 8000 });
            }
        } finally {
            setReversingId(null);
        }
    }, [reversingId, project.id, project.audio, ctxProject.id, addAsset, dispatch, toast, t]);

    const handleReplaceAsset = useCallback(async (assetId: string, assetType: AssetType) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = ASSET_CATEGORIES[assetType as AssetCategory]?.accept || '*';
        input.onchange = async (e: any) => {
            const file = e.target?.files?.[0];
            if (!file) return;
            try {
                const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|ogg|mov)$/i.test(file.name);
                const url = await ingestUpload(ctxProject.id, assetType as any, assetId as any, file);
                let updates: any = {};
                if (assetType === 'backgrounds' || assetType === 'images') {
                    updates = isVideo
                        ? { videoUrl: url, imageUrl: null, isVideo: true, loop: true }
                        : { imageUrl: url, videoUrl: null, isVideo: false };
                } else if (assetType === 'audio') {
                    updates = { audioUrl: url };
                } else {
                    updates = { videoUrl: url };
                }
                dispatch({ type: 'UPDATE_ASSET', payload: { assetType, assetId, updates } });
                toast.success(t('toastReplaced'));
            } catch { toast.error(t('toastReplaceFailed')); }
        };
        input.click();
    }, [dispatch, toast, t, ctxProject.id]);

    const handleDeleteAsset = useCallback((assetId: string, assetName: string) => {
        setDeleteTarget({ type: 'asset', id: assetId, name: assetName });
        setShowDeleteConfirm(true);
    }, []);

    const handleDeleteSelected = useCallback(() => {
        if (selectedAssetIds.size === 0) return;
        setDeleteTarget({ type: 'multi', name: `${selectedAssetIds.size} assets`, count: selectedAssetIds.size });
        setShowDeleteConfirm(true);
    }, [selectedAssetIds]);

    const confirmDelete = useCallback(() => {
        if (!deleteTarget) return;
        const insideFolder = (path: string) => !!deleteTarget.path && (path === deleteTarget.path || path.startsWith(deleteTarget.path + '/'));
        const ids = deleteTarget.type === 'multi' ? [...selectedAssetIds]
            : deleteTarget.type === 'asset' && deleteTarget.id ? [deleteTarget.id]
            : deleteTarget.type === 'folder' ? allAssets.filter(a => insideFolder(a.path || '')).map(a => a.id) : [];
        setShowDeleteConfirm(false);
        const accepted = projectTransaction(dispatch, deleteTarget.type === 'folder' ? 'Delete asset folder' : 'Delete selected assets', dispatch => {
            ids.forEach(assetId => dispatch({type:'DELETE_ASSET',payload:{assetType:selectedCategory,assetId}}));return true;
        }, {projectId:project.id,path:[selectedCategory],value:project[selectedCategory]});
        if (!accepted) return;
        setSelectedAssetIds(prev => new Set([...prev].filter(id => !ids.includes(id))));
        if (deleteTarget.type === 'folder' && insideFolder(currentPath)) setCurrentPath(deleteTarget.path!.split('/').slice(0, -1).join('/'));
        setShowDeleteConfirm(false);
        setDeleteTarget(null);
    }, [deleteTarget, selectedCategory, selectedAssetIds, allAssets, currentPath, dispatch, project]);

    const handleRenameAsset = useCallback((assetId: string, name: string) => {
        dispatch({ type: 'UPDATE_ASSET', payload: { assetType: selectedCategory, assetId, updates: { name } } });
        setRenamingId(null);
    }, [dispatch, selectedCategory]);

    const moveAssetsTo = useCallback((ids: string[], newPath: string) => {
        const byId = new Map<string, any>(allAssets.map((a: any) => [a.id, a] as [string, any]));
        const moving = ids.filter(id => byId.has(id) && (byId.get(id)!.path || '') !== newPath);
        if (!moving.length) return;
        const accepted = projectTransaction(dispatch, 'Move assets', d => {
            moving.forEach(assetId => d({ type: 'UPDATE_ASSET', payload: { assetType: selectedCategory, assetId, updates: { path: newPath } } }));
            return true;
        });
        if (accepted) setSelectedAssetIds(prev => new Set([...prev].filter(id => !moving.includes(id))));
    }, [allAssets, dispatch, selectedCategory]);

    const idsForDrag = useCallback((draggedId: string) =>
        selectedAssetIds.has(draggedId) && selectedAssetIds.size > 1 ? Array.from(selectedAssetIds) : [draggedId],
    [selectedAssetIds]);

    const applyFolderMove = useCallback((src: string, destParent: string, choice: ImportChoice) => {
        const updates = folderMoveUpdates(allAssets as any[], src, destParent, choice);
        if (!updates.length) return;
        const accepted = projectTransaction(dispatch, 'Move asset folder', d => {
            updates.forEach(u => d({ type: 'UPDATE_ASSET', payload: { assetType: selectedCategory, assetId: u.id, updates: { path: u.path } } }));
            return true;
        });
        if (accepted) setSelectedAssetIds(new Set());
    }, [allAssets, dispatch, selectedCategory]);

    const requestFolderMove = useCallback((src: string, destParent: string) => {
        const plan = planFolderMove(allAssets, src, destParent);
        if (!plan.ok) return;
        if (plan.clash) { setPendingClash({ kind: 'move', src, destParent, plan }); return; }
        applyFolderMove(src, destParent, 'keepBoth');
    }, [allAssets, applyFolderMove]);

    const handleRenameFolder = useCallback((folderPath: string, rawName: string) => {
        setRenamingFolderPath(null);
        const newName = rawName.trim();
        if (!newName || /[\/\\]/.test(newName)) return;
        const parts = folderPath.split('/');
        parts.pop();
        const parentPath = parts.join('/');
        const newPath = parentPath ? `${parentPath}/${newName}` : newName;
        if (newPath === folderPath) return;
        const conflict = allAssets.some((a: any) => {
            const p = a.path || '';
            if (p === folderPath || p.startsWith(folderPath + '/')) return false;
            return p === newPath || p.startsWith(newPath + '/');
        });
        if (conflict) { toast.error(t('toastFolderExists', { name: newName })); return; }
        const updates = folderRenameUpdates(allAssets as any[], folderPath, newPath);
        const accepted = projectTransaction(dispatch, 'Rename asset folder', d => {
            updates.forEach(u => d({ type: 'UPDATE_ASSET', payload: { assetType: selectedCategory, assetId: u.id, updates: { path: u.path } } }));
            return true;
        });
        if (accepted && (currentPath === folderPath || currentPath.startsWith(folderPath + '/'))) {
            setCurrentPath(newPath + currentPath.slice(folderPath.length));
        }
    }, [allAssets, currentPath, selectedCategory, dispatch, toast, t]);

    const handleCreateFolder = useCallback(() => {
        if (!newFolderName.trim() || /[\/\\]/.test(newFolderName)) { setCreatingFolder(false); setNewFolderName(''); return; }
        const name = newFolderName.trim();
        const newFolderPath = currentPath ? `${currentPath}/${name}` : name;
        if (currentDirectory.children.find(f => f.name === name)) { setCreatingFolder(false); setNewFolderName(''); return; }

        const placeholder: any = {
            id: `folder-placeholder-${Math.random().toString(36).substring(2, 9)}`,
            name: '.folder_marker', path: newFolderPath, isPlaceholder: true,
        };
        if (selectedCategory === 'audio') placeholder.audioUrl = '';
        else if (selectedCategory === 'videos') placeholder.videoUrl = '';
        else placeholder.imageUrl = '';

        dispatch({ type: 'ADD_ASSET', payload: { assetType: selectedCategory, asset: placeholder } });
        setCreatingFolder(false);
        setNewFolderName('');
    }, [newFolderName, currentPath, currentDirectory, selectedCategory, dispatch]);

    const handleSelectAsset = useCallback((assetId: string, e: React.MouseEvent) => {
        if (e.ctrlKey || e.metaKey) {
            setSelectedAssetIds(prev => { const n = new Set(prev); if (n.has(assetId)) n.delete(assetId); else n.add(assetId); return n; });
        } else if (e.shiftKey && selectedAssetIds.size > 0) {
            const last = Array.from(selectedAssetIds).pop()!;
            const a = filteredAssets.findIndex(x => x.id === last);
            const b = filteredAssets.findIndex(x => x.id === assetId);
            if (a >= 0 && b >= 0) {
                const s = Math.min(a, b), en = Math.max(a, b);
                const n = new Set(selectedAssetIds);
                for (let i = s; i <= en; i++) n.add(filteredAssets[i].id);
                setSelectedAssetIds(n);
            }
        } else {
            setSelectedAssetIds(new Set([assetId]));
        }
    }, [selectedAssetIds, filteredAssets]);

    const selectAll = useCallback(() => {
        setSelectedAssetIds(prev => prev.size === filteredAssets.length ? new Set() : new Set(filteredAssets.map(a => a.id)));
    }, [filteredAssets]);

    const navigateToPath = useCallback((path: string) => { setCurrentPath(path); setSearchQuery(''); }, []);

    const breadcrumbs = useMemo(() => {
        if (!currentPath) return [{ name: 'Root', path: '' }];
        const parts = currentPath.split('/').filter(p => p);
        const crumbs = [{ name: 'Root', path: '' }];
        let acc = '';
        parts.forEach(p => { acc = acc ? `${acc}/${p}` : p; crumbs.push({ name: p, path: acc }); });
        return crumbs;
    }, [currentPath]);


    const isOutsideFileDrag = useCallback((dt: DataTransfer) =>
        !internalDragRef.current && !draggedAsset && !draggedFolder && Array.from(dt?.types || []).includes('Files'),
    [draggedAsset, draggedFolder]);

    const dropEffectFor = useCallback((target: string, dt: DataTransfer): 'move' | 'copy' | null => {
        if (draggedFolder) return planFolderMove(allAssets, draggedFolder, target).ok ? 'move' : null;
        if (draggedAsset) {
            const byId = new Map<string, any>(allAssets.map((a: any) => [a.id, a] as [string, any]));
            return idsForDrag(draggedAsset.id).some(id => byId.has(id) && (byId.get(id)!.path || '') !== target) ? 'move' : null;
        }
        return isOutsideFileDrag(dt) ? 'copy' : null;
    }, [draggedFolder, draggedAsset, allAssets, idsForDrag, isOutsideFileDrag]);

    const handleDropOn = useCallback((target: string, dt: DataTransfer) => {
        setIsDragOverContent(false); setHoverCrumb(null);
        if (draggedFolder) { requestFolderMove(draggedFolder, target); setDraggedFolder(null); return; }
        if (draggedAsset) { moveAssetsTo(idsForDrag(draggedAsset.id), target); setDraggedAsset(null); return; }
        if (!isOutsideFileDrag(dt)) return;
        const drop = snapshotDrop(dt);
        if (drop.files.length || drop.entries) void importDropped(drop, target);
    }, [draggedFolder, draggedAsset, requestFolderMove, moveAssetsTo, idsForDrag, isOutsideFileDrag, importDropped]);

    const handleContentDragOver = useCallback((e: React.DragEvent) => {
        if (!isOutsideFileDrag(e.dataTransfer)) return;
        e.preventDefault(); e.stopPropagation();
        e.dataTransfer.dropEffect = 'copy';
        setIsDragOverContent(true);
    }, [isOutsideFileDrag]);
    const handleContentDragLeave = useCallback((e: React.DragEvent) => {
        if (pointerLeft(e)) setIsDragOverContent(false);
    }, []);
    const handleContentDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault(); e.stopPropagation(); setIsDragOverContent(false);
        if (!isOutsideFileDrag(e.dataTransfer)) return;
        const drop = snapshotDrop(e.dataTransfer);
        if (drop.files.length || drop.entries) void importDropped(drop, currentPath);
    }, [isOutsideFileDrag, importDropped, currentPath]);

    const clashText = useMemo(() => {
        if (!pendingClash) return null;
        const keepBothHint = (example: string) => t('clash.keepBothHint', 'New ones get a number, like “{{example}}”.', { example });
        const nothing = t('clash.nothingSkipped', 'Nothing will be skipped.');
        if (pendingClash.kind === 'move') {
            const p = pendingClash.plan;
            return {
                title: t('clash.folderTitle', 'A folder named “{{name}}” is already here', { name: p.existingName }),
                keepBothHint: keepBothHint(p.keepBothName),
                mergeLabel: t('clash.merge', "Merge with what's already here"),
                mergeHint: p.stays.length ? t('clash.willStay', 'These have the same name and will stay where they are: {{names}}', { names: nameList(p.stays) }) : nothing,
            };
        }
        const { plan } = pendingClash;
        const preview = resolveImport(plan, existingByCategory(), 'keepBoth');
        const example = plan.clashingFolders.length
            ? preview.renamedFolders[plan.clashingFolders[0]]
            : preview.files.find(f => f.path === plan.basePath && plan.clashingFiles.includes(f.file.name))?.name || '';
        const single = plan.clashingFolders.length === 1 && !plan.clashingFiles.length;
        const skips = [...plan.mergeSkips, ...plan.clashingFiles];
        return {
            title: single ? t('clash.folderTitle', 'A folder named “{{name}}” is already here', { name: plan.clashingFolders[0] }) : t('clash.someTitle', 'Some names are already used here'),
            detail: single ? undefined : t('clash.alreadyHere', 'Already here: {{names}}', { names: nameList([...plan.clashingFolders, ...plan.clashingFiles]) }),
            keepBothHint: keepBothHint(example),
            mergeLabel: plan.clashingFolders.length ? t('clash.merge', "Merge with what's already here") : t('clash.skipMatching', 'Skip matching files'),
            mergeHint: skips.length ? t('clash.willSkip', 'These have the same name and will be skipped: {{names}}', { names: nameList(skips) }) : nothing,
        };
    }, [pendingClash, t, nameList, existingByCategory]);

    const resolvePendingClash = useCallback((choice: ImportChoice | null) => {
        const pending = pendingClash;
        setPendingClash(null);
        if (!pending || !choice) return;
        if (pending.kind === 'import') void runImport(pending.plan, choice, pending.readFailed);
        else applyFolderMove(pending.src, pending.destParent, choice);
    }, [pendingClash, runImport, applyFolderMove]);


    const selectedAssetForInspector = useMemo(() => {
        if (selectedAssetIds.size !== 1) return null;
        const id = Array.from(selectedAssetIds)[0];
        return allAssets.find((a: any) => a.id === id) || null;
    }, [selectedAssetIds, allAssets]);


    return (
        <div className="flex h-full">
            <div style={{ width: 'var(--sidebar-width)' }} className="bg-[var(--bg-primary)] border-r border-[var(--border-subtle)] flex flex-col">
                <div className="p-4 border-b border-[var(--border-subtle)]">
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                        <PhotoIcon className="w-5 h-5" /> {t('title')}
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">{t('totalItems', { count: totalAssetCount })}</p>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-2">
                    {(Object.keys(ASSET_CATEGORIES) as AssetCategory[]).map(cat => {
                        const info = ASSET_CATEGORIES[cat];
                        const count = categoryCount(cat);
                        const active = selectedCategory === cat;
                        return (
                            <button
                                key={cat}
                                onClick={() => { setSelectedCategory(cat); setCurrentPath(''); setSearchQuery(''); }}
                                className={`w-full flex items-center justify-between p-3 rounded-lg transition-all ${
                                    active
                                        ? `bg-gradient-to-r ${info.bgGradient} border border-sky-500/50 shadow-lg shadow-sky-500/5`
                                        : 'bg-[var(--bg-secondary)]/50 hover:bg-[var(--bg-secondary)] border border-transparent'
                                }`}
                            >
                                <div className="flex items-center gap-3">
                                    <div className={info.color}>{info.icon}</div>
                                    <div className="text-left">
                                        <div className="font-medium text-white text-sm">{t(`categories.${cat}`)}</div>
                                        <div className="text-xs text-[var(--text-secondary)]">{t('items', { count })}</div>
                                    </div>
                                </div>
                                {active && <ChevronRightIcon className="w-4 h-4 text-sky-400" />}
                            </button>
                        );
                    })}
                </div>

                <button className="text-sm p-3 text-left underline" onClick={()=>window.dispatchEvent(new CustomEvent('flourish:art-studio'))}>{t('f10.createImage','Create an image in Art Studio')}</button>
            </div>

            <div className="flex-1 flex flex-col min-w-0">
                <div className="bg-[var(--bg-primary)] border-b border-[var(--border-subtle)] p-3 space-y-2">
                    <div className="flex items-center gap-1 text-sm overflow-x-auto">
                        {breadcrumbs.map((crumb, i, arr) => (
                            <React.Fragment key={crumb.path}>
                                <button
                                    onClick={() => navigateToPath(crumb.path)}
                                    onDragOver={e => { const effect = dropEffectFor(crumb.path, e.dataTransfer); if (!effect) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = effect; setHoverCrumb(crumb.path); }}
                                    onDragLeave={e => { if (pointerLeft(e)) setHoverCrumb(null); }}
                                    onDrop={e => { e.preventDefault(); e.stopPropagation(); handleDropOn(crumb.path, e.dataTransfer); }}
                                    className={`flex items-center gap-1 px-2 py-1 rounded transition-colors whitespace-nowrap ${
                                        hoverCrumb === crumb.path ? 'bg-sky-500/20 ring-2 ring-sky-500/60 text-white'
                                        : i === arr.length - 1 ? 'text-white font-medium' : 'text-[var(--text-secondary)] hover:text-white hover:bg-[var(--bg-secondary)]'
                                    }`}
                                >
                                    {i === 0 && <FolderIcon className="w-4 h-4 text-yellow-500" />}
                                    {crumb.name}
                                </button>
                                {i < arr.length - 1 && <ChevronRightIcon className="w-3 h-3 text-[var(--text-muted)] flex-shrink-0" />}
                            </React.Fragment>
                        ))}
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="flex-1 relative">
                            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-secondary)]" />
                            <input
                                type="text"
                                autoFocus
                                placeholder={t('searchPlaceholder', { category: t(`categoriesLower.${selectedCategory}`) })}
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                className="w-full bg-[var(--bg-primary)] text-white pl-9 pr-8 py-1.5 rounded-lg text-sm outline-none focus:ring-2 focus:ring-[var(--accent-lavender)]/50"
                            />
                            {searchQuery && (
                                <button onClick={() => setSearchQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] hover:text-white">
                                    <XMarkIcon className="w-4 h-4" />
                                </button>
                            )}
                        </div>

                        <select
                            value={sortMode}
                            onChange={e => setSortMode(e.target.value as SortMode)}
                            className="bg-[var(--bg-primary)] text-white text-xs px-2 py-1.5 rounded-lg border border-[var(--border-default)] outline-none focus:ring-2 focus:ring-[var(--accent-lavender)]/50"
                            title={t('sortAssets')}
                        >
                            <option value="name-asc">{t('sortNameAsc')}</option>
                            <option value="name-desc">{t('sortNameDesc')}</option>
                            <option value="size-asc">{t('sortSizeAsc')}</option>
                            <option value="size-desc">{t('sortSizeDesc')}</option>
                            <option value="type">{t('sortType')}</option>
                        </select>

                        <div className="flex items-center border border-[var(--border-default)] rounded-lg overflow-hidden">
                            <button
                                onClick={() => setViewMode('grid')}
                                className={`p-1.5 transition-colors ${viewMode === 'grid' ? 'bg-sky-500 text-white' : 'text-[var(--text-secondary)] hover:text-white hover:bg-[var(--bg-secondary)]'}`}
                                title={t('gridView')}
                            >
                                <GridIcon className="w-4 h-4" />
                            </button>
                            <button
                                onClick={() => setViewMode('list')}
                                className={`p-1.5 transition-colors ${viewMode === 'list' ? 'bg-sky-500 text-white' : 'text-[var(--text-secondary)] hover:text-white hover:bg-[var(--bg-secondary)]'}`}
                                title={t('listView')}
                            >
                                <ListIcon className="w-4 h-4" />
                            </button>
                        </div>

                        <button
                            onClick={() => setCreatingFolder(true)}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-white rounded-lg text-sm font-medium transition-all border border-[var(--border-default)]"
                            title={t('newFolder')}
                        >
                            <FolderIcon className="w-4 h-4 text-yellow-500" />
                            <PlusIcon className="w-3 h-3" />
                        </button>

                        <UploadButton progress={importProgress} onClick={() => fileInputRef.current?.click()} />
                        <input ref={fileInputRef} type="file" accept={UNIVERSAL_ACCEPT} onChange={handleFileUpload} className="hidden" multiple />
                    </div>

                    {selectedAssetIds.size > 0 && (
                        <div className="flex items-center gap-3 bg-sky-500/10 border border-sky-500/30 rounded-lg px-3 py-1.5">
                            <span className="text-sky-400 text-sm font-medium">{t('selected', { count: selectedAssetIds.size })}</span>
                            <div className="flex-1" />
                            <button onClick={selectAll} className="text-xs text-sky-400 hover:text-sky-300 font-medium">
                                {selectedAssetIds.size === filteredAssets.length ? t('deselectAll') : t('selectAll')}
                            </button>
                            <button onClick={handleDeleteSelected} className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 font-medium">
                                <TrashIcon className="w-3 h-3" /> {t('delete')}
                            </button>
                        </div>
                    )}
                </div>

                <div className="relative flex-1 min-h-0 flex flex-col">
                {isDragOverContent && (
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex items-center gap-3 px-4 py-2.5 rounded-xl border-2 border-dashed border-sky-400 bg-[var(--bg-primary)]/95 shadow-xl">
                        <UploadIcon className="w-6 h-6 text-sky-400 flex-shrink-0" />
                        <div>
                            <p className="text-sky-300 font-medium text-sm">{t('dropToUpload')}</p>
                            <p className="text-sky-400/70 text-xs">{t('dropAutoSort')}</p>
                        </div>
                    </div>
                )}
                <div
                    className={`flex-1 overflow-y-auto p-4 bg-[var(--bg-primary)] transition-colors ${isDragOverContent ? 'ring-2 ring-inset ring-sky-400 bg-sky-500/5' : ''}`}
                    onDragOver={handleContentDragOver}
                    onDragLeave={handleContentDragLeave}
                    onDrop={handleContentDrop}
                >

                    {isSearching && filteredAssets.length > 0 && (
                        <div className="mb-3 flex items-center gap-2 text-sm text-sky-400">
                            <SearchIcon className="w-4 h-4" />
                            <span>{t('results', { count: filteredAssets.length, query: searchQuery })}</span>
                        </div>
                    )}

                    {!isSearching && (currentDirectory.children.length > 0 || creatingFolder) && (
                        <div className="mb-5">
                            <h3 className="text-xs font-semibold text-[var(--text-muted)] mb-2 uppercase tracking-wider">{t('folders')}</h3>
                            <div className={viewMode === 'grid' ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3' : 'space-y-1.5'}>
                                {creatingFolder && (
                                    <div className="bg-[var(--bg-primary)] rounded-lg p-3 border-2 border-dashed border-sky-500">
                                        <div className="flex flex-col items-center text-center">
                                            <FolderIcon className="w-10 h-10 text-yellow-500 mb-2" />
                                            <input
                                                type="text" placeholder={t('folderName')} value={newFolderName}
                                                onChange={e => setNewFolderName(e.target.value)}
                                                onKeyDown={e => { if (e.key === 'Enter') handleCreateFolder(); else if (e.key === 'Escape') { setCreatingFolder(false); setNewFolderName(''); } }}
                                                className="w-full bg-[var(--bg-primary)] text-white px-2 py-1 rounded text-sm outline-none ring-2 ring-sky-500 mb-2"
                                                autoFocus
                                            />
                                            <div className="flex items-center gap-1.5 w-full">
                                                <button onClick={handleCreateFolder} disabled={!newFolderName.trim()} className="flex-1 bg-sky-500 hover:bg-sky-600 text-white px-2 py-1 rounded text-xs font-medium transition-colors disabled:opacity-50">{t('create')}</button>
                                                <button onClick={() => { setCreatingFolder(false); setNewFolderName(''); }} className="flex-1 bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-white px-2 py-1 rounded text-xs font-medium transition-colors">{t('cancel')}</button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                                {currentDirectory.children.map(folder => (
                                    <FolderCard
                                        key={folder.path} folder={folder} viewMode={viewMode}
                                        isRenaming={renamingFolderPath === folder.path}
                                        onClick={() => navigateToPath(folder.path)}
                                        onStartRenaming={() => setRenamingFolderPath(folder.path)}
                                        onCommitRename={name => handleRenameFolder(folder.path, name)}
                                        onDelete={() => { setDeleteTarget({ type: 'folder', path: folder.path, name: folder.name }); setShowDeleteConfirm(true); }}
                                        dropEffectFor={dropEffectFor}
                                        onDropOn={handleDropOn}
                                        onFolderDragStart={() => setDraggedFolder(folder.path)}
                                        onFolderDragEnd={() => setDraggedFolder(null)}
                                    />
                                ))}
                            </div>
                        </div>
                    )}

                    {filteredAssets.length > 0 ? (
                        <div>
                            {(!isSearching && currentDirectory.children.length > 0) && (
                                <h3 className="text-xs font-semibold text-[var(--text-muted)] mb-2 uppercase tracking-wider">{t('files')}</h3>
                            )}
                            <div className={viewMode === 'grid'
                                ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3'
                                : 'space-y-1.5'}
                            >
                                {filteredAssets.map(asset => (
                                    <AssetCard
                                        key={asset.id} asset={asset} assetType={selectedCategory}
                                        sizeBytes={knownAssetBytes(getAssetUrl(asset),project.id,assetSizes)}
                                        viewMode={viewMode} isSelected={selectedAssetIds.has(asset.id)}
                                        isRenaming={renamingId === asset.id}
                                        onSelect={e => handleSelectAsset(asset.id, e)}
                                        onStartRenaming={() => setRenamingId(asset.id)}
                                        onCommitRename={name => handleRenameAsset(asset.id, name)}
                                        onDelete={() => handleDeleteAsset(asset.id, asset.name)}
                                        onReplace={() => handleReplaceAsset(asset.id, selectedCategory)}
                                        onMove={() => { setMoveAssetData({ id: asset.id, name: asset.name, type: selectedCategory }); setShowFolderSelector(true); }}
                                        onDragStart={e => {
                                            e.dataTransfer.setData(ASSET_DRAG, asset.id);
                                            e.dataTransfer.effectAllowed = 'move';
                                            setDraggedAsset({ id: asset.id, type: selectedCategory });
                                        }}
                                        onDragEnd={() => setDraggedAsset(null)}
                                        showPath={isSearching}
                                    />
                                ))}
                            </div>
                        </div>
                    ) : isSearching ? (
                        <EmptyState icon={<SearchIcon className="w-16 h-16 opacity-30" />} title={t('noResults')} description={t('noResultsDesc', { query: searchQuery })} />
                    ) : (
                        <EmptyState
                            icon={ASSET_CATEGORIES[selectedCategory].icon}
                            title={t('noAssetsYet', { category: t(`categoriesLower.${selectedCategory}`) })}
                            description={t('noAssetsDesc', { category: t(`categoriesLower.${selectedCategory}`) })}
                            canDrop={dt => dropEffectFor(currentPath, dt) !== null}
                            onDrop={dt => handleDropOn(currentPath, dt)}
                        />
                    )}
                </div>
                </div>
            </div>

            {selectedAssetForInspector && (
                <div style={{ width: 'var(--inspector-width)' }} className="bg-[var(--bg-primary)] border-l border-[var(--border-subtle)] flex flex-col overflow-y-auto">
                    <button className="p-2 text-sm underline" onClick={()=>window.dispatchEvent(new CustomEvent('flourish:references',{detail:{query:selectedAssetForInspector.id}}))}>{t('ui:f03.link_1',"Where used and repair links")}</button>
                    <AssetInspector
                        asset={selectedAssetForInspector} assetType={selectedCategory} project={project}
                        sizeBytes={knownAssetBytes(getAssetUrl(selectedAssetForInspector),project.id,assetSizes)}
                        onClose={() => setSelectedAssetIds(new Set())}
                        onUpdate={(updates) => dispatch({ type: 'UPDATE_ASSET', payload: { assetType: selectedCategory, assetId: selectedAssetForInspector.id, updates } })}
                        onReplace={() => handleReplaceAsset(selectedAssetForInspector.id, selectedCategory)}
                        onRename={() => setRenamingId(selectedAssetForInspector.id)}
                        onDelete={() => handleDeleteAsset(selectedAssetForInspector.id, selectedAssetForInspector.name)}
                        onSaveReversed={selectedCategory === 'audio' ? () => handleSaveReversed(selectedAssetForInspector) : undefined}
                        reversing={reversingId === selectedAssetForInspector.id}
                    />
                </div>
            )}

            {selectedAssetIds.size > 1 && (
                <div style={{ width: 'var(--inspector-width)' }} className="bg-[var(--bg-primary)] border-l border-[var(--border-subtle)] flex flex-col">
                    <div className="p-4 border-b border-[var(--border-subtle)]">
                        <h3 className="text-lg font-bold text-white">{t('batchSelection')}</h3>
                    </div>
                    <div className="flex-1 p-4 space-y-4">
                        <div className="bg-[var(--bg-primary)] p-4 rounded-lg text-center">
                            <div className="text-3xl font-bold text-sky-400">{selectedAssetIds.size}</div>
                            <div className="text-sm text-[var(--text-secondary)] mt-1">{t('assetsSelected')}</div>
                        </div>
                        <button onClick={() => { setMoveMultiple(true); setShowFolderSelector(true); }} className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-sky-500/20 hover:bg-sky-500/30 text-sky-400 rounded-lg font-medium transition-all border border-sky-500/30">
                            <FolderIcon className="w-4 h-4" /> {t('moveSelected')}
                        </button>
                        <button onClick={handleDeleteSelected} className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-lg font-medium transition-all border border-red-500/30">
                            <TrashIcon className="w-4 h-4" /> {t('deleteSelected')}
                        </button>
                        <button onClick={() => setSelectedAssetIds(new Set())} className="w-full px-4 py-2 bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-white rounded-lg text-sm font-medium transition-colors">
                            {t('clearSelection')}
                        </button>
                    </div>
                </div>
            )}

            <FolderSelectorModal
                isOpen={showFolderSelector}
                assetName={moveMultiple ? t('selected', { count: selectedAssetIds.size }) : (moveAssetData?.name || '')}
                allAssets={allAssets}
                onSelect={path => {
                    if (moveMultiple) { moveAssetsTo(Array.from(selectedAssetIds), path); setSelectedAssetIds(new Set()); }
                    else if (moveAssetData) moveAssetsTo([moveAssetData.id], path);
                    setShowFolderSelector(false); setMoveAssetData(null); setMoveMultiple(false);
                }}
                onClose={() => { setShowFolderSelector(false); setMoveAssetData(null); setMoveMultiple(false); }}
            />
            <ConfirmDialog
                isOpen={showDeleteConfirm}
                title={deleteTarget?.type === 'folder' ? t('deleteFolderTitle') : deleteTarget?.type === 'multi' ? t('deleteAssetsTitle') : t('deleteAssetTitle')}
                message={
                    deleteTarget?.type === 'folder'
                        ? t('deleteFolderMsg', { name: deleteTarget.name })
                        : deleteTarget?.type === 'multi'
                            ? t('deleteAssetsMsg', { count: deleteTarget.count })
                            : t('deleteAssetMsg', { name: deleteTarget?.name })
                }
                confirmText={t('delete')} cancelText={t('cancel')} danger
                onConfirm={confirmDelete}
                onCancel={() => { setShowDeleteConfirm(false); setDeleteTarget(null); }}
            />
            {clashText && <NameClashDialog {...clashText} onChoose={resolvePendingClash} />}
        </div>
    );
};


const NameClashDialog: React.FC<{
    title: string;
    detail?: string;
    keepBothHint: string;
    mergeLabel: string;
    mergeHint: string;
    onChoose: (choice: ImportChoice | null) => void;
}> = ({ title, detail, keepBothHint, mergeLabel, mergeHint, onChoose }) => {
    const { t } = useTranslation('assets');
    const titleId = React.useId();
    const firstRef = useRef<HTMLButtonElement>(null);
    useEffect(() => { firstRef.current?.focus(); }, []);
    const choice = 'w-full text-left p-3 rounded-lg bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] border-2 border-transparent hover:border-sky-500/60 focus-visible:border-sky-500 outline-none transition-colors';
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
            onMouseDown={e => { if (e.target === e.currentTarget) onChoose(null); }}
            onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onChoose(null); } }}>
            <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="bg-[var(--bg-primary)] rounded-xl shadow-2xl w-full max-w-md border border-[var(--border-subtle)]">
                <div className="p-5 border-b border-[var(--border-subtle)]">
                    <h3 id={titleId} className="text-lg font-bold text-white break-words">{title}</h3>
                    {detail && <p className="text-sm text-[var(--text-secondary)] mt-1 break-words">{detail}</p>}
                </div>
                <div className="p-5 space-y-2">
                    <button ref={firstRef} className={choice} onClick={() => onChoose('keepBoth')}>
                        <div className="text-white font-medium text-sm">{t('clash.keepBoth', 'Keep both')}</div>
                        <div className="text-xs text-[var(--text-secondary)] mt-0.5 break-words">{keepBothHint}</div>
                    </button>
                    <button className={choice} onClick={() => onChoose('merge')}>
                        <div className="text-white font-medium text-sm">{mergeLabel}</div>
                        <div className="text-xs text-[var(--text-secondary)] mt-0.5 break-words">{mergeHint}</div>
                    </button>
                </div>
                <div className="p-5 border-t border-[var(--border-subtle)]">
                    <button onClick={() => onChoose(null)} className="w-full px-4 py-2 bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-white rounded-lg font-medium transition-colors">{t('cancel')}</button>
                </div>
            </div>
        </div>
    );
};


const AssetCard: React.FC<{
    asset: any;
    assetType: AssetType;
    viewMode: ViewMode;
    isSelected: boolean;
    isRenaming: boolean;
    onSelect: (e: React.MouseEvent) => void;
    onStartRenaming: () => void;
    onCommitRename: (name: string) => void;
    onDelete: () => void;
    onReplace: () => void;
    onMove: () => void;
    onDragStart: (e: React.DragEvent) => void;
    onDragEnd: () => void;
    showPath?: boolean;
    sizeBytes?: number;
}> = React.memo(({ asset, assetType, viewMode, isSelected, isRenaming, onSelect, onStartRenaming, onCommitRename, onDelete, onReplace, onMove, onDragStart, onDragEnd, showPath = false, sizeBytes }) => {
    const { t } = useTranslation('assets');
    const { project: cardProject } = useProject();
    const { inputProps: renameInputProps } = useInlineRename(asset.name, onCommitRename);
    const size = sizeBytes ?? knownAssetBytes(getAssetUrl(asset));
    const rImg = resolveFieldUrl(cardProject.id, asset.imageUrl) || undefined;
    const rVid = resolveFieldUrl(cardProject.id, asset.videoUrl) || undefined;

    const thumbnail = useMemo(() => {
        if (asset.imageUrl) return <img src={rImg} alt={asset.name} className="w-full h-full object-cover" loading="lazy" draggable={false} />;
        if (asset.videoUrl) return (
            <div className="w-full h-full relative">
                <TrimmedVideo src={rVid} className="w-full h-full object-cover" muted preload="metadata" trimStart={asset.trimStart} trimEnd={asset.trimEnd} />
                <div className="absolute bottom-1 right-1 bg-black/70 rounded px-1 py-0.5"><FilmIcon className="w-3 h-3 text-white" /></div>
            </div>
        );
        if (asset.audioUrl) return (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-green-500/20 to-emerald-500/20">
                <MusicalNoteIcon className="w-10 h-10 text-green-400" />
            </div>
        );
        return <div className="w-full h-full flex items-center justify-center bg-[var(--bg-secondary)]"><PhotoIcon className="w-10 h-10 text-[var(--text-muted)]" /></div>;
    }, [asset.imageUrl, asset.videoUrl, asset.audioUrl, asset.name, asset.trimStart, asset.trimEnd, rImg, rVid]);

    if (viewMode === 'grid') {
        return (
            <div
                draggable={!isRenaming} onDragStart={onDragStart} onDragEnd={onDragEnd}
                onClick={onSelect} onDoubleClick={e => { e.stopPropagation(); onStartRenaming(); }}
                className={`group relative bg-[var(--bg-primary)] rounded-lg overflow-hidden cursor-pointer border transition-all hover:shadow-lg ${
                    isSelected ? 'border-sky-500 ring-2 ring-sky-500/30 shadow-sky-500/10' : 'border-[var(--border-subtle)] hover:border-[var(--border-default)]'
                }`}
            >
                <div className={`absolute top-1.5 left-1.5 z-10 transition-opacity ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                    <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                        isSelected ? 'bg-sky-500 border-sky-500' : 'bg-[var(--bg-primary)]/80 border-slate-400 hover:border-white'
                    }`}>
                        {isSelected && <CheckIcon className="w-3 h-3 text-white" />}
                    </div>
                </div>

                <div className="aspect-square">{thumbnail}</div>

                <div className="p-2">
                    {isRenaming ? (
                        <input type="text" {...renameInputProps}
                            className="w-full bg-[var(--bg-primary)] text-white px-2 py-1 rounded text-xs outline-none ring-2 ring-sky-500" />
                    ) : (
                        <>
                            <div className="text-xs text-white truncate font-medium" title={asset.name}>{asset.name}</div>
                            {(size !== undefined || (showPath && asset.path)) && (
                                <div className="flex items-center gap-1 mt-0.5">
                                    {size !== undefined && <span className="text-[10px] text-[var(--text-muted)]">{formatFileSize(size)}</span>}
                                    {size !== undefined && showPath && asset.path && <span className="text-[10px] text-slate-600">·</span>}
                                    {showPath && asset.path && <span className="text-[10px] text-[var(--text-muted)] truncate" title={asset.path}>{asset.path}</span>}
                                </div>
                            )}
                        </>
                    )}
                </div>

                <div className="absolute top-1.5 right-1.5 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <ActionBtn icon={<UploadIcon className="w-3 h-3" />} title={t('replace')} onClick={onReplace} color="hover:text-amber-400" />
                    <ActionBtn icon={<FolderIcon className="w-3 h-3" />} title={t('move')} onClick={onMove} color="hover:text-yellow-400" />
                    <ActionBtn icon={<PencilIcon className="w-3 h-3" />} title={t('rename')} onClick={onStartRenaming} color="hover:text-sky-400" />
                    <ActionBtn icon={<TrashIcon className="w-3 h-3" />} title={t('delete')} onClick={onDelete} color="hover:text-red-400" />
                </div>
            </div>
        );
    }

    return (
        <div
            draggable={!isRenaming} onDragStart={onDragStart} onDragEnd={onDragEnd}
            onClick={onSelect} onDoubleClick={e => { e.stopPropagation(); onStartRenaming(); }}
            className={`group flex items-center gap-3 bg-[var(--bg-primary)] rounded-lg p-2 cursor-pointer border transition-all ${
                isSelected ? 'border-sky-500 ring-2 ring-sky-500/30' : 'border-[var(--border-subtle)] hover:border-[var(--border-default)]'
            }`}
        >
            <div className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                isSelected ? 'bg-sky-500 border-sky-500' : 'bg-[var(--bg-primary)] border-[var(--border-default)] group-hover:border-slate-400'
            }`}>
                {isSelected && <CheckIcon className="w-3 h-3 text-white" />}
            </div>

            <div className="w-10 h-10 rounded overflow-hidden flex-shrink-0">{thumbnail}</div>

            <div className="flex-1 min-w-0">
                {isRenaming ? (
                    <input type="text" {...renameInputProps}
                        className="w-full bg-[var(--bg-primary)] text-white px-2 py-1 rounded text-sm outline-none ring-2 ring-sky-500" />
                ) : (
                    <>
                        <div className="text-sm text-white truncate font-medium">{asset.name}</div>
                        <div className="flex items-center gap-2 mt-0.5">
                            {size !== undefined && <span className="text-xs text-[var(--text-muted)]">{formatFileSize(size)}</span>}
                            <span className="text-xs text-slate-600 capitalize">{assetType.slice(0, -1)}</span>
                            {showPath && asset.path && (
                                <span className="text-xs text-[var(--text-muted)] truncate" title={asset.path}><FolderIcon className="w-3 h-3 inline mr-0.5" />{asset.path}</span>
                            )}
                        </div>
                    </>
                )}
            </div>

            <div className="flex items-center gap-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                <ActionBtn icon={<UploadIcon className="w-3.5 h-3.5" />} title={t('replace')} onClick={onReplace} color="hover:text-amber-400" />
                <ActionBtn icon={<FolderIcon className="w-3.5 h-3.5" />} title={t('move')} onClick={onMove} color="hover:text-yellow-400" />
                <ActionBtn icon={<PencilIcon className="w-3.5 h-3.5" />} title={t('rename')} onClick={onStartRenaming} color="hover:text-sky-400" />
                <ActionBtn icon={<TrashIcon className="w-3.5 h-3.5" />} title={t('delete')} onClick={onDelete} color="hover:text-red-400" />
            </div>
        </div>
    );
});


const ActionBtn: React.FC<{ icon: React.ReactNode; title: string; onClick: (e?: any) => void; color: string }> = ({ icon, title, onClick, color }) => (
    <button onClick={e => { e.stopPropagation(); onClick(e); }} className={`p-1 rounded bg-[var(--bg-primary)]/80 text-[var(--text-secondary)] ${color} transition-colors`} title={title}>
        {icon}
    </button>
);


const FolderCard: React.FC<{
    folder: DirectoryNode;
    viewMode: ViewMode;
    isRenaming: boolean;
    onClick: () => void;
    onStartRenaming: () => void;
    onCommitRename: (name: string) => void;
    onDelete: () => void;
    dropEffectFor: (path: string, dt: DataTransfer) => 'move' | 'copy' | null;
    onDropOn: (path: string, dt: DataTransfer) => void;
    onFolderDragStart: () => void;
    onFolderDragEnd: () => void;
}> = React.memo(({ folder, viewMode, isRenaming, onClick, onStartRenaming, onCommitRename, onDelete, dropEffectFor, onDropOn, onFolderDragStart, onFolderDragEnd }) => {
    const { t } = useTranslation('assets');
    const [isHovering, setIsHovering] = useState(false);
    const { inputProps: renameInputProps } = useInlineRename(folder.name, onCommitRename);
    const totalAssets = folder.assets.length + folder.children.reduce((acc, c) => acc + c.assets.length, 0);

    const handleClick = () => { if (!isRenaming) onClick(); };

    const handleDragOver = (e: React.DragEvent) => {
        const effect = dropEffectFor(folder.path, e.dataTransfer);
        if (!effect) return;
        e.preventDefault(); e.stopPropagation();
        e.dataTransfer.dropEffect = effect;
        setIsHovering(true);
    };
    const handleDragLeave = (e: React.DragEvent) => { if (pointerLeft(e)) setIsHovering(false); };
    const handleDrop = (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); setIsHovering(false); onDropOn(folder.path, e.dataTransfer); };
    const dragProps = {
        draggable: !isRenaming,
        onDragStart: (e: React.DragEvent) => { e.dataTransfer.setData(FOLDER_DRAG, folder.path); e.dataTransfer.effectAllowed = 'move'; onFolderDragStart(); },
        onDragEnd: () => { setIsHovering(false); onFolderDragEnd(); },
    };

    if (viewMode === 'grid') {
        return (
            <div
                {...dragProps}
                onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}
                onClick={handleClick} onDoubleClick={e => { e.stopPropagation(); onStartRenaming(); }}
                className={`group relative bg-[var(--bg-primary)] rounded-lg p-3 cursor-pointer border transition-all ${
                    isHovering ? 'border-sky-500 bg-sky-500/10 ring-2 ring-sky-500/50' : 'border-[var(--border-subtle)] hover:border-sky-500/50'
                }`}
            >
                <div className="flex flex-col items-center text-center">
                    <FolderIcon className={`w-10 h-10 mb-1.5 ${isHovering ? 'text-sky-400' : 'text-yellow-500'}`} />
                    {isRenaming ? (
                        <input type="text" {...renameInputProps}
                            className="w-full bg-[var(--bg-primary)] text-white px-2 py-1 rounded text-xs outline-none ring-2 ring-sky-500 text-center" />
                    ) : (
                        <div className="font-medium text-white text-xs truncate w-full">{folder.name}</div>
                    )}
                    <div className="text-[10px] text-[var(--text-secondary)] mt-0.5">{t('items', { count: totalAssets })}</div>
                </div>
                {!isRenaming && (
                    <div className="absolute top-1.5 right-1.5 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={e => { e.stopPropagation(); onStartRenaming(); }} className="p-1 rounded bg-[var(--bg-primary)]/80 text-[var(--text-secondary)] hover:text-sky-400 transition-colors" title={t('rename')}>
                            <PencilIcon className="w-3 h-3" />
                        </button>
                        <button onClick={e => { e.stopPropagation(); onDelete(); }} className="p-1 rounded bg-[var(--bg-primary)]/80 text-[var(--text-secondary)] hover:text-red-400 transition-colors" title={t('deleteFolderAction')}>
                            <TrashIcon className="w-3 h-3" />
                        </button>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div
            {...dragProps}
            onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}
            onClick={handleClick} onDoubleClick={e => { e.stopPropagation(); onStartRenaming(); }}
            className={`group flex items-center gap-3 bg-[var(--bg-primary)] rounded-lg p-2 cursor-pointer border transition-all ${
                isHovering ? 'border-sky-500 bg-sky-500/10 ring-2 ring-sky-500/50' : 'border-[var(--border-subtle)] hover:border-sky-500/50'
            }`}
        >
            <FolderIcon className={`w-8 h-8 flex-shrink-0 ${isHovering ? 'text-sky-400' : 'text-yellow-500'}`} />
            <div className="flex-1 min-w-0">
                {isRenaming ? (
                    <input type="text" {...renameInputProps}
                        className="w-full bg-[var(--bg-primary)] text-white px-2 py-1 rounded text-sm outline-none ring-2 ring-sky-500" />
                ) : (
                    <>
                        <div className="font-medium text-white text-sm truncate">{folder.name}</div>
                        <div className="text-xs text-[var(--text-secondary)]">{t('items', { count: totalAssets })}</div>
                    </>
                )}
            </div>
            {!isRenaming && (
                <>
                    <button onClick={e => { e.stopPropagation(); onStartRenaming(); }} className="p-1 text-[var(--text-secondary)] hover:text-sky-400 opacity-0 group-hover:opacity-100 transition-opacity" title={t('rename')}>
                        <PencilIcon className="w-4 h-4" />
                    </button>
                    <button onClick={e => { e.stopPropagation(); onDelete(); }} className="p-1 text-[var(--text-secondary)] hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity" title={t('deleteFolderAction')}>
                        <TrashIcon className="w-4 h-4" />
                    </button>
                    <ChevronRightIcon className="w-4 h-4 text-[var(--text-muted)]" />
                </>
            )}
        </div>
    );
});


const EmptyState: React.FC<{
    icon: React.ReactNode;
    title: string;
    description: string;
    canDrop?: (dt: DataTransfer) => boolean;
    onDrop?: (dt: DataTransfer) => void;
}> = ({ icon, title, description, canDrop, onDrop }) => {
    const { t } = useTranslation('assets');
    const [isDragOver, setIsDragOver] = useState(false);
    return (
        <div
            className="flex-1 flex items-center justify-center min-h-[300px]"
            onDragOver={e => { if (onDrop && (!canDrop || canDrop(e.dataTransfer))) { e.preventDefault(); e.stopPropagation(); setIsDragOver(true); } }}
            onDragLeave={e => { if (onDrop && pointerLeft(e)) setIsDragOver(false); }}
            onDrop={e => { if (!onDrop) return; e.preventDefault(); e.stopPropagation(); setIsDragOver(false); onDrop(e.dataTransfer); }}
        >
            <div className={`text-center max-w-sm p-8 rounded-xl border-2 border-dashed transition-all ${
                isDragOver ? 'border-sky-400 bg-sky-500/10 scale-105' : onDrop ? 'border-[var(--border-default)] hover:border-[var(--border-default)]' : 'border-transparent'
            }`}>
                <div className={`flex justify-center mb-4 ${isDragOver ? 'text-sky-400' : 'text-slate-600'}`}>
                    {React.cloneElement(icon as React.ReactElement, { className: 'w-16 h-16' } as any)}
                </div>
                <h3 className="text-lg font-bold text-white mb-1">{title}</h3>
                <p className="text-[var(--text-secondary)] text-sm">{description}</p>
                {onDrop && <p className={`text-xs mt-3 ${isDragOver ? 'text-sky-300' : 'text-[var(--text-muted)]'}`}>{isDragOver ? t('dropFilesHere') : t('dragDropHere')}</p>}
            </div>
        </div>
    );
};


const UploadButton: React.FC<{
    progress: { current: number; total: number } | null;
    onClick: () => void;
}> = ({ progress, onClick }) => {
    const { t } = useTranslation('assets');
    return (
        <button onClick={onClick} disabled={!!progress}
            title={t('uploadHint', 'Add pictures, sounds and videos. You can also drag files or whole folders here.')}
            className="relative flex items-center gap-1.5 px-4 py-1.5 bg-gradient-to-r from-sky-500 to-purple-500 hover:from-sky-600 hover:to-purple-600 text-white rounded-lg text-sm font-medium transition-all disabled:opacity-80 disabled:cursor-wait overflow-hidden whitespace-nowrap"
        >
            {progress && (
                <div className="absolute inset-y-0 left-0 bg-white/20 transition-all" style={{ width: `${Math.round((progress.current / progress.total) * 100)}%` }} />
            )}
            <span className="relative flex items-center gap-1.5">
                {progress ? (
                    <>
                        <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        {`${progress.current}/${progress.total}`}
                    </>
                ) : (
                    <><PlusIcon className="w-4 h-4" /> {t('upload')}</>
                )}
            </span>
        </button>
    );
};


const AssetInspector: React.FC<{
    asset: any;
    assetType: AssetType;
    project: VNProject;
    sizeBytes?:number;
    onClose: () => void;
    onUpdate: (updates: any) => void;
    onReplace: () => void;
    onRename: () => void;
    onDelete: () => void;
    onSaveReversed?: () => void;
    reversing?: boolean;
}> = ({ asset, assetType, project, sizeBytes, onClose, onUpdate, onReplace, onRename, onDelete, onSaveReversed, reversing }) => {
    const { t } = useTranslation('assets');
    const size = sizeBytes ?? knownAssetBytes(getAssetUrl(asset));
    const usage = useMemo(() => assetReferenceUsage(project, assetType, asset.id), [project, assetType, asset.id]);

    return (
        <div className="flex flex-col h-full">
            <div className="p-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <h3 className="text-sm font-bold text-white truncate flex-1" title={asset.name}>{asset.name}</h3>
                <button onClick={onClose} className="p-1 text-[var(--text-secondary)] hover:text-white transition-colors ml-2" title={t('close')}><XMarkIcon className="w-4 h-4" /></button>
            </div>

            <div className="flex-1 p-3 overflow-y-auto space-y-4">
                {(asset.imageUrl || asset.videoUrl) && (
                    <div className="bg-[var(--bg-primary)] rounded-lg overflow-hidden">
                        {asset.videoUrl
                            ? <TrimmedVideo src={resolveFieldUrl(project.id, asset.videoUrl) || undefined} controls loop={asset.loop} trimStart={asset.trimStart} trimEnd={asset.trimEnd} className="w-full rounded-lg" />
                            : <img src={resolveFieldUrl(project.id, asset.imageUrl) || undefined} alt={asset.name} className="w-full rounded-lg object-contain max-h-[300px]" draggable={false} />
                        }
                    </div>
                )}

                {asset.videoUrl && (
                    <div className="bg-[var(--bg-primary)] rounded-lg p-3">
                        <VideoTrimFields label={t('defaultTrim', 'Default trim (seconds)')} start={asset.trimStart} end={asset.trimEnd}
                            onChange={patch => onUpdate(patch)} />
                        <p className="text-[10px] text-[var(--text-muted)] mt-1">{t('defaultTrimHint', 'Applies to every use of this video unless a command/element overrides it.')}</p>
                    </div>
                )}
                {asset.audioUrl && (
                    <div className="bg-[var(--bg-primary)] p-3 rounded-lg">
                        <div className="flex items-center justify-center mb-3">
                            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-green-500/20 to-emerald-500/20 flex items-center justify-center">
                                <MusicalNoteIcon className="w-8 h-8 text-green-400" />
                            </div>
                        </div>
                        <audio src={resolveFieldUrl(project.id, asset.audioUrl) || undefined} controls className="w-full" />
                    </div>
                )}
                {asset.audioUrl && (
                    <div className="bg-[var(--bg-primary)] rounded-lg p-3">
                        <h4 className="text-xs font-semibold text-[var(--text-muted)] mb-2 uppercase tracking-wider">{t('defaultShaping', 'Default sound shaping')}</h4>
                        <AudioAdjustFields
                            isAssetDefault
                            value={asset.audioAdjust}
                            onChange={next => onUpdate({ audioAdjust: next })}
                            allowReverse
                            project={project}
                            audioId={asset.id}
                        />
                        <p className="text-[10px] text-[var(--text-muted)] mt-1">{t('defaultShapingHint', 'Applies wherever this sound is used, unless a command or button sets its own. "Play backwards" only affects sound effects and voices — music always plays forward.')}</p>
                    </div>
                )}
                {asset.audioUrl && onSaveReversed && (
                    <div className="bg-[var(--bg-primary)] rounded-lg p-3">
                        <button
                            onClick={onSaveReversed}
                            disabled={reversing}
                            className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-wait text-white text-xs font-semibold px-2 py-2 rounded-lg transition-colors"
                        >
                            {reversing ? t('reversing', 'Reversing…') : t('reverseCopy', '⏪ Save a reversed copy')}
                        </button>
                        <p className="text-[10px] text-[var(--text-muted)] mt-1">{t('reverseCopyHint', 'Makes a new sound in your assets that plays backwards. The copy works everywhere — including as music. This only works for WAV files.')}</p>
                    </div>
                )}

                <div className="grid grid-cols-3 gap-1.5">
                    <button onClick={onReplace} className="flex flex-col items-center gap-1 p-2 bg-[var(--bg-primary)] hover:bg-[var(--bg-secondary)] rounded-lg transition-colors" title={t('replaceFile')}>
                        <UploadIcon className="w-4 h-4 text-amber-400" /><span className="text-[10px] text-[var(--text-secondary)]">{t('replace')}</span>
                    </button>
                    <button onClick={onRename} className="flex flex-col items-center gap-1 p-2 bg-[var(--bg-primary)] hover:bg-[var(--bg-secondary)] rounded-lg transition-colors" title={t('rename')}>
                        <PencilIcon className="w-4 h-4 text-sky-400" /><span className="text-[10px] text-[var(--text-secondary)]">{t('rename')}</span>
                    </button>
                    <button onClick={onDelete} className="flex flex-col items-center gap-1 p-2 bg-[var(--bg-primary)] hover:bg-red-500/10 rounded-lg transition-colors" title={t('delete')}>
                        <TrashIcon className="w-4 h-4 text-red-400" /><span className="text-[10px] text-[var(--text-secondary)]">{t('delete')}</span>
                    </button>
                </div>

                <div>
                    <h4 className="text-xs font-semibold text-[var(--text-muted)] mb-2 uppercase tracking-wider">{t('details')}</h4>
                    <div className="bg-[var(--bg-primary)] rounded-lg divide-y divide-slate-800">
                        <MetaRow label={t('metaType')} value={assetType.slice(0, -1)} />
                        <MetaRow label={t('metaSize')} value={size===undefined?t('ui:f03.unknownSize','Unknown — checked when saving or building'):formatFileSize(size)} />
                        <MetaRow label={t('metaId')} value={asset.id} mono />
                        {asset.path && <MetaRow label={t('metaPath')} value={asset.path} mono />}
                    </div>
                </div>

                <div>
                    <h4 className="text-xs font-semibold text-[var(--text-muted)] mb-2 uppercase tracking-wider">{t('ui:f03.recognizedAssetUses','Recognized reference fields')} ({usage.length})</h4>
                    {usage.length > 0 ? (
                        <div className="bg-[var(--bg-primary)] rounded-lg divide-y divide-slate-800 max-h-[200px] overflow-y-auto">
                            {usage.map((ref, i) => (
                                <button key={i} className="px-3 py-2 flex items-center gap-2 w-full text-left" onClick={()=>window.dispatchEvent(new CustomEvent('flourish:reference-location',{detail:ref.path}))}>
                                    <span className="text-xs text-white truncate flex-1">{ref.location}</span>
                                    <span className="text-xs text-[var(--text-muted)] truncate">{ref.detail}</span>
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div className="bg-[var(--bg-primary)] rounded-lg p-3"><p className="text-xs text-[var(--text-muted)] italic text-center">{t('ui:f03.noRecognizedUses','No recognized references. Scripts or extension data may still use this asset.')}</p></div>
                    )}
                </div>
            </div>
        </div>
    );
};

const MetaRow: React.FC<{ label: string; value: string; mono?: boolean }> = ({ label, value, mono }) => (
    <div className="px-3 py-2 flex items-center justify-between gap-2">
        <span className="text-xs text-[var(--text-secondary)] flex-shrink-0">{label}</span>
        <span className={`text-xs text-white truncate ${mono ? 'font-mono text-[10px]' : ''}`} title={value}>{value}</span>
    </div>
);


const FolderSelectorModal: React.FC<{
    isOpen: boolean;
    assetName: string;
    allAssets: any[];
    onSelect: (path: string) => void;
    onClose: () => void;
}> = ({ isOpen, assetName, allAssets, onSelect, onClose }) => {
    const { t } = useTranslation('assets');
    const [selectedPath, setSelectedPath] = useState('');
    const [customPath, setCustomPath] = useState('');
    const [showCustomInput, setShowCustomInput] = useState(false);

    if (!isOpen) return null;

    const folderPaths = new Set<string>(['']);
    allAssets.forEach(asset => {
        if (asset.path) {
            const parts = (asset.path as string).split('/').filter((p: string) => p);
            let acc = '';
            parts.forEach((p: string) => { acc = acc ? `${acc}/${p}` : p; folderPaths.add(acc); });
        }
    });

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="bg-[var(--bg-primary)] rounded-xl shadow-2xl w-full max-w-md border border-[var(--border-subtle)]" onClick={e => e.stopPropagation()}>
                <div className="p-5 border-b border-[var(--border-subtle)]">
                    <h3 className="text-lg font-bold text-white">{t('moveAsset')}</h3>
                    <p className="text-[var(--text-secondary)] text-sm mt-1">{t('moveAssetTo', { name: assetName })}</p>
                </div>

                <div className="p-5 space-y-3 max-h-80 overflow-y-auto">
                    {!showCustomInput ? (
                        <>
                            {Array.from(folderPaths).sort().map(path => (
                                <button key={path} onClick={() => setSelectedPath(path)}
                                    className={`w-full text-left p-3 rounded-lg flex items-center gap-3 transition-all ${
                                        selectedPath === path ? 'bg-sky-500/20 border-2 border-sky-500' : 'bg-[var(--bg-secondary)] border-2 border-transparent hover:bg-[var(--bg-tertiary)]'
                                    }`}>
                                    <FolderIcon className="w-5 h-5 text-yellow-500 flex-shrink-0" />
                                    <span className="text-white text-sm font-medium">{path || t('root')}</span>
                                </button>
                            ))}
                            <button onClick={() => setShowCustomInput(true)} className="w-full p-3 rounded-lg bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-white text-sm font-medium flex items-center justify-center gap-2">
                                <PlusIcon className="w-4 h-4" /> {t('newFolderPath')}
                            </button>
                        </>
                    ) : (
                        <div className="space-y-3">
                            <label className="block text-sm font-medium text-[var(--text-secondary)]">{t('customPath')}</label>
                            <input type="text" value={customPath} onChange={e => setCustomPath(e.target.value)} placeholder={t('customPathPlaceholder')}
                                className="w-full bg-[var(--bg-primary)] text-white px-4 py-2 rounded-lg outline-none focus:ring-2 focus:ring-[var(--accent-lavender)]" autoFocus />
                            <button onClick={() => setShowCustomInput(false)} className="text-sky-400 hover:text-sky-300 text-sm font-medium">{t('backToFolderList')}</button>
                        </div>
                    )}
                </div>

                <div className="p-5 border-t border-[var(--border-subtle)] flex items-center gap-3">
                    <button onClick={onClose} className="flex-1 px-4 py-2 bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-white rounded-lg font-medium transition-colors">{t('cancel')}</button>
                    <button onClick={() => onSelect(showCustomInput ? customPath.trim() : selectedPath)}
                        className="flex-1 px-4 py-2 bg-gradient-to-r from-sky-500 to-purple-500 hover:from-sky-600 hover:to-purple-600 text-white rounded-lg font-medium transition-all">
                        {t('moveHere')}
                    </button>
                </div>
            </div>
        </div>
    );
};


const ConfirmDialog: React.FC<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    danger?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}> = ({ isOpen, title, message, confirmText = 'Confirm', cancelText = 'Cancel', danger = false, onConfirm, onCancel }) => {
    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onMouseDown={e => { if (e.target === e.currentTarget) onCancel(); }}>
            <div className="bg-[var(--bg-primary)] rounded-xl shadow-2xl w-full max-w-md border border-[var(--border-subtle)]" onClick={e => e.stopPropagation()}>
                <div className="p-5 border-b border-[var(--border-subtle)]"><h3 className="text-lg font-bold text-white">{title}</h3></div>
                <div className="p-5"><p className="text-[var(--text-primary)]">{message}</p></div>
                <div className="p-5 border-t border-[var(--border-subtle)] flex items-center gap-3">
                    <button onClick={onCancel} className="flex-1 px-4 py-2 bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-white rounded-lg font-medium transition-colors">{cancelText}</button>
                    <button onClick={onConfirm}
                        className={`flex-1 px-4 py-2 rounded-lg font-medium transition-all ${
                            danger ? 'bg-red-500 hover:bg-red-600 text-white' : 'bg-gradient-to-r from-sky-500 to-purple-500 hover:from-sky-600 hover:to-purple-600 text-white'
                        }`}>
                        {confirmText}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default React.memo(AssetManager);
