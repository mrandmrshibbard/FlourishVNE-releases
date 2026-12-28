import React from 'react';
import { PropertyQuery } from './PropertyExplorer';

export const CollapsibleSection: React.FC<{
    title: string;
    defaultOpen?: boolean;
    badge?: string;
    summary?: string;
    glyph?: React.ReactNode;
    hint?: string;
    action?: React.ReactNode;
    children: React.ReactNode;
}> = ({ title, defaultOpen = false, badge, summary, glyph, hint, action, children }) => {
    const [expanded, setIsOpen] = React.useState(defaultOpen);
    const query = React.useContext(PropertyQuery);
    const isOpen = expanded || !!query.trim();
    const contentId=React.useId();
    return (
        <div className="rounded-lg overflow-hidden border border-slate-700/60">
            <div className="flex items-center">
                <button
                    type="button" aria-expanded={isOpen} aria-controls={contentId} title={summary?`${title}: ${summary}`:title}
                    onClick={() => setIsOpen(!isOpen)}
                    className="flex-1 min-w-0 flex items-center gap-2 px-3 py-2 hover:bg-slate-700/30 transition-colors text-left"
                >
                    <span className={`text-[10px] text-slate-500 transition-transform flex-shrink-0 ${isOpen ? 'rotate-90' : ''}`}>▶</span>
                    {glyph && <span className="text-xs flex-shrink-0">{glyph}</span>}
                    <span className="text-sm font-semibold text-[var(--text-primary)] break-words">{title}</span>
                    {!isOpen && summary && (
                        <span className="text-xs text-[var(--text-secondary)] break-words ml-auto pl-2">{summary}</span>
                    )}
                    {badge && <span className={`text-[10px] px-1.5 py-0.5 rounded-full bg-slate-700 text-slate-400 ${(!isOpen && summary) ? '' : 'ml-auto'}`}>{badge}</span>}
                </button>
                {action && <div className="flex-shrink-0 pr-2 pl-1">{action}</div>}
            </div>
            {hint && !isOpen && <p className="text-sm text-[var(--text-secondary)] px-3 pb-2 -mt-1">{hint}</p>}
            {isOpen && <div id={contentId} className="px-3 pb-3 border-t border-slate-700/40 pt-2">{children}</div>}
        </div>
    );
};

export default CollapsibleSection;
