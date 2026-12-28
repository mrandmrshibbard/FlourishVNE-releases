
const { contextBridge, ipcRenderer } = require('electron');
const Store = require('electron-store');

const store = new Store({
    name: 'game-saves',
    encryptionKey: 'flourish-vne-game-saves'
});

contextBridge.exposeInMainWorld('electronAPI', {
    saveGame: (key, data) => {
        try {
            store.set(key, data);
            return true;
        } catch (error) {
            console.error('Save failed:', error);
            return false;
        }
    },

    loadGame: (key) => {
        try {
            return store.get(key, null);
        } catch (error) {
            console.error('Load failed:', error);
            return null;
        }
    },

    deleteSave: (key) => {
        try {
            store.delete(key);
            return true;
        } catch (error) {
            console.error('Delete failed:', error);
            return false;
        }
    },

    getAllKeys: () => {
        try {
            return Object.keys(store.store);
        } catch (error) {
            console.error('Get keys failed:', error);
            return [];
        }
    },

    clearAll: () => {
        try {
            store.clear();
            return true;
        } catch (error) {
            console.error('Clear failed:', error);
            return false;
        }
    },

    has: (key) => {
        return store.has(key);
    },

    quitApp: () => {
        ipcRenderer.send('app-quit');
    },

    storage: {
        setItem: async (key, value) => {
            store.set(key, value);
        },
        getItem: async (key) => {
            const val = store.get(key);
            return typeof val === 'undefined' ? null : val;
        },
        removeItem: async (key) => {
            store.delete(key);
        },
        clear: async () => {
            store.clear();
        },
        keys: async () => {
            return Object.keys(store.store);
        }
    }
});
