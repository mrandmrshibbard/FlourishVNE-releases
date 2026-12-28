import fileSaverSource from '../vendor/offline/file-saver-2.0.5.js?raw';

export function saveFileAs(blob: Blob, filename: string): void {
    const host = window as typeof window & { saveAs?: (blob: Blob, filename: string) => void };
    if (typeof host.saveAs !== 'function') {
        const script = document.createElement('script');
        script.textContent = fileSaverSource;
        document.head.appendChild(script);
        script.remove();
    }
    if (typeof host.saveAs !== 'function') {
        throw new Error('The installed file-saving resource could not start. Please repair the Flourish installation.');
    }
    host.saveAs(blob, filename);
}
