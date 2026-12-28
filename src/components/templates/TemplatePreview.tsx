
import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Template, TemplateConfig as TConfig, TemplateGenerationResult } from '../../types/template';
import { VNUIScreen } from '../../features/ui/types';
import { VNID } from '../../types';

export interface TemplatePreviewProps {
  template: Template;
  config: TConfig;
  mode?: 'static' | 'interactive' | 'fullscreen';
  showCode?: boolean;
  showMetadata?: boolean;
  onInteraction?: (action: string, data: any) => void;
}

type ViewMode = 'desktop' | 'tablet' | 'mobile';

export const TemplatePreview: React.FC<TemplatePreviewProps> = ({
  template,
  config,
  mode = 'static',
  showCode = false,
  showMetadata = true,
  onInteraction
}) => {
  const { t } = useTranslation('templates');

  const [viewMode, setViewMode] = useState<ViewMode>('desktop');
  const [generatedScreens, setGeneratedScreens] = useState<VNUIScreen[]>([]);
  const [activeScreenIndex, setActiveScreenIndex] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(false);
  const [zoom, setZoom] = useState(100);
  
  const previewRef = useRef<HTMLDivElement>(null);

  const generatePreview = useCallback(async () => {
    setIsGenerating(true);
    setGenerationError(null);
    
    try {
      const screens = await Promise.resolve(template.uiGenerator(config));
      setGeneratedScreens(screens);
      setActiveScreenIndex(0);
    } catch (error) {
      console.error('Preview generation error:', error);
      setGenerationError(error instanceof Error ? error.message : t('preview.generationError'));
    } finally {
      setIsGenerating(false);
    }
  }, [template, config]);

  useEffect(() => {
    const debounce = setTimeout(() => {
      generatePreview();
    }, 300);

    return () => clearTimeout(debounce);
  }, [generatePreview]);

  const viewportDimensions = useMemo(() => {
    const dimensions = {
      desktop: { width: 1920, height: 1080 },
      tablet: { width: 768, height: 1024 },
      mobile: { width: 375, height: 667 }
    };
    return dimensions[viewMode];
  }, [viewMode]);

  const scaledDimensions = useMemo(() => {
    const scale = zoom / 100;
    return {
      width: viewportDimensions.width * scale,
      height: viewportDimensions.height * scale
    };
  }, [viewportDimensions, zoom]);

  const navigateToScreen = useCallback((index: number) => {
    if (index >= 0 && index < generatedScreens.length) {
      setActiveScreenIndex(index);
      onInteraction?.('screen-navigate', { index });
    }
  }, [generatedScreens.length, onInteraction]);

  const handleElementInteraction = useCallback((elementId: VNID, action: string) => {
    if (mode === 'interactive') {
      onInteraction?.('element-interact', { elementId, action });
    }
  }, [mode, onInteraction]);

  const exportAsImage = useCallback(async () => {
    if (!previewRef.current) return;
    
    onInteraction?.('export-image', { screenIndex: activeScreenIndex });
  }, [activeScreenIndex, onInteraction]);

  const activeScreen = generatedScreens[activeScreenIndex];

  return (
    <div className={`template-preview template-preview--${mode}`}>
      <div className="template-preview__toolbar">
        <div className="preview-toolbar__section">
          <label className="toolbar-label">{t('preview.viewLabel')}</label>
          <div className="view-mode-buttons">
            <button
              className={`view-mode-btn ${viewMode === 'desktop' ? 'active' : ''}`}
              onClick={() => setViewMode('desktop')}
              title={t('preview.desktopView')}
            >
              🖥️
            </button>
            <button
              className={`view-mode-btn ${viewMode === 'tablet' ? 'active' : ''}`}
              onClick={() => setViewMode('tablet')}
              title={t('preview.tabletView')}
            >
              📱
            </button>
            <button
              className={`view-mode-btn ${viewMode === 'mobile' ? 'active' : ''}`}
              onClick={() => setViewMode('mobile')}
              title={t('preview.mobileView')}
            >
              📱
            </button>
          </div>
        </div>

        <div className="preview-toolbar__section">
          <label className="toolbar-label">{t('preview.zoomLabel')}</label>
          <button
            className="zoom-btn"
            onClick={() => setZoom(Math.max(25, zoom - 25))}
            disabled={zoom <= 25}
          >
            −
          </button>
          <span className="zoom-value">{zoom}%</span>
          <button
            className="zoom-btn"
            onClick={() => setZoom(Math.min(200, zoom + 25))}
            disabled={zoom >= 200}
          >
            +
          </button>
          <button
            className="zoom-btn"
            onClick={() => setZoom(100)}
          >
            {t('preview.zoomReset')}
          </button>
        </div>

        <div className="preview-toolbar__section">
          <label className="toolbar-checkbox">
            <input
              type="checkbox"
              checked={showGrid}
              onChange={(e) => setShowGrid(e.target.checked)}
            />
            <span>{t('preview.grid')}</span>
          </label>
        </div>

        {generatedScreens.length > 1 && (
          <div className="preview-toolbar__section">
            <label className="toolbar-label">{t('preview.screenLabel')}</label>
            <button
              className="nav-btn"
              onClick={() => navigateToScreen(activeScreenIndex - 1)}
              disabled={activeScreenIndex === 0}
            >
              ◀
            </button>
            <span className="screen-indicator">
              {activeScreenIndex + 1} / {generatedScreens.length}
            </span>
            <button
              className="nav-btn"
              onClick={() => navigateToScreen(activeScreenIndex + 1)}
              disabled={activeScreenIndex === generatedScreens.length - 1}
            >
              ▶
            </button>
          </div>
        )}

        <div className="preview-toolbar__section">
          <button
            className="export-btn"
            onClick={exportAsImage}
            title={t('preview.exportTitle')}
          >
            📷 {t('preview.exportButton')}
          </button>
        </div>
      </div>

      <div className="template-preview__content">
        {isGenerating && (
          <div className="preview-loading">
            <div className="spinner" />
            <p>{t('preview.generating')}</p>
          </div>
        )}

        {generationError && (
          <div className="preview-error">
            <span className="error-icon">⚠️</span>
            <p>{generationError}</p>
            <button onClick={generatePreview}>{t('preview.retry')}</button>
          </div>
        )}

        {!isGenerating && !generationError && activeScreen && (
          <div
            ref={previewRef}
            className={`preview-viewport ${showGrid ? 'preview-viewport--grid' : ''}`}
            style={{
              width: `${scaledDimensions.width}px`,
              height: `${scaledDimensions.height}px`
            }}
          >
            <div
              className="preview-background"
              style={{
                background: activeScreen.background.type === 'color'
                  ? activeScreen.background.value
                  : undefined
              }}
            />

            <div className="preview-elements">
              {Object.entries(activeScreen.elements).map(([elementId, element]) => (
                <PreviewElement
                  key={elementId}
                  element={element}
                  interactive={mode === 'interactive'}
                  onInteract={(action) => handleElementInteraction(elementId as VNID, action)}
                />
              ))}
            </div>

            {showMetadata && (
              <div className="preview-overlay">
                <div className="screen-info">
                  <strong>{activeScreen.name}</strong>
                  <span className="element-count">
                    {t('preview.elementCount', { count: Object.keys(activeScreen.elements).length })}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {!isGenerating && !generationError && generatedScreens.length === 0 && (
          <div className="preview-empty">
            <p>{t('preview.noPreview')}</p>
            <small>{t('preview.noPreviewHint')}</small>
          </div>
        )}
      </div>

      {showCode && activeScreen && (
        <div className="template-preview__code">
          <h4>{t('preview.generatedCode')}</h4>
          <pre className="code-block">
            {JSON.stringify(activeScreen, null, 2)}
          </pre>
        </div>
      )}

      {showMetadata && template.preview && (
        <div className="template-preview__metadata">
          <div className="metadata-section">
            <h4>{t('preview.templateInfo')}</h4>
            <div className="metadata-item">
              <label>{t('preview.complexity')}</label>
              <span className={`complexity-badge complexity--${template.preview.complexity}`}>
                {template.preview.complexity}
              </span>
            </div>
            <div className="metadata-item">
              <label>{t('preview.setupTime')}</label>
              <span>{t('preview.setupTimeMinutes', { minutes: template.preview.estimatedTime })}</span>
            </div>
            <div className="metadata-item">
              <label>{t('preview.featuresLabel')}</label>
              <ul className="feature-list">
                {template.preview.features.slice(0, 5).map((feature, idx) => (
                  <li key={idx}>{feature}</li>
                ))}
                {template.preview.features.length > 5 && (
                  <li className="feature-more">
                    {t('preview.featuresMore', { count: template.preview.features.length - 5 })}
                  </li>
                )}
              </ul>
            </div>
          </div>
        </div>
      )}

      {generatedScreens.length > 1 && (
        <div className="template-preview__thumbnails">
          {generatedScreens.map((screen, index) => (
            <button
              key={screen.id}
              className={`thumbnail ${index === activeScreenIndex ? 'thumbnail--active' : ''}`}
              onClick={() => navigateToScreen(index)}
            >
              <div className="thumbnail__preview">
                <span className="thumbnail__label">{screen.name}</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

interface PreviewElementProps {
  element: any;
  interactive: boolean;
  onInteract: (action: string) => void;
}

const PreviewElement: React.FC<PreviewElementProps> = ({
  element,
  interactive,
  onInteract
}) => {
  const { t } = useTranslation('templates');

  const handleClick = useCallback(() => {
    if (interactive) {
      onInteract('click');
    }
  }, [interactive, onInteract]);

  return (
    <div
      className={`preview-element ${interactive ? 'preview-element--interactive' : ''}`}
      onClick={handleClick}
      style={{
        position: 'absolute',
        cursor: interactive ? 'pointer' : 'default'
      }}
    >
      <div className="element-placeholder">
        {t('preview.elementPlaceholder')}
      </div>
    </div>
  );
};

export const PreviewUtils = {
  calculateOptimalZoom(containerWidth: number, containerHeight: number, viewportWidth: number, viewportHeight: number): number {
    const widthRatio = containerWidth / viewportWidth;
    const heightRatio = containerHeight / viewportHeight;
    const ratio = Math.min(widthRatio, heightRatio);
    return Math.floor(ratio * 100);
  },

  async generateThumbnail(screen: VNUIScreen, width: number = 200, height: number = 150): Promise<string> {
    return 'data:image/png;base64,placeholder';
  },

  async exportPreview(screen: VNUIScreen, format: 'png' | 'svg' | 'json'): Promise<Blob | string> {
    if (format === 'json') {
      return JSON.stringify(screen, null, 2);
    }
    
    return new Blob(['placeholder'], { type: `image/${format}` });
  }
};

export default TemplatePreview;
