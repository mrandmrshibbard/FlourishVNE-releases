import { useEffect, useState } from 'react';
import { accessibilityManager } from './AccessibilityManager';

export function useEditorAccessibility() {
    const [preferences, setPreferences] = useState(() => accessibilityManager.getPreferences());
    useEffect(() => accessibilityManager.subscribe(() => setPreferences(accessibilityManager.getPreferences())), []);
    return preferences;
}
