import { VariableInspector } from './VariableManager';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../contexts/ProjectContext';
import { VNID } from '../types';
import Panel from './ui/Panel';
import { TrashIcon } from './icons';

const VariablePropertiesEditor: React.FC<{
    selectedVariableId: VNID;
    setSelectedVariableId: (id: VNID | null) => void;
}> = ({ selectedVariableId, setSelectedVariableId }) => {
    const { t } = useTranslation('components');
    const { project, dispatch } = useProject();
    const variable = project.variables[selectedVariableId];

    if (!variable) {
        return (
            <Panel title={t('varProps.propertiesTitle')} className="w-72 min-w-[280px] max-w-[320px] flex-shrink-0 h-full">
                <div className="flex items-center justify-center h-full text-[var(--text-muted)] text-xs italic">
                    <p>{t('varProps.notFound')}</p>
                </div>
            </Panel>
        );
    }

    const updateVariable = (updates: Partial<typeof variable>) => {
        dispatch({type:'UPDATE_VARIABLE',payload:{variableId:selectedVariableId,updates}});
    };
    const handleDelete = () => {
        if((dispatch({type:'DELETE_VARIABLE',payload:{variableId:selectedVariableId}}) as unknown)!==false)setSelectedVariableId(null);
    };

    return (
        <Panel title={t('varProps.variableTitle', { name: variable.name })} className="w-72 min-w-[280px] max-w-[320px] flex-shrink-0 h-full">
            <div className="flex flex-col h-full">
                <VariableInspector variableId={selectedVariableId} project={project} onUpdate={updateVariable} onJumpToUsage={location => window.dispatchEvent(new CustomEvent('flourish:variable-usage', {detail:location}))} />
                <div className="pt-4 mt-auto">
                    <button onClick={handleDelete} className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-1 px-2 rounded-lg flex items-center justify-center gap-1 transition-colors">
                        <TrashIcon/> {t('varProps.deleteVariable')}
                    </button>
                </div>
            </div>
        </Panel>
    );
};

export default VariablePropertiesEditor;
