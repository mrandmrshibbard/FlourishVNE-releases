
export type ProficiencyLevel = 'beginner' | 'intermediate' | 'advanced' | 'expert';

export type FeatureCategory = 
  | 'basic-editing'
  | 'advanced-logic'
  | 'template-customization'
  | 'performance-tuning'
  | 'advanced-variables'
  | 'custom-scripting';

export interface Feature {
  id: string;
  name: string;
  description: string;
  category: FeatureCategory;
  requiredLevel: ProficiencyLevel;
  dependencies?: string[];
  usageCount: number;
  lastUsed?: Date;
  unlocked: boolean;
}

export interface UserProgress {
  level: ProficiencyLevel;
  experiencePoints: number;
  completedTasks: string[];
  unlockedFeatures: string[];
  createdAt: Date;
  lastActive: Date;
}

export class ProgressiveDisclosure {
  private static instance: ProgressiveDisclosure;
  private features: Map<string, Feature> = new Map();
  private userProgress: UserProgress;
  private storageKey = 'flourish_user_progress';
  private listeners: Set<(progress: UserProgress) => void> = new Set();

  private constructor() {
    this.userProgress = this.loadProgress();
    this.initializeFeatures();
  }

  public static getInstance(): ProgressiveDisclosure {
    if (!ProgressiveDisclosure.instance) {
      ProgressiveDisclosure.instance = new ProgressiveDisclosure();
    }
    return ProgressiveDisclosure.instance;
  }

  private initializeFeatures(): void {
    const featureDefinitions: Feature[] = [
      {
        id: 'scene-creation',
        name: 'Scene Creation',
        description: 'Create and edit basic scenes',
        category: 'basic-editing',
        requiredLevel: 'beginner',
        usageCount: 0,
        unlocked: true
      },
      {
        id: 'character-management',
        name: 'Character Management',
        description: 'Add and customize characters',
        category: 'basic-editing',
        requiredLevel: 'beginner',
        usageCount: 0,
        unlocked: true
      },
      {
        id: 'dialogue-editing',
        name: 'Dialogue Editing',
        description: 'Write and edit dialogue',
        category: 'basic-editing',
        requiredLevel: 'beginner',
        usageCount: 0,
        unlocked: true
      },

      {
        id: 'choice-branching',
        name: 'Choice Branching',
        description: 'Create branching story paths',
        category: 'advanced-logic',
        requiredLevel: 'intermediate',
        dependencies: ['scene-creation', 'dialogue-editing'],
        usageCount: 0,
        unlocked: false
      },
      {
        id: 'variable-management',
        name: 'Variable Management',
        description: 'Create and manage story variables',
        category: 'advanced-logic',
        requiredLevel: 'intermediate',
        usageCount: 0,
        unlocked: false
      },
      {
        id: 'template-usage',
        name: 'Template Usage',
        description: 'Use pre-built templates',
        category: 'template-customization',
        requiredLevel: 'intermediate',
        dependencies: ['scene-creation'],
        usageCount: 0,
        unlocked: false
      },

      {
        id: 'template-customization',
        name: 'Template Customization',
        description: 'Customize and create templates',
        category: 'template-customization',
        requiredLevel: 'advanced',
        dependencies: ['template-usage'],
        usageCount: 0,
        unlocked: false
      },
      {
        id: 'advanced-variables',
        name: 'Advanced Variables',
        description: 'Complex variable relationships and formulas',
        category: 'advanced-variables',
        requiredLevel: 'advanced',
        dependencies: ['variable-management'],
        usageCount: 0,
        unlocked: false
      },

      {
        id: 'performance-optimization',
        name: 'Performance Optimization',
        description: 'Fine-tune project performance',
        category: 'performance-tuning',
        requiredLevel: 'expert',
        dependencies: ['advanced-variables'],
        usageCount: 0,
        unlocked: false
      },
      {
        id: 'custom-scripting',
        name: 'Custom Scripting',
        description: 'Write custom JavaScript logic',
        category: 'custom-scripting',
        requiredLevel: 'expert',
        dependencies: ['advanced-variables'],
        usageCount: 0,
        unlocked: false
      }
    ];

    featureDefinitions.forEach(feature => {
      this.features.set(feature.id, feature);
    });

    this.evaluateUnlocks();
  }

  public isFeatureUnlocked(featureId: string): boolean {
    const feature = this.features.get(featureId);
    return feature?.unlocked || false;
  }

  public getFeature(featureId: string): Feature | null {
    return this.features.get(featureId) || null;
  }

  public getFeaturesByCategory(category: FeatureCategory): Feature[] {
    return Array.from(this.features.values())
      .filter(f => f.category === category);
  }

  public getUnlockedFeatures(): Feature[] {
    return Array.from(this.features.values())
      .filter(f => f.unlocked);
  }

  public getLockedFeatures(): Feature[] {
    return Array.from(this.features.values())
      .filter(f => !f.unlocked);
  }

  public trackFeatureUsage(featureId: string): void {
    const feature = this.features.get(featureId);
    if (feature && feature.unlocked) {
      feature.usageCount++;
      feature.lastUsed = new Date();
      
      this.awardExperience(5);
      
      this.evaluateUnlocks();
      
      this.persistProgress();
      this.notifyListeners();
    }
  }

  public completeTask(taskId: string, experiencePoints: number = 10): void {
    if (!this.userProgress.completedTasks.includes(taskId)) {
      this.userProgress.completedTasks.push(taskId);
      this.awardExperience(experiencePoints);
      this.evaluateUnlocks();
      this.persistProgress();
      this.notifyListeners();
    }
  }

  private awardExperience(points: number): void {
    this.userProgress.experiencePoints += points;
    this.userProgress.lastActive = new Date();
    
    const newLevel = this.calculateLevel(this.userProgress.experiencePoints);
    if (newLevel !== this.userProgress.level) {
      this.userProgress.level = newLevel;
    }
  }

  private calculateLevel(experience: number): ProficiencyLevel {
    if (experience >= 500) return 'expert';
    if (experience >= 200) return 'advanced';
    if (experience >= 50) return 'intermediate';
    return 'beginner';
  }

  private evaluateUnlocks(): void {
    let unlockedSomething = false;

    this.features.forEach(feature => {
      if (feature.unlocked) return;

      if (!this.meetsLevelRequirement(feature.requiredLevel)) return;

      if (feature.dependencies && !this.meetsDependencies(feature.dependencies)) return;

      feature.unlocked = true;
      this.userProgress.unlockedFeatures.push(feature.id);
      unlockedSomething = true;
    });

    if (unlockedSomething) {
      this.persistProgress();
      this.notifyListeners();
    }
  }

  private meetsLevelRequirement(required: ProficiencyLevel): boolean {
    const levelOrder: ProficiencyLevel[] = ['beginner', 'intermediate', 'advanced', 'expert'];
    const userIndex = levelOrder.indexOf(this.userProgress.level);
    const requiredIndex = levelOrder.indexOf(required);
    return userIndex >= requiredIndex;
  }

  private meetsDependencies(dependencies: string[]): boolean {
    return dependencies.every(depId => {
      const feature = this.features.get(depId);
      return feature?.unlocked || false;
    });
  }

  public getProgress(): UserProgress {
    return { ...this.userProgress };
  }

  public getStatistics() {
    const total = this.features.size;
    const unlocked = this.getUnlockedFeatures().length;
    const locked = this.getLockedFeatures().length;

    return {
      level: this.userProgress.level,
      experiencePoints: this.userProgress.experiencePoints,
      nextLevelAt: this.getNextLevelExperience(),
      totalFeatures: total,
      unlockedFeatures: unlocked,
      lockedFeatures: locked,
      completedTasks: this.userProgress.completedTasks.length,
      unlockProgress: Math.round((unlocked / total) * 100)
    };
  }

  private getNextLevelExperience(): number {
    const current = this.userProgress.level;
    switch (current) {
      case 'beginner': return 50;
      case 'intermediate': return 200;
      case 'advanced': return 500;
      case 'expert': return 500;
    }
  }

  public manuallyUnlockFeature(featureId: string): boolean {
    const feature = this.features.get(featureId);
    if (feature && !feature.unlocked) {
      feature.unlocked = true;
      if (!this.userProgress.unlockedFeatures.includes(featureId)) {
        this.userProgress.unlockedFeatures.push(featureId);
      }
      this.persistProgress();
      this.notifyListeners();
      return true;
    }
    return false;
  }

  public resetProgress(): void {
    this.userProgress = {
      level: 'beginner',
      experiencePoints: 0,
      completedTasks: [],
      unlockedFeatures: [],
      createdAt: new Date(),
      lastActive: new Date()
    };

    this.features.forEach(feature => {
      feature.unlocked = feature.requiredLevel === 'beginner';
      feature.usageCount = 0;
      feature.lastUsed = undefined;
    });

    this.persistProgress();
    this.notifyListeners();
  }

  private loadProgress(): UserProgress {
    try {
      const stored = localStorage.getItem(this.storageKey);
      if (stored) {
        const data = JSON.parse(stored);
        return {
          ...data,
          createdAt: new Date(data.createdAt),
          lastActive: new Date(data.lastActive)
        };
      }
    } catch (error) {
      console.warn('Failed to load user progress:', error);
    }

    return {
      level: 'beginner',
      experiencePoints: 0,
      completedTasks: [],
      unlockedFeatures: [],
      createdAt: new Date(),
      lastActive: new Date()
    };
  }

  private persistProgress(): void {
    try {
      const data = {
        ...this.userProgress,
        createdAt: this.userProgress.createdAt.toISOString(),
        lastActive: this.userProgress.lastActive.toISOString()
      };
      localStorage.setItem(this.storageKey, JSON.stringify(data));
    } catch (error) {
      console.warn('Failed to persist user progress:', error);
    }
  }

  public addListener(callback: (progress: UserProgress) => void): void {
    this.listeners.add(callback);
  }

  public removeListener(callback: (progress: UserProgress) => void): void {
    this.listeners.delete(callback);
  }

  private notifyListeners(): void {
    this.listeners.forEach(callback => {
      try {
        callback(this.getProgress());
      } catch (error) {
        console.error('Progress listener error:', error);
      }
    });
  }
}

export const progressiveDisclosure = ProgressiveDisclosure.getInstance();

export default progressiveDisclosure;
