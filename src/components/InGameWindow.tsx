import React from 'react';
import { useProject } from '../contexts/ProjectContext';
import InGameUIEditor from './InGameUIEditor';

const InGameWindow: React.FC<{ part: 'canvas' | 'properties' }> = ({ part }) => {
    const { project } = useProject();
    return (
        <div className="h-screen w-screen overflow-hidden bg-[var(--bg-primary)]">
            <InGameUIEditor
                project={project}
                showTree={false}
                showCanvas={part === 'canvas'}
                showProperties={part === 'properties'}
            />
        </div>
    );
};

export default InGameWindow;
