
import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ContextPanel, ContextSuggestion, ContextAction } from '../../types/context-panels';
import { ContextPanelService } from '../../features/context-panels/ContextPanelService';
import { VNID } from '../../types';
import { LightBulbIcon, XMarkIcon, ChevronDownIcon, ChevronRightIcon, ChevronUpIcon } from '../icons';

const panelService = new ContextPanelService();

export interface ContextPanelManagerProps {
  currentContext?: {
    activeTab: string;
    selectedItems?: string[];
    currentScene?: VNID;
    currentCharacter?: VNID;
    currentCommand?: VNID;
    currentVariable?: VNID;
  };
  availablePanels?: string[];
  defaultExpanded?: boolean;
  minPanelWidth?: number;
  maxPanelWidth?: number;
  position?: 'left' | 'right';
  onSuggestionClick?: (suggestion: ContextSuggestion) => void;
  onPanelAction?: (action: string, data?: any) => void;
}

interface PanelState {
  expanded: Record<string, boolean>;
  widths: Record<string, number>;
  order: string[];
}

export const ContextPanelManager: React.FC<ContextPanelManagerProps> = ({
  currentContext = {
    activeTab: '',
    selectedItems: [],
    currentScene: undefined,
    currentCharacter: undefined,
    currentCommand: undefined,
    currentVariable: undefined
  },
  availablePanels,
  defaultExpanded = true,
  minPanelWidth = 250,
  maxPanelWidth = 600,
  position = 'right',
  onSuggestionClick,
  onPanelAction
}) => {
  const { t } = useTranslation('contextPanels');
  const [panelState, setPanelState] = useState<PanelState>(() => {
    const saved = localStorage.getItem('flourish_panel_state');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return {
      expanded: {},
      widths: {},
      order: []
    };
  });

  const [activePanels, setActivePanels] = useState<ContextPanel[]>([]);
  const [suggestions, setSuggestions] = useState<ContextSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [, setIconMap] = useState<Record<string, string>>({});

  useEffect(() => {
    updatePanelsForContext();
  }, [currentContext.activeTab, currentContext.currentScene, currentContext.currentCharacter]);

  useEffect(() => {
    localStorage.setItem('flourish_panel_state', JSON.stringify(panelState));
  }, [panelState]);

  const updatePanelsForContext = useCallback(() => {
    setIsLoading(true);
    try {
      panelService.updateEditorState({
        activeTab: currentContext.activeTab,
        selectedItems: currentContext.selectedItems || [],
        currentScene: currentContext.currentScene,
        currentCharacter: currentContext.currentCharacter,
        currentCommand: currentContext.currentCommand,
        currentVariable: currentContext.currentVariable
      });
      
      const panels = panelService.getActivePanels();
      
      const filtered = availablePanels
        ? panels.filter(p => availablePanels.includes(p.id))
        : panels;

      setActivePanels(filtered);

      const analysis = panelService.analyzeCurrentContext();
      setSuggestions(analysis.suggestions);

      setPanelState(prev => {
        const expanded = { ...prev.expanded };
        const widths = { ...prev.widths };
        const order = [...prev.order];

        filtered.forEach(panel => {
          if (!(panel.id in expanded)) {
            expanded[panel.id] = !panel.isCollapsed;
          }
          if (!(panel.id in widths)) {
            widths[panel.id] = panel.position.width || 300;
          }
          if (!order.includes(panel.id)) {
            order.push(panel.id);
          }
        });

        return { expanded, widths, order };
      });
    } catch (error) {
      console.error('Failed to update panels:', error);
    } finally {
      setIsLoading(false);
    }
  }, [currentContext, availablePanels]);

  const togglePanel = useCallback((panelId: string) => {
    setPanelState(prev => ({
      ...prev,
      expanded: {
        ...prev.expanded,
        [panelId]: !prev.expanded[panelId]
      }
    }));
  }, []);

  const resizePanel = useCallback((panelId: string, width: number) => {
    const clampedWidth = Math.max(minPanelWidth, Math.min(maxPanelWidth, width));
    setPanelState(prev => ({
      ...prev,
      widths: {
        ...prev.widths,
        [panelId]: clampedWidth
      }
    }));
  }, [minPanelWidth, maxPanelWidth]);

  const reorderPanels = useCallback((fromIndex: number, toIndex: number) => {
    setPanelState(prev => {
      const order = [...prev.order];
      const [removed] = order.splice(fromIndex, 1);
      order.splice(toIndex, 0, removed);
      return { ...prev, order };
    });
  }, []);

  const handleSuggestionClick = useCallback((suggestion: ContextSuggestion) => {
    onSuggestionClick?.(suggestion);
    
    if (suggestion.action) {
      onPanelAction?.(suggestion.action.type, suggestion.action.params);
    }
  }, [onSuggestionClick, onPanelAction]);

  const sortedPanels = useMemo(() => {
    return [...activePanels].sort((a, b) => {
      const indexA = panelState.order.indexOf(a.id);
      const indexB = panelState.order.indexOf(b.id);
      if (indexA === -1) return 1;
      if (indexB === -1) return -1;
      return indexA - indexB;
    });
  }, [activePanels, panelState.order]);

  if (isLoading) {
    return (
      <div className={`context-panel-manager context-panel-manager--${position}`}>
        <div className="context-panel-manager__loading">
          <div className="spinner" />
          <p>{t('panelManager.loading')}</p>
        </div>
      </div>
    );
  }

  if (activePanels.length === 0 && suggestions.length === 0) {
    return (
      <div className={`context-panel-manager context-panel-manager--${position}`}>
        <div className="context-panel-manager__empty">
          <p>{t('panelManager.emptyTitle')}</p>
          <small>{t('panelManager.emptyHint')}</small>
        </div>
      </div>
    );
  }

  return (
    <div className={`context-panel-manager context-panel-manager--${position}`}>
      {suggestions.length > 0 && (
        <div className="context-panel-manager__suggestions">
          <h3 className="suggestions-title"><LightBulbIcon className="w-4 h-4 inline-block mr-1 text-yellow-400" /> {t('panelManager.suggestionsHeading')}</h3>
          <div className="suggestions-list">
            {suggestions.map(suggestion => (
              <SuggestionCard
                key={suggestion.id}
                suggestion={suggestion}
                onClick={handleSuggestionClick}
              />
            ))}
          </div>
        </div>
      )}

      <div className="context-panel-manager__panels">
        {sortedPanels.map((panel, index) => (
          <Panel
            key={panel.id}
            panel={panel}
            isExpanded={panelState.expanded[panel.id] ?? defaultExpanded}
            width={panelState.widths[panel.id] || panel.config.defaultWidth || 300}
            onToggle={() => togglePanel(panel.id)}
            onResize={width => resizePanel(panel.id, width)}
            onAction={onPanelAction}
            canReorder={sortedPanels.length > 1}
            onReorder={(direction) => {
              if (direction === 'up' && index > 0) {
                reorderPanels(index, index - 1);
              } else if (direction === 'down' && index < sortedPanels.length - 1) {
                reorderPanels(index, index + 1);
              }
            }}
          />
        ))}
      </div>
    </div>
  );
};

interface SuggestionCardProps {
  suggestion: ContextSuggestion;
  onClick: (suggestion: ContextSuggestion) => void;
}

const SuggestionCard: React.FC<SuggestionCardProps> = ({ suggestion, onClick }) => {
  const priorityDisplay = suggestion.relevance > 0.8 ? 'high' : suggestion.relevance > 0.5 ? 'medium' : 'low';
  const priorityColor = {
    high: '#E74C3C',
    medium: '#F39C12',
    low: '#3498DB'
  }[priorityDisplay];

  return (
    <div
      className={`suggestion-card suggestion-card--${suggestion.type}`}
      onClick={() => onClick(suggestion)}
      style={{ borderLeftColor: priorityColor }}
    >
      <div className="suggestion-card__header">
        <span className="suggestion-card__title">{suggestion.title}</span>
        <span className={`suggestion-card__relevance relevance--${priorityDisplay}`}>
          {Math.round(suggestion.relevance * 100)}%
        </span>
      </div>
      <p className="suggestion-card__description">{suggestion.description}</p>
      {suggestion.action && (
        <p className="suggestion-card__action">
          {suggestion.action.icon} {suggestion.action.label}
        </p>
      )}
      {suggestion.dismissible && (
        <button className="suggestion-card__dismiss" onClick={(e) => { e.stopPropagation(); }}>
          <XMarkIcon className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};

interface PanelProps {
  panel: ContextPanel;
  isExpanded: boolean;
  width: number;
  onToggle: () => void;
  onResize: (width: number) => void;
  onAction?: (action: string, data?: any) => void;
  canReorder: boolean;
  onReorder: (direction: 'up' | 'down') => void;
}

const Panel: React.FC<PanelProps> = ({
  panel,
  isExpanded,
  width,
  onToggle,
  onResize,
  onAction,
  canReorder,
  onReorder
}) => {
  const { t } = useTranslation('contextPanels');
  const [isResizing, setIsResizing] = useState(false);
  const [resizeStartX, setResizeStartX] = useState(0);
  const [resizeStartWidth, setResizeStartWidth] = useState(0);
  
  const icon = panel.content.metadata?.icon as string | undefined;

  const handleResizeStart = useCallback((e: React.MouseEvent) => {
    setIsResizing(true);
    setResizeStartX(e.clientX);
    setResizeStartWidth(width);
    e.preventDefault();
  }, [width]);

  useEffect(() => {
    if (!isResizing) return;

    const handleMouseMove = (e: MouseEvent) => {
      const delta = e.clientX - resizeStartX;
      onResize(resizeStartWidth + delta);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing, resizeStartX, resizeStartWidth, onResize]);

  const handleActionClick = useCallback((actionId: string) => {
    const action = panel.actions.find(a => a.id === actionId);
    if (action) {
      onAction?.(action.action, action.actionData);
    }
  }, [panel.actions, onAction]);

  return (
    <div
      className={`context-panel ${isExpanded ? 'context-panel--expanded' : 'context-panel--collapsed'}`}
      style={{ width: panel.config.resizable ? width : undefined }}
    >
      <div className="context-panel__header" onClick={onToggle}>
        <div className="context-panel__title-row">
          {icon && <span className="context-panel__icon">{icon}</span>}
          <h3 className="context-panel__title">{panel.content.title}</h3>
          <button className="context-panel__toggle" title={isExpanded ? t('panelManager.collapse') : t('panelManager.expand')}>
            {isExpanded ? <ChevronDownIcon className="w-3.5 h-3.5" /> : <ChevronRightIcon className="w-3.5 h-3.5" />}
          </button>
        </div>
        {panel.content.summary && (
          <p className="context-panel__subtitle">{panel.content.summary.substring(0, 60)}...</p>
        )}
      </div>

      {isExpanded && (
        <div className="context-panel__content">
          {panel.content.summary && (
            <p className="context-panel__summary">{panel.content.summary}</p>
          )}

          {panel.content.items && panel.content.items.length > 0 && (
            <div className="context-panel__items">
              {panel.content.items.map(item => (
                <div key={item.id} className="context-item">
                  <strong className="context-item__title">{item.title}</strong>
                  {item.description && (
                    <p className="context-item__description">{item.description}</p>
                  )}
                  {item.value !== undefined && (
                    <div className="context-item__value">
                      {typeof item.value === 'object' ? JSON.stringify(item.value) : String(item.value)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {panel.actions.length > 0 && (
            <div className="context-panel__actions">
              {panel.actions.map(action => (
                <button
                  key={action.id}
                  className={`panel-action-btn`}
                  onClick={() => handleActionClick(action.id)}
                  disabled={action.isEnabled === false}
                  title={action.description}
                >
                  <span className="action-icon">{action.icon}</span>
                  {action.label}
                </button>
              ))}
            </div>
          )}

          {panel.content.suggestions && panel.content.suggestions.length > 0 && (
            <div className="context-panel__suggestions">
              <h4>{t('panelManager.panelSuggestionsHeading')}</h4>
              {panel.content.suggestions.map(suggestion => (
                <div key={suggestion.id} className="context-suggestion">
                  {suggestion.title}
                </div>
              ))}
            </div>
          )}

          {panel.content.metadata && Object.keys(panel.content.metadata).length > 0 && (
            <div className="context-panel__metadata">
              {Object.entries(panel.content.metadata).map(([key, value]) => (
                <div key={key} className="metadata-item">
                  <span className="metadata-label">{key}:</span>
                  <span className="metadata-value">{String(value)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div
        className="context-panel__resize-handle"
        onMouseDown={handleResizeStart}
        style={{ cursor: 'ew-resize' }}
      />

      {canReorder && isExpanded && (
        <div className="context-panel__reorder">
          <button
            className="reorder-btn reorder-btn--up"
            onClick={() => onReorder('up')}
            title={t('panelManager.moveUp')}
          >
            <ChevronUpIcon className="w-3.5 h-3.5" />
          </button>
          <button
            className="reorder-btn reorder-btn--down"
            onClick={() => onReorder('down')}
            title={t('panelManager.moveDown')}
          >
            <ChevronDownIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export default ContextPanelManager;
