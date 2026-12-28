
import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { ColorInput } from '../ui/Form';
import { useTranslation } from 'react-i18next';
import { Template, TemplateConfig as TConfig, TemplateValidationResult } from '../../types/template';
import { VNID } from '../../types';

export interface TemplateConfigProps {
  template: Template;
  initialConfig?: TConfig;
  onConfigChange?: (config: TConfig, isValid: boolean) => void;
  onSave?: (config: TConfig) => void;
  onCancel?: () => void;
  showPreview?: boolean;
}

type FieldType = 'text' | 'number' | 'boolean' | 'select' | 'multiselect' | 'color' | 'array' | 'object';

interface ConfigField {
  key: string;
  label: string;
  type: FieldType;
  description?: string;
  required?: boolean;
  min?: number;
  max?: number;
  options?: Array<{ value: any; label: string }>;
  defaultValue?: any;
  placeholder?: string;
  validation?: (value: any) => string | null;
}

export const TemplateConfigComponent: React.FC<TemplateConfigProps> = ({
  template,
  initialConfig,
  onConfigChange,
  onSave,
  onCancel,
  showPreview = true
}) => {
  const { t } = useTranslation('templates');

  const [config, setConfig] = useState<TConfig>(
    initialConfig || template.defaultConfig
  );
  const [validationResult, setValidationResult] = useState<TemplateValidationResult>({
    isValid: true,
    errors: [],
    warnings: [],
    suggestions: []
  });
  const [activeSection, setActiveSection] = useState<string>('general');
  const [isDirty, setIsDirty] = useState(false);

  const configFields = useMemo(() => {
    return extractFieldsFromSchema(template.configSchema, template.defaultConfig);
  }, [template.configSchema, template.defaultConfig]);

  const fieldSections = useMemo(() => {
    const sections: Record<string, ConfigField[]> = {
      general: []
    };

    configFields.forEach(field => {
      const sectionName = inferSectionFromKey(field.key);
      if (!sections[sectionName]) {
        sections[sectionName] = [];
      }
      sections[sectionName].push(field);
    });

    return sections;
  }, [configFields]);

  const validateConfig = useCallback((cfg: TConfig): TemplateValidationResult => {
    const errors: Array<{ code: string; message: string; field?: string; severity: 'error' | 'warning' }> = [];
    const warnings: Array<{ code: string; message: string; field?: string; impact: 'low' | 'medium' | 'high' }> = [];

    const schema = template.configSchema;
    if (schema.required) {
      schema.required.forEach(requiredKey => {
        if (!(requiredKey in cfg) || cfg[requiredKey] === undefined || cfg[requiredKey] === null) {
          errors.push({
            code: 'REQUIRED_FIELD',
            message: `${requiredKey} is required`,
            field: requiredKey,
            severity: 'error'
          });
        }
      });
    }

    const limits = template.customizationLimits;
    
    if (limits.maxCharacters && cfg.characters && Array.isArray(cfg.characters)) {
      if (cfg.characters.length > limits.maxCharacters) {
        errors.push({
          code: 'MAX_CHARACTERS_EXCEEDED',
          message: `Maximum ${limits.maxCharacters} characters allowed`,
          field: 'characters',
          severity: 'error'
        });
      }
    }

    if (limits.maxItems && cfg.items && Array.isArray(cfg.items)) {
      if (cfg.items.length > limits.maxItems) {
        errors.push({
          code: 'MAX_ITEMS_EXCEEDED',
          message: `Maximum ${limits.maxItems} items allowed`,
          field: 'items',
          severity: 'error'
        });
      }
    }

    if (limits.maxStats && cfg.stats && Array.isArray(cfg.stats)) {
      if (cfg.stats.length > limits.maxStats) {
        errors.push({
          code: 'MAX_STATS_EXCEEDED',
          message: `Maximum ${limits.maxStats} stats allowed`,
          field: 'stats',
          severity: 'error'
        });
      }
    }

    if (!limits.allowStructureChanges) {
      warnings.push({
        code: 'STRUCTURE_LOCKED',
        message: 'Template structure cannot be modified',
        impact: 'medium'
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      suggestions: []
    };
  }, [template]);

  const updateConfig = useCallback((updates: Partial<TConfig>) => {
    const newConfig = { ...config, ...updates };
    setConfig(newConfig);
    setIsDirty(true);

    const validation = validateConfig(newConfig);
    setValidationResult(validation);

    onConfigChange?.(newConfig, validation.isValid);
  }, [config, validateConfig, onConfigChange]);

  const updateNestedValue = useCallback((path: string, value: any) => {
    const keys = path.split('.');
    const newConfig = { ...config };
    
    let current: any = newConfig;
    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i];
      if (!(key in current)) {
        current[key] = {};
      }
      current = current[key];
    }
    
    current[keys[keys.length - 1]] = value;
    updateConfig(newConfig);
  }, [config, updateConfig]);

  const handleSave = useCallback(() => {
    if (validationResult.isValid) {
      onSave?.(config);
      setIsDirty(false);
    }
  }, [config, validationResult.isValid, onSave]);

  const handleCancel = useCallback(() => {
    if (isDirty) {
      const confirmCancel = window.confirm(t('config.confirmCancel'));
      if (!confirmCancel) return;
    }
    onCancel?.();
  }, [isDirty, onCancel]);

  const handleReset = useCallback(() => {
    const confirmReset = window.confirm(t('config.confirmReset'));
    if (confirmReset) {
      setConfig(template.defaultConfig);
      setIsDirty(true);
      const validation = validateConfig(template.defaultConfig);
      setValidationResult(validation);
      onConfigChange?.(template.defaultConfig, validation.isValid);
    }
  }, [template.defaultConfig, validateConfig, onConfigChange]);

  useEffect(() => {
    const validation = validateConfig(config);
    setValidationResult(validation);
  }, []);

  return (
    <div className="template-config">
      <div className="template-config__header">
        <div className="template-config__title-section">
          <h2 className="template-config__title">{t('config.heading', { name: template.name })}</h2>
          <p className="template-config__description">{template.description}</p>
        </div>
        
        <div className="template-config__actions">
          <button
            className="btn btn--secondary"
            onClick={handleReset}
            disabled={!isDirty}
          >
            {t('config.resetToDefaults')}
          </button>
          <button
            className="btn btn--secondary"
            onClick={handleCancel}
          >
            {t('config.cancel')}
          </button>
          <button
            className="btn btn--primary"
            onClick={handleSave}
            disabled={!validationResult.isValid || !isDirty}
          >
            {t('config.saveConfiguration')}
          </button>
        </div>
      </div>

      {(validationResult.errors.length > 0 || validationResult.warnings.length > 0) && (
        <div className="template-config__validation">
          {validationResult.errors.map((error, idx) => (
            <div key={idx} className="validation-message validation-message--error">
              <span className="validation-icon">⚠️</span>
              <span className="validation-text">{error.message}</span>
            </div>
          ))}
          {validationResult.warnings.map((warning, idx) => (
            <div key={idx} className="validation-message validation-message--warning">
              <span className="validation-icon">ℹ️</span>
              <span className="validation-text">{warning.message}</span>
            </div>
          ))}
        </div>
      )}

      <div className="template-config__body">
        <div className="template-config__sections">
          {Object.keys(fieldSections).map(sectionName => (
            <button
              key={sectionName}
              className={`section-tab ${activeSection === sectionName ? 'section-tab--active' : ''}`}
              onClick={() => setActiveSection(sectionName)}
            >
              {formatSectionName(sectionName)}
              {fieldSections[sectionName].some(f => 
                validationResult.errors.some(e => e.field === f.key)
              ) && <span className="section-tab__error-badge">!</span>}
            </button>
          ))}
        </div>

        <div className="template-config__fields">
          {fieldSections[activeSection]?.map(field => (
            <ConfigFieldRenderer
              key={field.key}
              field={field}
              value={getNestedValue(config, field.key)}
              onChange={(value) => updateNestedValue(field.key, value)}
              error={validationResult.errors.find(e => e.field === field.key)}
            />
          ))}
        </div>
      </div>

      {showPreview && (
        <div className="template-config__preview">
          <h3>{t('config.previewHeading')}</h3>
          <div className="preview-placeholder">
            <p>{t('config.previewPlaceholder')}</p>
            <small>{t('config.previewRealtimeNote')}</small>
          </div>
        </div>
      )}
    </div>
  );
};

interface ConfigFieldRendererProps {
  field: ConfigField;
  value: any;
  onChange: (value: any) => void;
  error?: { message: string };
}

const ConfigFieldRenderer: React.FC<ConfigFieldRendererProps> = ({
  field,
  value,
  onChange,
  error
}) => {
  const { t } = useTranslation('templates');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    let newValue: any = e.target.value;
    
    if (field.type === 'number') {
      newValue = parseFloat(newValue);
      if (!Number.isFinite(newValue)) return;
    } else if (field.type === 'boolean') {
      newValue = (e.target as HTMLInputElement).checked;
    }
    
    onChange(newValue);
  };

  return (
    <div className={`config-field ${error ? 'config-field--error' : ''}`}>
      <label className="config-field__label">
        {field.label}
        {field.required && <span className="config-field__required">*</span>}
      </label>
      
      {field.description && (
        <p className="config-field__description">{field.description}</p>
      )}

      {field.type === 'text' && (
        <input
          type="text"
          className="config-field__input"
          value={value || ''}
          onChange={handleChange}
          placeholder={field.placeholder}
        />
      )}

      {field.type === 'number' && (
        <input
          type="number"
          className="config-field__input"
          value={value ?? ''}
          onChange={handleChange}
          min={field.min}
          max={field.max}
          placeholder={field.placeholder}
        />
      )}

      {field.type === 'boolean' && (
        <label className="config-field__checkbox">
          <input
            type="checkbox"
            checked={value || false}
            onChange={handleChange}
          />
          <span>{t('config.enable')}</span>
        </label>
      )}

      {field.type === 'select' && field.options && (
        <select
          className="config-field__select"
          value={value || ''}
          onChange={handleChange}
        >
          <option value="">{t('config.selectPlaceholder')}</option>
          {field.options.map(opt => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      )}

      {field.type === 'color' && (
        <ColorInput value={value || '#000000'} onChange={v => (handleChange)({ target: { value: v } } as any)} />
      )}

      {error && (
        <span className="config-field__error-message">{error.message}</span>
      )}
    </div>
  );
};

function extractFieldsFromSchema(schema: any, defaultConfig: any): ConfigField[] {
  const fields: ConfigField[] = [];
  
  if (schema.properties) {
    Object.entries(schema.properties).forEach(([key, prop]: [string, any]) => {
      const field: ConfigField = {
        key,
        label: formatFieldLabel(key),
        type: inferFieldType(prop.type, prop),
        required: schema.required?.includes(key),
        defaultValue: defaultConfig[key]
      };
      
      fields.push(field);
    });
  }
  
  return fields;
}

function inferFieldType(schemaType: string, prop: any): FieldType {
  if (schemaType === 'string') {
    if (prop.enum) return 'select';
    if (prop.format === 'color') return 'color';
    return 'text';
  }
  if (schemaType === 'number' || schemaType === 'integer') return 'number';
  if (schemaType === 'boolean') return 'boolean';
  if (schemaType === 'array') return 'array';
  if (schemaType === 'object') return 'object';
  return 'text';
}

function formatFieldLabel(key: string): string {
  return key
    .split(/(?=[A-Z])|_/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function formatSectionName(section: string): string {
  return section
    .split(/(?=[A-Z])|_/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function inferSectionFromKey(key: string): string {
  const lowerKey = key.toLowerCase();
  
  if (lowerKey.includes('color') || lowerKey.includes('theme')) return 'appearance';
  if (lowerKey.includes('layout') || lowerKey.includes('spacing')) return 'layout';
  if (lowerKey.includes('validation') || lowerKey.includes('rule')) return 'validation';
  if (lowerKey.includes('output') || lowerKey.includes('export')) return 'output';
  if (lowerKey.includes('feature') || lowerKey.includes('enable')) return 'features';
  
  return 'general';
}

function getNestedValue(obj: any, path: string): any {
  const keys = path.split('.');
  let current = obj;
  
  for (const key of keys) {
    if (current === null || current === undefined) return undefined;
    current = current[key];
  }
  
  return current;
}

export default TemplateConfigComponent;
