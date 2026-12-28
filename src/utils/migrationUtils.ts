
import { VNID } from '../types';
import { VNProject } from '../types/project';

export type SchemaVersion = '2.0' | '2.1' | '2.2';

export interface MigrationResult {
  success: boolean;
  fromVersion: SchemaVersion;
  toVersion: SchemaVersion;
  changes: MigrationChange[];
  warnings: string[];
  errors: MigrationError[];
  backupId?: string;
  duration: number;
  timestamp: Date;
}

export interface MigrationChange {
  type: 'added' | 'modified' | 'removed' | 'renamed';
  path: string;
  description: string;
  oldValue?: any;
  newValue?: any;
}

export interface MigrationError {
  severity: 'error' | 'warning';
  code: string;
  message: string;
  path?: string;
  suggestedFix?: string;
}

export interface MigrationStrategy {
  version: SchemaVersion;
  migrate: (project: any) => MigrationResult;
  validate: (project: any) => boolean;
  rollback?: (project: any, backup: any) => boolean;
}

export interface ProjectBackup {
  id: string;
  projectId: VNID;
  version: SchemaVersion;
  data: any;
  timestamp: Date;
  reason: string;
  size: number;
}

export class MigrationUtils {
  private strategies: Map<string, MigrationStrategy> = new Map();
  private backups: Map<string, ProjectBackup> = new Map();
  private maxBackups: number = 5;

  constructor() {
    this.registerDefaultStrategies();
  }

  detectVersion(project: any): SchemaVersion {
    if (project.schemaVersion) {
      return project.schemaVersion as SchemaVersion;
    }

    if (this.hasEnhancedFeatures(project)) {
      return '2.1';
    }

    return '2.0';
  }

  private hasEnhancedFeatures(project: any): boolean {
    return !!(
      project.templates ||
      project.enhancedVariables ||
      project.contextPanels ||
      project.wizards
    );
  }

  async migrateToVersion(
    project: any,
    targetVersion: SchemaVersion,
    options: { createBackup?: boolean; validateAfter?: boolean } = {}
  ): Promise<MigrationResult> {
    const startTime = performance.now();
    const currentVersion = this.detectVersion(project);

    if (currentVersion === targetVersion) {
      return {
        success: true,
        fromVersion: currentVersion,
        toVersion: targetVersion,
        changes: [],
        warnings: ['Project is already at target version'],
        errors: [],
        duration: performance.now() - startTime,
        timestamp: new Date()
      };
    }

    let backupId: string | undefined;
    if (options.createBackup !== false) {
      backupId = await this.createBackup(project, currentVersion, 'pre-migration');
    }

    const path = this.getMigrationPath(currentVersion, targetVersion);
    if (!path || path.length === 0) {
      return {
        success: false,
        fromVersion: currentVersion,
        toVersion: targetVersion,
        changes: [],
        warnings: [],
        errors: [{
          severity: 'error',
          code: 'NO_MIGRATION_PATH',
          message: `No migration path from ${currentVersion} to ${targetVersion}`,
          suggestedFix: 'Manual migration may be required'
        }],
        backupId,
        duration: performance.now() - startTime,
        timestamp: new Date()
      };
    }

    const allChanges: MigrationChange[] = [];
    const allWarnings: string[] = [];
    const allErrors: MigrationError[] = [];
    let migratedProject = { ...project };

    for (const version of path) {
      const strategy = this.strategies.get(version);
      if (!strategy) {
        allErrors.push({
          severity: 'error',
          code: 'MISSING_STRATEGY',
          message: `No migration strategy for version ${version}`
        });
        break;
      }

      const result = strategy.migrate(migratedProject);
      if (!result.success) {
        allErrors.push(...result.errors);
        break;
      }

      migratedProject = this.applyChanges(migratedProject, result.changes);
      allChanges.push(...result.changes);
      allWarnings.push(...result.warnings);
    }

    if (options.validateAfter !== false && allErrors.length === 0) {
      const validationErrors = this.validateProject(migratedProject, targetVersion);
      allErrors.push(...validationErrors);
    }

    if (allErrors.filter(e => e.severity === 'error').length === 0) {
      Object.assign(project, migratedProject);
      project.schemaVersion = targetVersion;
    }

    return {
      success: allErrors.filter(e => e.severity === 'error').length === 0,
      fromVersion: currentVersion,
      toVersion: targetVersion,
      changes: allChanges,
      warnings: allWarnings,
      errors: allErrors,
      backupId,
      duration: performance.now() - startTime,
      timestamp: new Date()
    };
  }

  private getMigrationPath(from: SchemaVersion, to: SchemaVersion): SchemaVersion[] {
    const versions: SchemaVersion[] = ['2.0', '2.1', '2.2'];
    const fromIndex = versions.indexOf(from);
    const toIndex = versions.indexOf(to);

    if (fromIndex === -1 || toIndex === -1 || fromIndex >= toIndex) {
      return [];
    }

    return versions.slice(fromIndex + 1, toIndex + 1);
  }

  private applyChanges(project: any, changes: MigrationChange[]): any {
    const updated = JSON.parse(JSON.stringify(project));

    for (const change of changes) {
      const pathParts = change.path.split('.');
      let current = updated;

      for (let i = 0; i < pathParts.length - 1; i++) {
        const part = pathParts[i];
        if (!(part in current)) {
          current[part] = {};
        }
        current = current[part];
      }

      const finalKey = pathParts[pathParts.length - 1];

      switch (change.type) {
        case 'added':
        case 'modified':
          current[finalKey] = change.newValue;
          break;
        case 'removed':
          delete current[finalKey];
          break;
        case 'renamed':
          if (change.oldValue && change.newValue) {
            current[change.newValue as string] = current[change.oldValue as string];
            delete current[change.oldValue as string];
          }
          break;
      }
    }

    return updated;
  }

  private validateProject(project: any, version: SchemaVersion): MigrationError[] {
    const errors: MigrationError[] = [];

    switch (version) {
      case '2.1':
        errors.push(...this.validateV21Features(project));
        break;
      case '2.2':
        errors.push(...this.validateV22Features(project));
        break;
    }

    return errors;
  }

  private validateV21Features(project: any): MigrationError[] {
    const errors: MigrationError[] = [];

    if (project.templates && !Array.isArray(project.templates)) {
      errors.push({
        severity: 'error',
        code: 'INVALID_TEMPLATES',
        message: 'Templates must be an array',
        path: 'templates'
      });
    }

    return errors;
  }

  private validateV22Features(project: any): MigrationError[] {
    return [];
  }

  async createBackup(project: any, version: SchemaVersion, reason: string): Promise<string> {
    const backupId = `backup_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const data = JSON.parse(JSON.stringify(project));

    const backup: ProjectBackup = {
      id: backupId,
      projectId: project.id || 'unknown',
      version,
      data,
      timestamp: new Date(),
      reason,
      size: JSON.stringify(data).length
    };

    this.backups.set(backupId, backup);

    if (this.backups.size > this.maxBackups) {
      const oldestBackup = Array.from(this.backups.values())
        .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())[0];
      this.backups.delete(oldestBackup.id);
    }

    return backupId;
  }

  restoreBackup(backupId: string): any | null {
    const backup = this.backups.get(backupId);
    if (!backup) {
      return null;
    }

    return JSON.parse(JSON.stringify(backup.data));
  }

  listBackups(projectId?: VNID): ProjectBackup[] {
    const allBackups = Array.from(this.backups.values());
    
    if (projectId) {
      return allBackups.filter(b => b.projectId === projectId);
    }

    return allBackups;
  }

  private registerDefaultStrategies(): void {
    this.strategies.set('2.1', {
      version: '2.1',
      migrate: (project: any): MigrationResult => {
        const changes: MigrationChange[] = [];
        const warnings: string[] = [];
        const errors: MigrationError[] = [];

        if (!project.templates) {
          changes.push({
            type: 'added',
            path: 'templates',
            description: 'Added templates array for template system',
            newValue: []
          });
        }

        if (!project.enhancedVariables) {
          changes.push({
            type: 'added',
            path: 'enhancedVariables',
            description: 'Added enhanced variables object',
            newValue: {
              relationships: [],
              watchers: [],
              history: []
            }
          });
        }

        if (project.variables && Array.isArray(project.variables)) {
          warnings.push(`${project.variables.length} variables will be enhanced with new features`);
        }

        return {
          success: true,
          fromVersion: '2.0',
          toVersion: '2.1',
          changes,
          warnings,
          errors,
          duration: 0,
          timestamp: new Date()
        };
      },
      validate: (project: any): boolean => {
        return !!(project.templates);
      }
    });

    this.strategies.set('2.2', {
      version: '2.2',
      migrate: (project: any): MigrationResult => {
        return {
          success: true,
          fromVersion: '2.1',
          toVersion: '2.2',
          changes: [],
          warnings: ['Version 2.2 migration not yet implemented'],
          errors: [],
          duration: 0,
          timestamp: new Date()
        };
      },
      validate: (project: any): boolean => {
        return true;
      }
    });
  }

  registerStrategy(strategy: MigrationStrategy): void {
    this.strategies.set(strategy.version, strategy);
  }

  needsMigration(project: any, targetVersion: SchemaVersion): boolean {
    const currentVersion = this.detectVersion(project);
    return currentVersion !== targetVersion;
  }

  async previewMigration(
    project: any,
    targetVersion: SchemaVersion
  ): Promise<MigrationResult> {
    const projectCopy = JSON.parse(JSON.stringify(project));
    return this.migrateToVersion(projectCopy, targetVersion, {
      createBackup: false,
      validateAfter: true
    });
  }

  clearBackups(projectId?: VNID): number {
    if (projectId) {
      const toRemove = Array.from(this.backups.values())
        .filter(b => b.projectId === projectId);
      toRemove.forEach(b => this.backups.delete(b.id));
      return toRemove.length;
    }

    const count = this.backups.size;
    this.backups.clear();
    return count;
  }

  exportProject(project: any): { data: any; version: SchemaVersion; exported: Date } {
    const version = this.detectVersion(project);
    return {
      data: JSON.parse(JSON.stringify(project)),
      version,
      exported: new Date()
    };
  }

  async importProject(
    importedData: any,
    targetVersion: SchemaVersion,
    options: { createBackup?: boolean } = {}
  ): Promise<{ project: any; migrationResult: MigrationResult }> {
    const project = importedData.data || importedData;
    const migrationResult = await this.migrateToVersion(project, targetVersion, options);

    return {
      project: migrationResult.success ? project : null,
      migrationResult
    };
  }
}

export const migrationUtils = new MigrationUtils();
