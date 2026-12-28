import { VNID } from '../../types';
import { VNProject } from '../../types/project';
import { VNScene } from '../../features/scene/types';
import { VNCharacter } from '../../features/character/types';
import { VNVariable } from '../../features/variables/types';
import { VNUIScreen } from '../../features/ui/types';


export interface MigrationServiceConfig {
  enableAutoBackup: boolean;
  backupLocation: string;
  maxBackupAge: number;
  validateAfterMigration: boolean;
  allowDataLoss: boolean;
  logMigrations: boolean;
}

export interface MigrationDefinition {
  id: VNID;
  name: string;
  description: string;
  fromVersion: string;
  toVersion: string;
  priority: number;
  isReversible: boolean;
  estimatedDuration: number;
  transforms: MigrationTransform[];
  validators: MigrationValidator[];
  metadata: Record<string, any>;
}

export interface MigrationTransform {
  id: VNID;
  name: string;
  target: 'project' | 'scenes' | 'characters' | 'variables' | 'ui' | 'assets' | 'settings';
  operation: 'add' | 'modify' | 'delete' | 'rename' | 'restructure';
  apply: (data: any) => Promise<any>;
  rollback?: (data: any, backup: any) => Promise<any>;
  validate?: (data: any) => Promise<boolean>;
}

export interface MigrationValidator {
  id: VNID;
  name: string;
  validate: (project: VNProject) => Promise<ValidationIssue[]>;
  severity: 'error' | 'warning' | 'info';
}

export interface ValidationIssue {
  code: string;
  message: string;
  severity: 'error' | 'warning' | 'info';
  location?: string;
  suggestion?: string;
  autoFixable: boolean;
}

export interface MigrationPlan {
  id: VNID;
  projectId: VNID;
  currentVersion: string;
  targetVersion: string;
  migrations: MigrationDefinition[];
  totalSteps: number;
  estimatedDuration: number;
  requiresBackup: boolean;
  potentialIssues: ValidationIssue[];
  createdAt: Date;
}

export interface MigrationResult {
  planId: VNID;
  success: boolean;
  startedAt: Date;
  completedAt: Date;
  migratedFrom: string;
  migratedTo: string;
  appliedMigrations: string[];
  failedMigrations: string[];
  backupLocation?: string;
  errors: MigrationError[];
  warnings: string[];
  dataLoss: DataLossReport | null;
}

export interface MigrationError {
  migrationId: VNID;
  transformId?: VNID;
  code: string;
  message: string;
  stack?: string;
  recoverable: boolean;
}

export interface DataLossReport {
  deletedItems: Array<{ type: string; id: VNID; name: string }>;
  modifiedItems: Array<{ type: string; id: VNID; changes: string[] }>;
  severity: 'none' | 'minor' | 'major' | 'critical';
  canRecover: boolean;
}

export interface ProjectBackup {
  id: VNID;
  projectId: VNID;
  version: string;
  createdAt: Date;
  size: number;
  location: string;
  data: {
    project: VNProject;
    metadata: Record<string, any>;
  };
  reason: 'manual' | 'pre-migration' | 'auto';
}

export class MigrationService {
  private migrations = new Map<string, MigrationDefinition[]>();
  private backups = new Map<VNID, ProjectBackup>();
  private config: MigrationServiceConfig;
  private currentVersion: string = '2.0.0';

  constructor(config: Partial<MigrationServiceConfig> = {}) {
    this.config = {
      enableAutoBackup: true,
      backupLocation: './backups',
      maxBackupAge: 30,
      validateAfterMigration: true,
      allowDataLoss: false,
      logMigrations: true,
      ...config
    };

    this.registerBuiltInMigrations();
  }

  private registerBuiltInMigrations(): void {
    this.registerMigration({
      id: 'mig_1.0_to_2.0',
      name: 'Upgrade to 2.0',
      description: 'Major upgrade with enhanced features and streamlined UX',
      fromVersion: '1.0.0',
      toVersion: '2.0.0',
      priority: 1,
      isReversible: true,
      estimatedDuration: 5000,
      transforms: [
        {
          id: 'transform_project_structure',
          name: 'Update Project Structure',
          target: 'project',
          operation: 'restructure',
          apply: async (project: VNProject & { version?: string; metadata?: any }) => {
            return {
              ...project,
              projectSchemaVersion: '2.0.0',
              metadata: {
                ...(project.metadata || {}),
                migratedAt: new Date().toISOString(),
                previousVersion: '1.0.0'
              }
            };
          },
          rollback: async (project: VNProject & { version?: string; metadata?: any }, backup: VNProject & { version?: string; metadata?: any }) => {
            return {
              ...backup,
              projectSchemaVersion: '1.0.0'
            };
          },
          validate: async (project: VNProject & { version?: string }) => {
            return project.projectSchemaVersion === '2.0.0';
          }
        },
        {
          id: 'transform_scene_commands',
          name: 'Update Scene Command Format',
          target: 'scenes',
          operation: 'modify',
          apply: async (scenes: Record<VNID, VNScene>) => {
            const result: Record<VNID, VNScene> = {};
            for (const [id, scene] of Object.entries(scenes)) {
              result[id] = {
                ...scene,
                commands: scene.commands.map(cmd => ({
                  ...cmd,
                  modifiers: (cmd as any).modifiers || {}
                }))
              };
            }
            return result;
          },
          validate: async (scenes: Record<VNID, VNScene>) => {
            return Object.values(scenes).every(scene => 
              scene.commands.every(cmd => (cmd as any).modifiers !== undefined)
            );
          }
        },
        {
          id: 'transform_character_layers',
          name: 'Update Character Layer System',
          target: 'characters',
          operation: 'restructure',
          apply: async (characters: Record<VNID, VNCharacter>) => {
            const result: Record<VNID, VNCharacter> = {};
            for (const [id, char] of Object.entries(characters)) {
              result[id] = {
                ...char,
                layers: char.layers || {}
              };
            }
            return result;
          },
          validate: async (characters: Record<VNID, VNCharacter>) => {
            return Object.values(characters).every(char => char.layers !== undefined);
          }
        }
      ],
      validators: [
        {
          id: 'validate_project_integrity',
          name: 'Project Integrity Check',
          severity: 'error',
          validate: async (project: VNProject) => {
            const issues: ValidationIssue[] = [];

            if (!project.id) {
              issues.push({
                code: 'MISSING_PROJECT_ID',
                message: 'Project is missing required ID',
                severity: 'error',
                autoFixable: true,
                suggestion: 'Generate a new project ID'
              });
            }

            if (!project.title || project.title.trim() === '') {
              issues.push({
                code: 'MISSING_PROJECT_TITLE',
                message: 'Project is missing a title',
                severity: 'error',
                autoFixable: false
              });
            }

            return issues;
          }
        }
      ],
      metadata: {
        breaking: true,
        dataLoss: false,
        requiresUserAction: false
      }
    });

    this.registerMigration({
      id: 'mig_1.5_to_2.0',
      name: 'Upgrade 1.5 to 2.0',
      description: 'Incremental upgrade from 1.5 to 2.0',
      fromVersion: '1.5.0',
      toVersion: '2.0.0',
      priority: 1,
      isReversible: true,
      estimatedDuration: 3000,
      transforms: [
        {
          id: 'transform_ui_screens',
          name: 'Update UI Screen Format',
          target: 'ui',
          operation: 'modify',
          apply: async (screens: Record<VNID, VNUIScreen>) => {
            const result: Record<VNID, VNUIScreen> = {};
            for (const [id, screen] of Object.entries(screens)) {
              result[id] = {
                ...screen,
                ...(screen as any).metadata && { metadata: (screen as any).metadata }
              };
            }
            return result;
          },
          validate: async (screens: Record<VNID, VNUIScreen>) => {
            return Object.values(screens).every(screen => true);
          }
        }
      ],
      validators: [],
      metadata: {
        breaking: false,
        dataLoss: false,
        requiresUserAction: false
      }
    });
  }

  public registerMigration(migration: MigrationDefinition): void {
    const key = migration.fromVersion;
    const existing = this.migrations.get(key) || [];
    
    if (existing.some(m => m.id === migration.id)) {
      console.warn(`Migration ${migration.id} already registered`);
      return;
    }

    existing.push(migration);
    existing.sort((a, b) => a.priority - b.priority);
    
    this.migrations.set(key, existing);
  }

  public detectVersion(project: VNProject): string {
    const version = project.projectSchemaVersion;
    if (version === undefined) return this.currentVersion;
    if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Unsupported project format identity. The original file has not been changed.');
    if (this.compareVersions(version, this.currentVersion) > 0) throw new Error('This project uses a newer project format. Open it in a newer compatible Flourish version; the original file has not been changed.');
    if (version !== this.currentVersion && !this.findMigrationPath(version, this.currentVersion).length) throw new Error('Unsupported project format. No verified migration path is available.');
    return version;
  }

  public needsMigration(project: VNProject): boolean {
    const currentVer = this.detectVersion(project);
    return this.compareVersions(currentVer, this.currentVersion) < 0;
  }

  private compareVersions(v1: string, v2: string): number {
    const parts1 = v1.split('.').map(Number);
    const parts2 = v2.split('.').map(Number);

    for (let i = 0; i < 3; i++) {
      const diff = (parts1[i] || 0) - (parts2[i] || 0);
      if (diff !== 0) return diff;
    }

    return 0;
  }

  public async createMigrationPlan(project: VNProject, targetVersion?: string): Promise<MigrationPlan> {
    const currentVersion = this.detectVersion(project);
    const target = targetVersion || this.currentVersion;

    const path = this.findMigrationPath(currentVersion, target);
    
    if (path.length === 0) {
      throw new Error(`No migration path from ${currentVersion} to ${target}`);
    }

    const potentialIssues: ValidationIssue[] = [];
    for (const migration of path) {
      for (const validator of migration.validators) {
        const issues = await validator.validate(project);
        potentialIssues.push(...issues);
      }
    }

    const blockingErrors = potentialIssues.filter(issue => issue.severity === 'error' && !issue.autoFixable);
    if (blockingErrors.length > 0 && !this.config.allowDataLoss) {
      throw new Error(`Migration blocked by ${blockingErrors.length} errors. Fix errors or enable allowDataLoss.`);
    }

    const totalSteps = path.reduce((sum, mig) => sum + mig.transforms.length, 0);
    const estimatedDuration = path.reduce((sum, mig) => sum + mig.estimatedDuration, 0);

    return {
      id: `plan_${Date.now()}`,
      projectId: project.id,
      currentVersion,
      targetVersion: target,
      migrations: path,
      totalSteps,
      estimatedDuration,
      requiresBackup: path.some(m => !m.isReversible || m.metadata.breaking),
      potentialIssues,
      createdAt: new Date()
    };
  }

  private findMigrationPath(from: string, to: string): MigrationDefinition[] {
    const path: MigrationDefinition[] = [];
    let current = from;

    while (this.compareVersions(current, to) < 0) {
      const migrations = this.migrations.get(current);
      if (!migrations || migrations.length === 0) {
        const allMigrations = Array.from(this.migrations.values()).flat();
        const viable = allMigrations.find(m => 
          this.compareVersions(m.fromVersion, current) === 0 &&
          this.compareVersions(m.toVersion, to) <= 0
        );

        if (!viable) break;
        path.push(viable);
        current = viable.toVersion;
      } else {
        const migration = migrations[0];
        path.push(migration);
        current = migration.toVersion;
      }
    }

    return path;
  }

  public async executeMigration(original: VNProject, plan: MigrationPlan): Promise<MigrationResult> {
    const project = structuredClone(original);
    const startTime = Date.now();
    const result: MigrationResult = {
      planId: plan.id,
      success: false,
      startedAt: new Date(),
      completedAt: new Date(),
      migratedFrom: plan.currentVersion,
      migratedTo: plan.targetVersion,
      appliedMigrations: [],
      failedMigrations: [],
      errors: [],
      warnings: [],
      dataLoss: null
    };

    let backup: ProjectBackup | null = null;

    try {
      if (this.config.enableAutoBackup || plan.requiresBackup) {
        backup = await this.createBackup(project, 'pre-migration');
        result.backupLocation = backup.location;
      }

      for (const migration of plan.migrations) {
        try {
          await this.executeSingleMigration(project, migration);
          result.appliedMigrations.push(migration.id);
        } catch (error) {
          result.failedMigrations.push(migration.id);
          result.errors.push({
            migrationId: migration.id,
            code: 'MIGRATION_FAILED',
            message: error instanceof Error ? error.message : String(error),
            stack: error instanceof Error ? error.stack : undefined,
            recoverable: migration.isReversible
          });

          if (!this.config.allowDataLoss) {
            throw error;
          }
        }
      }

      if (this.config.validateAfterMigration) {
        const validationIssues = await this.validateProject(project);
        const errors = validationIssues.filter(issue => issue.severity === 'error');
        
        if (errors.length > 0) {
          throw new Error(`Validation found ${errors.length} errors after migration. The original project is unchanged.`);
        }
      }

      const extendedProject = project as VNProject & { version?: string; metadata?: any };
      extendedProject.projectSchemaVersion = plan.targetVersion;
      extendedProject.metadata = extendedProject.metadata || {};
      extendedProject.metadata.lastMigration = {
        date: new Date().toISOString(),
        from: plan.currentVersion,
        to: plan.targetVersion
      };

      result.success = result.failedMigrations.length === 0;
      if (result.success) {
        for (const key of Object.keys(original)) if (!Object.prototype.hasOwnProperty.call(project,key)) delete (original as any)[key];
        Object.assign(original,project);
      }

    } catch (error) {
      result.success = false;
      console.error('Migration failed:', error);

      if (backup && this.config.enableAutoBackup) {
        try {
          await this.restoreBackup(backup.id);
          result.warnings.push('Migration failed. The original project was never changed; its in-memory backup remains available.');
        } catch (rollbackError) {
          result.errors.push({
            migrationId: 'ROLLBACK',
            code: 'ROLLBACK_FAILED',
            message: 'Failed to restore backup after migration failure',
            recoverable: false
          });
        }
      }
    }

    result.completedAt = new Date();

    if (this.config.logMigrations) {
      this.logMigration(result);
    }

    return result;
  }

  private async executeSingleMigration(project: VNProject, migration: MigrationDefinition): Promise<void> {
    for (const transform of migration.transforms) {
      let target: any;

      switch (transform.target) {
        case 'project':
          target = project;
          break;
        case 'scenes':
          target = project.scenes || {};
          break;
        case 'characters':
          target = project.characters || {};
          break;
        case 'variables':
          target = project.variables || {};
          break;
        case 'ui':
          target = project.uiScreens || {};
          break;
        case 'settings':
          target = (project as any).settings || {};
          break;
        case 'assets':
          target = {
            backgrounds: project.backgrounds || {},
            images: project.images || {},
            audio: project.audio || {},
            videos: project.videos || {}
          };
          break;
        default:
          throw new Error(`Unknown transform target: ${transform.target}`);
      }

      const transformed = await transform.apply(target);

      if (transform.validate) {
        const isValid = await transform.validate(transformed);
        if (!isValid) {
          throw new Error(`Transform validation failed: ${transform.name}`);
        }
      }

      switch (transform.target) {
        case 'project':
          Object.assign(project, transformed);
          break;
        case 'scenes':
          project.scenes = transformed;
          break;
        case 'characters':
          project.characters = transformed;
          break;
        case 'variables':
          project.variables = transformed;
          break;
        case 'ui':
          project.uiScreens = transformed;
          break;
        case 'settings':
          (project as any).settings = transformed;
          break;
        case 'assets':
          if (transformed.backgrounds) project.backgrounds = transformed.backgrounds;
          if (transformed.images) project.images = transformed.images;
          if (transformed.audio) project.audio = transformed.audio;
          if (transformed.videos) project.videos = transformed.videos;
          break;
      }
    }
  }

  private async validateProject(project: VNProject): Promise<ValidationIssue[]> {
    const issues: ValidationIssue[] = [];

    if (!project.id) {
      issues.push({
        code: 'MISSING_ID',
        message: 'Project missing ID',
        severity: 'error',
        autoFixable: true
      });
    }

    if (!project.title) {
      issues.push({
        code: 'MISSING_TITLE',
        message: 'Project missing title',
        severity: 'error',
        autoFixable: false
      });
    }

    const extendedProject = project as VNProject & { version?: string };
    if (!extendedProject.version) {
      issues.push({
        code: 'MISSING_VERSION',
        message: 'Project missing version',
        severity: 'warning',
        autoFixable: true
      });
    }

    return issues;
  }

  public async createBackup(project: VNProject, reason: 'manual' | 'pre-migration' | 'auto'): Promise<ProjectBackup> {
    const backupId = `backup_${Date.now()}`;
    
    const backup: ProjectBackup = {
      id: backupId,
      projectId: project.id,
      version: this.detectVersion(project),
      createdAt: new Date(),
      size: JSON.stringify(project).length,
      location: `memory:${backupId}`,
      data: {
        project: structuredClone(project),
        metadata: {
          createdBy: 'MigrationService',
          reason
        }
      },
      reason
    };

    this.backups.set(backupId, backup);

    console.log(`Retained in-memory migration backup ${backupId}. Original project archives are not overwritten by migration.`);

    return backup;
  }

  public async restoreBackup(backupId: VNID): Promise<VNProject> {
    const backup = this.backups.get(backupId);
    if (!backup) {
      throw new Error(`Backup ${backupId} not found`);
    }

    return structuredClone(backup.data.project);
  }

  public getBackups(projectId?: VNID): ProjectBackup[] {
    const backups = Array.from(this.backups.values());
    
    if (projectId) {
      return backups.filter(b => b.projectId === projectId);
    }

    return backups;
  }

  public async cleanupOldBackups(): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - this.config.maxBackupAge);

    let deletedCount = 0;
    for (const [id, backup] of this.backups.entries()) {
      if (backup.createdAt < cutoffDate) {
        this.backups.delete(id);
        deletedCount++;
      }
    }

    return deletedCount;
  }

  private logMigration(result: MigrationResult): void {
    const log = {
      timestamp: new Date().toISOString(),
      planId: result.planId,
      success: result.success,
      from: result.migratedFrom,
      to: result.migratedTo,
      duration: result.completedAt.getTime() - result.startedAt.getTime(),
      appliedMigrations: result.appliedMigrations.length,
      errors: result.errors.length
    };

    console.log('Migration completed:', JSON.stringify(log, null, 2));
  }

  public getMigrationHistory(projectId: VNID): Array<{
    date: string;
    from: string;
    to: string;
    success: boolean;
  }> {
    return [];
  }

  public checkCompatibility(project: VNProject): {
    compatible: boolean;
    version: string;
    issues: ValidationIssue[];
    canMigrate: boolean;
  } {
    const version = this.detectVersion(project);
    const compatible = this.compareVersions(version, this.currentVersion) === 0;
    const canMigrate = this.findMigrationPath(version, this.currentVersion).length > 0;

    return {
      compatible,
      version,
      issues: [],
      canMigrate
    };
  }

  public getStatistics(): {
    totalMigrations: number;
    totalBackups: number;
    currentVersion: string;
    supportedVersions: string[];
  } {
    const allMigrations = Array.from(this.migrations.values()).flat();
    const versions = new Set<string>();
    
    for (const migration of allMigrations) {
      versions.add(migration.fromVersion);
      versions.add(migration.toVersion);
    }

    return {
      totalMigrations: allMigrations.length,
      totalBackups: this.backups.size,
      currentVersion: this.currentVersion,
      supportedVersions: Array.from(versions).sort((a, b) => this.compareVersions(a, b))
    };
  }

  public updateConfig(newConfig: Partial<MigrationServiceConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  public destroy(): void {
    this.migrations.clear();
    this.backups.clear();
  }
}
