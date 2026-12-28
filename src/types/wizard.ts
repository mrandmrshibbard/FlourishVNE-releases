import { VNID } from './index';
import { VNCondition } from './shared';
import { Template, TemplateConfig } from './template';
import { VNUIScreen } from '../features/ui/types';
import { VNVariable } from '../features/variables/types';
import { VNCharacter } from '../features/character/types';
import { VNScene } from '../features/scene/types';

export type WizardType = 
  | 'character-creator'
  | 'dating-sim'
  | 'shop-system'
  | 'combat-system'
  | 'mini-game'
  | 'dialogue-tree'
  | 'inventory-system'
  | 'stat-tracker'
  | 'achievement-system'
  | 'save-system'
  | 'scene-transition'
  | 'cg-gallery'
  | 'custom';

export type ContentType = 
  | 'scene'
  | 'character'
  | 'ui-screen'
  | 'variable-set'
  | 'logic-system'
  | 'template-instance'
  | 'complete-system';

export type WizardComplexity = 'beginner' | 'intermediate' | 'advanced' | 'expert';

export type UserExperience = 'beginner' | 'intermediate' | 'advanced';

export type NavigationAction = 'next' | 'back' | 'skip' | 'jump' | 'restart' | 'finish';

export type StepInputType = 
  | 'text'
  | 'number'
  | 'boolean'
  | 'select'
  | 'multi-select'
  | 'color'
  | 'file'
  | 'character-picker'
  | 'template-picker'
  | 'variable-picker'
  | 'range'
  | 'textarea'
  | 'code'
  | 'grid-layout'
  | 'custom';

export type ValidationRuleType = 
  | 'required'
  | 'min-length'
  | 'max-length'
  | 'pattern'
  | 'min-value'
  | 'max-value'
  | 'unique'
  | 'custom';

export interface StepInputField {
  id: string;
  type: StepInputType;
  label: string;
  description?: string;
  placeholder?: string;
  defaultValue?: any;
  options?: SelectOption[];
  validation?: ValidationRule[];
  conditional?: StepCondition;
  helpText?: string;
  required: boolean;
}

export interface SelectOption {
  value: any;
  label: string;
  description?: string;
  icon?: string;
  disabled?: boolean;
}

export interface ValidationRule {
  type: ValidationRuleType;
  value?: any;
  message: string;
  validator?: (value: any, allValues: Record<string, any>) => boolean;
}

export interface StepCondition {
  fieldId: string;
  operator: '==' | '!=' | '>' | '<' | 'includes' | 'excludes';
  value: any;
}

export interface WizardStep {
  id: string;
  title: string;
  description?: string;
  icon?: string;
  fields: StepInputField[];
  canSkip: boolean;
  canGoBack: boolean;
  estimatedTime?: number;
  helpContent?: string;
  previewEnabled?: boolean;
  validationRules?: StepValidationRule[];
}

export interface StepValidationRule {
  type: 'cross-field' | 'business-logic' | 'external';
  message: string;
  validator: (stepData: Record<string, any>, allWizardData: Record<string, any>) => boolean;
}

export interface StepResponse {
  stepId: string;
  values: Record<string, any>;
  timestamp: Date;
  timeSpent: number;
  skipped: boolean;
  validationPassed: boolean;
  errors?: string[];
}

export interface ValidationResult {
  isValid: boolean;
  errors: FieldError[];
  warnings: FieldWarning[];
  suggestions?: string[];
}

export interface FieldError {
  fieldId: string;
  message: string;
  code: string;
  severity: 'error' | 'warning';
}

export interface FieldWarning {
  fieldId: string;
  message: string;
  impact: 'low' | 'medium' | 'high';
}

export interface ContentPreview {
  type: 'visual' | 'code' | 'json' | 'description';
  content: any;
  title?: string;
  canInteract: boolean;
  highlightedElements?: string[];
  warnings?: string[];
}

export interface VisualPreview {
  screenshotUrl?: string;
  interactiveDemoUrl?: string;
  componentPreviews: ComponentPreview[];
  styling: PreviewStyling;
}

export interface ComponentPreview {
  id: string;
  type: string;
  properties: Record<string, any>;
  children?: ComponentPreview[];
}

export interface PreviewStyling {
  theme: 'light' | 'dark' | 'auto';
  scale: number;
  showBounds: boolean;
  showLabels: boolean;
}

export interface PerformanceEstimate {
  renderTime: number;
  memoryUsage: number;
  fileSize: number;
  variableCount: number;
  componentCount: number;
  complexity: 'low' | 'medium' | 'high';
}

export interface ContentWizard {
  id: VNID;
  type: WizardType;
  name: string;
  description: string;
  icon?: string;
  category: string;
  complexity: WizardComplexity;
  targetContentType: ContentType;
  
  steps: WizardStep[];
  totalSteps: number;
  estimatedTime: number;
  
  prerequisites: WizardPrerequisite[];
  requiredTemplates?: VNID[];
  requiredVariables?: string[];
  
  outputConfig: WizardOutputConfig;
  
  version: string;
  author?: string;
  tags: string[];
  usageCount: number;
  rating?: number;
  lastUpdated: Date;
  isCustom: boolean;
}

export interface WizardPrerequisite {
  type: 'character' | 'template' | 'variable' | 'scene' | 'ui-screen';
  condition: string;
  message: string;
  optional: boolean;
}

export interface WizardOutputConfig {
  generateScenes: boolean;
  generateCharacters: boolean;
  generateUIScreens: boolean;
  generateVariables: boolean;
  generateAssets: boolean;
  applyOptimizations: boolean;
  createBackup: boolean;
  integrationPoints: string[];
}

export interface WizardSession {
  id: VNID;
  wizardId: VNID;
  projectId: VNID;
  userId?: string;
  
  currentStepIndex: number;
  isComplete: boolean;
  isPaused: boolean;
  
  stepResponses: Record<string, StepResponse>;
  aggregatedData: Record<string, any>;
  
  startedAt: Date;
  lastActivityAt: Date;
  timeSpent: number;
  completionPercentage: number;
  
  preview?: ContentPreview;
  generatedContent?: WizardGeneratedContent;
  
  options: WizardSessionOptions;
  
  savePoints: WizardSavePoint[];
  canResume: boolean;
  expiresAt?: Date;
}

export interface WizardSessionOptions {
  skipIntro: boolean;
  customizeSteps: boolean;
  saveProgress: boolean;
  autoPreview: boolean;
  showHints: boolean;
  debugMode: boolean;
  saveInterval: number;
}

export interface WizardSavePoint {
  id: string;
  stepIndex: number;
  data: Record<string, any>;
  timestamp: Date;
  canShare: boolean;
  description?: string;
}

export interface WizardGeneratedContent {
  scenes: VNScene[];
  characters: VNCharacter[];
  uiScreens: VNUIScreen[];
  variables: VNVariable[];
  templateInstances: VNID[];
  
  integrationPoints: ContentIntegration[];
  dependencies: ContentDependency[];
  
  generatedAt: Date;
  generationTime: number;
  optimizationsApplied: string[];
  warnings: string[];
  errors: string[];
  
  backupData?: any;
  canRollback: boolean;
}

export interface ContentIntegration {
  type: 'scene-link' | 'character-reference' | 'variable-binding' | 'ui-navigation';
  sourceId: VNID;
  targetId: VNID;
  relationship: string;
  automatic: boolean;
}

export interface ContentDependency {
  type: 'requires' | 'enhances' | 'conflicts-with';
  dependentId: VNID;
  dependencyId: VNID;
  reason: string;
  critical: boolean;
}

export interface WizardTemplate {
  id: VNID;
  name: string;
  description: string;
  baseWizardType: WizardType;
  customSteps: WizardStep[];
  stepOverrides: Record<string, Partial<WizardStep>>;
  defaultConfiguration: Record<string, any>;
  author?: string;
  isPublic: boolean;
  parentTemplateId?: VNID;
  
  version: string;
  createdAt: Date;
  lastModified: Date;
  usageCount: number;
  forkCount: number;
}

export interface WizardLibrary {
  featured: VNID[];
  categories: Record<string, VNID[]>;
  recent: VNID[];
  userWizards: VNID[];
  templates: VNID[];
  recommended: Record<UserExperience, VNID[]>;
}

export interface WizardSearchOptions {
  query?: string;
  types?: WizardType[];
  complexity?: WizardComplexity[];
  contentTypes?: ContentType[];
  tags?: string[];
  maxTime?: number;
  userExperience?: UserExperience;
  sortBy?: 'name' | 'popularity' | 'rating' | 'time' | 'complexity';
  sortOrder?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

export interface WizardSearchResult {
  wizards: ContentWizard[];
  total: number;
  hasMore: boolean;
  facets: {
    types: Record<WizardType, number>;
    complexity: Record<WizardComplexity, number>;
    contentTypes: Record<ContentType, number>;
    estimatedTime: {
      under15min: number;
      under30min: number;
      under60min: number;
      over60min: number;
    };
  };
  recommendations: VNID[];
}

export interface WizardUsageAnalytics {
  wizardId: VNID;
  totalSessions: number;
  completedSessions: number;
  averageCompletionTime: number;
  averageStepTime: Record<string, number>;
  dropoffPoints: Record<string, number>;
  userSatisfactionRating: number;
  commonErrorPoints: string[];
  popularConfiguration: Record<string, any>;
  lastAnalyzed: Date;
}

export interface WizardError {
  code: string;
  message: string;
  stepId?: string;
  fieldId?: string;
  severity: 'blocking' | 'warning' | 'info';
  suggestedAction: string;
  canRetry: boolean;
  timestamp: Date;
  context?: Record<string, any>;
}

export interface WizardCompletionResult {
  success: boolean;
  generatedContent: WizardGeneratedContent;
  nextSteps: string[];
  relatedWizards: VNID[];
  learningResources: string[];
  supportOptions: string[];
  
  contentQuality: 'excellent' | 'good' | 'acceptable' | 'needs-improvement';
  performanceRating: number;
  userExperienceRating?: number;
  
  recommendedOptimizations: string[];
  suggestedEnhancements: string[];
  compatibilityWarnings: string[];
}