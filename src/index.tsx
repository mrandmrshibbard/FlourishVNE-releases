import './bootstrap/offlineStyles';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ThemeProvider } from './contexts/ThemeContext';
import './i18n';
import './index.css';
import './styles/editor-accessibility.css';
import './styles/editor-canvas-controls.css';
import { installEditorReadability } from './features/accessibility/editorReadability';
import './styles/templates.css';
import { pluginManager } from './features/plugins/PluginManagerService';
import { installPluginApproval } from './features/plugins/pluginApproval';
import { setScriptTransport } from './features/scripting/scriptSandbox';
import { createScriptFrameTransport } from './features/scripting/scriptFrameTransport';

const rootElement = document.getElementById('root');
if (!rootElement) {
    throw new Error("Could not find root element to mount to");
}

installEditorReadability();
installPluginApproval(pluginManager);
setScriptTransport(createScriptFrameTransport());
const root = ReactDOM.createRoot(rootElement);
root.render(
    <React.StrictMode>
        <ThemeProvider>
            <App />
        </ThemeProvider>
    </React.StrictMode>
);
