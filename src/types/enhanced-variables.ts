import { VNID } from './index';
import { VNCondition } from './shared';
import { VNVariable, VNVariableType, VNSetVariableOperator, VNVariableScope } from '../features/variables/types';

export type EnhancedVariableType = VNVariableType | 'object' | 'array' | 'date' | 'json' | 'expression';

export type EnhancedVariableOperator = 
  | VNSetVariableOperator
  | 'multiply'
  | 'divide'
  | 'modulo'
  | 'min'
  | 'max'
  | 'append'
  | 'prepend'
  | 'toggle'
  | 'increment'
  | 'decrement'
  | 'push'
  | 'pop'
  | 'shift'
  | 'unshift'
  | 'concat'
  | 'merge';

export type VariableScope = 'local' | 'global' | 'persistent' | 'scene' | 'character' | 'session' | 'temporary';

export type VariableCategory = 
  | 'character-stats'
  | 'game-state'
  | 'inventory'
  | 'relationships'
  | 'achievements'
  | 'preferences'
  | 'system'
  | 'temporary'
  | 'custom';

export type VariableValidationType = 
  | 'required'
  | 'range'
  | 'pattern'
  | 'custom'
  | 'enum'
  | 'type-check';

export type PersistenceLevel = 'none' | 'session' | 'save-file' | 'global-settings' | 'cloud';

export interface EnhancedVariable extends Omit<VNVariable, 'scope'> {
  enhancedType: EnhancedVariableType;
  subType?: string;
  
  category: VariableCategory;
  scope: VariableScope;
  description?: string;
  tags: string[];
  
  validation: VariableValidation;
  constraints: VariableConstraints;
  
  persistence: PersistenceLevel;
  isReadOnly: boolean;
  isSystem: boolean;
  
  dependencies: VNID[];
  dependents: VNID[];
  relationships: VNID[];
  
  usage: VariableUsageInfo;
  performance: VariablePerformance;
  
  history: VariableHistoryEntry[];
  lastModified: Date;
  lastAccessed: Date;
  createdAt: Date;
  modificationCount: number;
  
  displayOptions: VariableDisplayOptions;
  
  version: number;
  backupValue?: any;
  canRollback: boolean;
}

export interface VariableValidation {
  rules: ValidationRule[];
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  lastValidated: Date;
}

export interface ValidationRule {
  type: VariableValidationType;
  config: Record<string, any>;
  message: string;
  severity: 'error' | 'warning' | 'info';
  enabled: boolean;
}

export interface ValidationError {
  rule: string;
  message: string;
  value: any;
  timestamp: Date;
  severity: 'error' | 'warning';
}

export interface ValidationWarning {
  rule: string;
  message: string;
  impact: 'low' | 'medium' | 'high';
  suggestion?: string;
}

export interface VariableConstraints {
  minValue?: number;
  maxValue?: number;
  minLength?: number;
  maxLength?: number;
  allowedValues?: any[];
  pattern?: string;
  required: boolean;
  unique: boolean;
  immutable: boolean;
}

export interface VariableUsageInfo {
  readCount: number;
  writeCount: number;
  lastRead: Date;
  lastWrite: Date;
  accessLocations: AccessLocation[];
  hotspots: UsageHotspot[];
}

export interface AccessLocation {
  sceneId?: VNID;
  componentId?: VNID;
  commandIndex?: number;
  accessType: 'read' | 'write' | 'reference';
  timestamp: Date;
  context?: string;
}

export interface UsageHotspot {
  location: string;
  accessCount: number;
  averageFrequency: number;
  lastAccess: Date;
}

export interface VariablePerformance {
  evaluationTime: number;
  memoryUsage: number;
  updateFrequency: number;
  dependencyDepth: number;
  optimizationScore: number;
  bottleneckRisk: 'low' | 'medium' | 'high';
}

export interface VariableHistoryEntry {
  id: string;
  timestamp: Date;
  oldValue: any;
  newValue: any;
  operation: EnhancedVariableOperator;
  sourceId?: VNID;
  sourceType?: 'user' | 'script' | 'relationship' | 'system';
  context?: Record<string, any>;
}

export interface VariableDisplayOptions {
  showInDebugger: boolean;
  debuggerFormat: 'raw' | 'formatted' | 'custom';
  debuggerColor?: string;
  debuggerIcon?: string;
  inspectorVisible: boolean;
  inspectorOrder: number;
  grouping?: string;
  customRenderer?: string;
}

export interface VariableRelationship {
  id: VNID;
  sourceVariableId: VNID;
  targetVariableId: VNID;
  relationshipType: RelationshipType;
  formula: string;
  condition?: VNCondition;
  priority: number;
  isActive: boolean;
  isEnabled: boolean;
  lastExecuted: Date;
  executionCount: number;
  averageExecutionTime: number;
  errors: RelationshipError[];
}

export type RelationshipType = 
  | 'formula'
  | 'mirror'
  | 'inverse'
  | 'aggregate'
  | 'conditional'
  | 'transform'
  | 'throttled'
  | 'custom';

export interface RelationshipError {
  timestamp: Date;
  error: string;
  context: Record<string, any>;
  recovered: boolean;
}

export interface DependencyNode {
  variableId: VNID;
  dependsOn: VNID[];
  dependents: VNID[];
  depth: number;
  cyclic: boolean;
  weight: number;
}

export interface DependencyGraph {
  nodes: Record<VNID, DependencyNode>;
  relationships: VariableRelationship[];
  circularDependencies: VNID[][];
  orphanedVariables: VNID[];
  criticalPath: VNID[];
  maxDepth: number;
  totalRelationships: number;
}

export interface StateMonitor {
  id: VNID;
  name: string;
  trackedVariables: VNID[];
  isActive: boolean;
  isRecording: boolean;
  
  currentValues: Record<VNID, any>;
  pendingUpdates: VariableUpdate[];
  lastSnapshot: Date;
  
  breakpoints: VariableBreakpoint[];
  watchExpressions: WatchExpression[];
  callStack: VariableCallStack[];
  
  performanceMetrics: MonitorPerformanceMetrics;
  
  sessionStartTime: Date;
  totalUpdates: number;
  errorCount: number;
  warningCount: number;
}

export interface VariableUpdate {
  variableId: VNID;
  oldValue: any;
  newValue: any;
  operation: EnhancedVariableOperator;
  timestamp: Date;
  sourceId?: VNID;
  priority: number;
  isProcessed: boolean;
}

export interface VariableBreakpoint {
  variableId: VNID;
  condition?: string;
  hitCount: number;
  isEnabled: boolean;
  action: 'pause' | 'log' | 'alert';
}

export interface WatchExpression {
  id: string;
  expression: string;
  currentValue: any;
  lastEvaluated: Date;
  isValid: boolean;
  error?: string;
}

export interface VariableCallStack {
  timestamp: Date;
  operation: string;
  variableId: VNID;
  sourceLocation: string;
  depth: number;
  context: Record<string, any>;
}

export interface MonitorPerformanceMetrics {
  averageUpdateTime: number;
  totalMemoryUsage: number;
  updateFrequency: number;
  evaluationLoad: number;
  bottleneckVariables: VNID[];
}

export interface VariableOptimization {
  variableId: VNID;
  optimizationType: OptimizationType;
  cacheStrategy: CacheStrategy;
  isOptimized: boolean;
  optimizationRules: OptimizationRule[];
  performance: OptimizationPerformance;
}

export type OptimizationType = 'cache' | 'lazy' | 'precompute' | 'batch' | 'throttle' | 'memoize';

export interface CacheStrategy {
  type: 'none' | 'lru' | 'ttl' | 'dependency' | 'custom';
  maxSize?: number;
  ttl?: number;
  evictionPolicy?: 'lru' | 'lfu' | 'fifo' | 'custom';
  invalidateOn?: string[];
}

export interface OptimizationRule {
  condition: string;
  action: OptimizationType;
  priority: number;
  isEnabled: boolean;
  performance: {
    expectedSpeedup: number;
    memoryImpact: number;
    complexity: 'low' | 'medium' | 'high';
  };
}

export interface OptimizationPerformance {
  speedupAchieved: number;
  memoryOverhead: number;
  cacheHitRate: number;
  optimizationEffectiveness: number;
  lastOptimized: Date;
}

export interface VariableSnapshot {
  id: VNID;
  name: string;
  timestamp: Date;
  description?: string;
  
  variables: Record<VNID, any>;
  relationships: VariableRelationship[];
  metadata: SnapshotMetadata;
  
  checksum: string;
  isValid: boolean;
  corruptionDetected: boolean;
  
  originalSize: number;
  compressedSize: number;
  compressionRatio: number;
}

export interface SnapshotMetadata {
  variableCount: number;
  relationshipCount: number;
  averageComplexity: number;
  memoryFootprint: number;
  captureTime: number;
  restorationTime?: number;
  tags: string[];
  category: 'manual' | 'automatic' | 'test' | 'backup';
}

export interface BrokenReference {
  sourceId: VNID;
  sourceType: 'scene' | 'character' | 'ui' | 'condition' | 'relationship';
  referencedVariableId: VNID;
  referenceLocation: string;
  errorType: 'missing' | 'type-mismatch' | 'scope-violation' | 'circular';
  suggestedFix?: string;
  severity: 'error' | 'warning';
}

export interface RefactorSuggestion {
  type: 'rename' | 'merge' | 'split' | 'scope-change' | 'type-change' | 'optimization';
  targetVariableIds: VNID[];
  description: string;
  reasoning: string;
  impact: 'low' | 'medium' | 'high';
  confidence: number;
  automation: 'automatic' | 'assisted' | 'manual';
  estimatedTime: number;
}

export interface VariableReport {
  generatedAt: Date;
  reportType: 'usage' | 'performance' | 'dependencies' | 'documentation';
  projectId: VNID;
  timeRange: {
    start: Date;
    end: Date;
  };
  
  summary: VariableReportSummary;
  
  usageAnalysis?: UsageAnalysis;
  performanceAnalysis?: PerformanceAnalysis;
  dependencyAnalysis?: DependencyAnalysis;
  recommendations: ReportRecommendation[];
  
  format: 'json' | 'markdown' | 'csv' | 'pdf';
  visualizations: GraphVisualization[];
}

export interface VariableReportSummary {
  totalVariables: number;
  totalRelationships: number;
  averageUsagePerVariable: number;
  mostUsedVariables: Array<{ id: VNID; count: number }>;
  performanceBottlenecks: VNID[];
  circularDependencies: number;
  orphanedVariables: number;
  memoryUsage: number;
  evaluationTime: number;
}

export interface UsageAnalysis {
  accessPatterns: AccessPattern[];
  hotspots: UsageHotspot[];
  unusedVariables: VNID[];
  overusedVariables: VNID[];
  temporalDistribution: TemporalUsage[];
}

export interface AccessPattern {
  pattern: string;
  frequency: number;
  variables: VNID[];
  efficiency: number;
}

export interface TemporalUsage {
  timeSlot: Date;
  accessCount: number;
  uniqueVariables: number;
  operationTypes: Record<EnhancedVariableOperator, number>;
}

export interface PerformanceAnalysis {
  evaluationTimes: Record<VNID, number>;
  memoryUsage: Record<VNID, number>;
  updateFrequencies: Record<VNID, number>;
  optimizationOpportunities: OptimizationOpportunity[];
  bottleneckAnalysis: BottleneckAnalysis;
}

export interface OptimizationOpportunity {
  variableId: VNID;
  currentPerformance: number;
  estimatedImprovement: number;
  optimizationType: OptimizationType;
  complexity: 'low' | 'medium' | 'high';
  priority: number;
}

export interface BottleneckAnalysis {
  criticalPath: VNID[];
  bottleneckNodes: VNID[];
  impactAssessment: Record<VNID, number>;
  mitigationStrategies: string[];
}

export interface DependencyAnalysis {
  dependencyGraph: DependencyGraph;
  complexityMetrics: ComplexityMetrics;
  stabilityMetrics: StabilityMetrics;
  refactoringOpportunities: RefactorSuggestion[];
}

export interface ComplexityMetrics {
  averageDepth: number;
  maxDepth: number;
  cyclomaticComplexity: number;
  couplingIndex: number;
  cohesionIndex: number;
}

export interface StabilityMetrics {
  changeFrequency: Record<VNID, number>;
  errorRate: Record<VNID, number>;
  reliabilityScore: number;
  maintainabilityIndex: number;
}

export interface ReportRecommendation {
  category: 'performance' | 'structure' | 'usage' | 'maintenance';
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  actionItems: string[];
  estimatedImpact: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface GraphVisualization {
  type: 'dependency-graph' | 'usage-timeline' | 'performance-chart' | 'relationship-map';
  title: string;
  data: any;
  config: VisualizationConfig;
}

export interface VisualizationConfig {
  width: number;
  height: number;
  interactive: boolean;
  theme: 'light' | 'dark' | 'auto';
  exportFormats: string[];
  animations: boolean;
}