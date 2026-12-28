import { 
  Template, 
  TemplateConfig, 
  TemplateInstance, 
  TemplateLibrary, 
  TemplateGenerationResult, 
  TemplateValidationResult, 
  TemplateSearchOptions, 
  TemplateSearchResult,
  TemplateCategory,
  TemplateValidationError,
  TemplateValidationWarning
} from '../../types/template';
import { VNID } from '../../types';
import { VNUIScreen } from '../ui/types';
import { VNVariable } from '../variables/types';
import { VNProject } from '../../types/project';

export class TemplateService {
  private templates: Map<VNID, Template> = new Map();
  private templateInstances: Map<VNID, TemplateInstance> = new Map();
  private library: TemplateLibrary;

  constructor() {
    this.library = {
      featured: [],
      categories: {} as Record<TemplateCategory, VNID[]>,
      recent: [],
      userTemplates: [],
      favorites: []
    };
    this.initializeDefaultTemplates();
  }

  async getTemplateLibrary(): Promise<TemplateLibrary> {
    const categories = {} as Record<TemplateCategory, VNID[]>;
    
    for (const [id, template] of this.templates) {
      if (!categories[template.category]) {
        categories[template.category] = [];
      }
      categories[template.category].push(id);
    }

    return {
      ...this.library,
      categories
    };
  }

  async getAvailableTemplates(options?: TemplateSearchOptions): Promise<TemplateSearchResult> {
    let filteredTemplates = Array.from(this.templates.values());

    if (options?.query) {
      const query = options.query.toLowerCase();
      filteredTemplates = filteredTemplates.filter(template =>
        template.name.toLowerCase().includes(query) ||
        template.description.toLowerCase().includes(query) ||
        template.tags.some(tag => tag.toLowerCase().includes(query))
      );
    }

    if (options?.categories && options.categories.length > 0) {
      filteredTemplates = filteredTemplates.filter(template =>
        options.categories!.includes(template.category)
      );
    }

    if (options?.tags && options.tags.length > 0) {
      filteredTemplates = filteredTemplates.filter(template =>
        options.tags!.some(tag => template.tags.includes(tag))
      );
    }

    if (options?.complexity && options.complexity.length > 0) {
      filteredTemplates = filteredTemplates.filter(template =>
        template.preview && options.complexity!.includes(template.preview.complexity)
      );
    }

    if (options?.sortBy) {
      filteredTemplates.sort((a, b) => {
        let aValue: any, bValue: any;
        
        switch (options.sortBy) {
          case 'name':
            aValue = a.name;
            bValue = b.name;
            break;
          case 'popularity':
            aValue = a.usageCount || 0;
            bValue = b.usageCount || 0;
            break;
          case 'rating':
            aValue = a.rating || 0;
            bValue = b.rating || 0;
            break;
          case 'recent':
            aValue = a.updatedAt;
            bValue = b.updatedAt;
            break;
          case 'complexity':
            const complexityOrder = { 'beginner': 1, 'intermediate': 2, 'advanced': 3 };
            aValue = a.preview ? complexityOrder[a.preview.complexity] : 0;
            bValue = b.preview ? complexityOrder[b.preview.complexity] : 0;
            break;
          default:
            return 0;
        }

        if (typeof aValue === 'string') {
          return options.sortOrder === 'desc' ? bValue.localeCompare(aValue) : aValue.localeCompare(bValue);
        } else {
          return options.sortOrder === 'desc' ? bValue - aValue : aValue - bValue;
        }
      });
    }

    const total = filteredTemplates.length;
    const offset = options?.offset || 0;
    const limit = options?.limit || 50;
    const paginatedTemplates = filteredTemplates.slice(offset, offset + limit);

    const facets = this.calculateSearchFacets(Array.from(this.templates.values()));

    return {
      templates: paginatedTemplates,
      total,
      hasMore: offset + limit < total,
      facets
    };
  }

  async getTemplate(templateId: VNID): Promise<Template | null> {
    return this.templates.get(templateId) || null;
  }

  async configureTemplate(
    templateId: VNID, 
    config: TemplateConfig, 
    projectId: VNID
  ): Promise<TemplateValidationResult> {
    const template = this.templates.get(templateId);
    if (!template) {
      return {
        isValid: false,
        errors: [{
          code: 'TEMPLATE_NOT_FOUND',
          message: `Template with ID ${templateId} not found`,
          severity: 'error'
        }],
        warnings: [],
        suggestions: []
      };
    }

    const validation = await this.validateTemplateConfig(template, config);
    
    if (validation.isValid) {
      const instance: TemplateInstance = {
        id: this.generateId(),
        templateId,
        projectId,
        config,
        generatedUIScreens: [],
        generatedVariables: [],
        createdAt: new Date(),
        lastModified: new Date(),
        customizations: []
      };

      this.templateInstances.set(instance.id, instance);
    }

    return validation;
  }

  async generateFromTemplate(
    templateId: VNID, 
    config: TemplateConfig, 
    projectId: VNID
  ): Promise<TemplateGenerationResult> {
    const template = this.templates.get(templateId);
    if (!template) {
      return {
        success: false,
        generatedScreens: [],
        generatedVariables: [],
        warnings: [],
        errors: ['Template not found']
      };
    }

    try {
      const validation = await this.validateTemplateConfig(template, config);
      if (!validation.isValid) {
        return {
          success: false,
          generatedScreens: [],
          generatedVariables: [],
          warnings: validation.warnings.map(w => w.message),
          errors: validation.errors.map(e => e.message)
        };
      }

      const generatedScreens = template.uiGenerator(config);
      
      const generatedVariables = this.generateTemplateVariables(template, config);

      const instance: TemplateInstance = {
        id: this.generateId(),
        templateId,
        projectId,
        config,
        generatedUIScreens: generatedScreens.map(screen => screen.id),
        generatedVariables: generatedVariables.map(variable => variable.id),
        createdAt: new Date(),
        lastModified: new Date(),
        customizations: []
      };

      this.templateInstances.set(instance.id, instance);

      template.usageCount = (template.usageCount || 0) + 1;

      const estimatedPerformance = {
        renderTime: generatedScreens.length * 10,
        memoryUsage: this.estimateMemoryUsage(generatedScreens, generatedVariables),
        variableCount: generatedVariables.length
      };

      return {
        success: true,
        generatedScreens,
        generatedVariables,
        warnings: validation.warnings.map(w => w.message),
        errors: [],
        estimatedPerformance
      };

    } catch (error) {
      return {
        success: false,
        generatedScreens: [],
        generatedVariables: [],
        warnings: [],
        errors: [`Generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`]
      };
    }
  }

  private async validateTemplateConfig(
    template: Template, 
    config: TemplateConfig
  ): Promise<TemplateValidationResult> {
    const errors: TemplateValidationError[] = [];
    const warnings: TemplateValidationWarning[] = [];
    const suggestions: string[] = [];

    if (template.configSchema.required) {
      for (const requiredField of template.configSchema.required) {
        if (!(requiredField in config)) {
          errors.push({
            code: 'MISSING_REQUIRED_FIELD',
            message: `Required field '${requiredField}' is missing`,
            field: requiredField,
            severity: 'error'
          });
        }
      }
    }

    const limits = template.customizationLimits;
    
    if (config.characters && limits.maxCharacters && config.characters.length > limits.maxCharacters) {
      errors.push({
        code: 'EXCEEDS_CHARACTER_LIMIT',
        message: `Number of characters (${config.characters.length}) exceeds limit (${limits.maxCharacters})`,
        field: 'characters',
        severity: 'error'
      });
    }

    if (config.items && limits.maxItems && config.items.length > limits.maxItems) {
      errors.push({
        code: 'EXCEEDS_ITEM_LIMIT',
        message: `Number of items (${config.items.length}) exceeds limit (${limits.maxItems})`,
        field: 'items',
        severity: 'error'
      });
    }

    if (limits.lockedComponents.length > 0) {
      for (const lockedComponent of limits.lockedComponents) {
        if (config[lockedComponent] !== template.defaultConfig[lockedComponent]) {
          warnings.push({
            code: 'LOCKED_COMPONENT_MODIFIED',
            message: `Component '${lockedComponent}' is locked but has been modified`,
            field: lockedComponent,
            impact: 'medium'
          });
        }
      }
    }

    if (config.characters && config.characters.length > 5) {
      suggestions.push('Consider reducing the number of characters for better performance');
    }

    if (config.items && config.items.length > 20) {
      suggestions.push('Large item lists may impact performance. Consider pagination or filtering.');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      suggestions
    };
  }

  private generateTemplateVariables(template: Template, config: TemplateConfig): VNVariable[] {
    const variables: VNVariable[] = [];

    if (config.characters) {
      for (const character of config.characters) {
        variables.push({
          id: this.generateId(),
          name: `${character.name}_unlocked`,
          type: 'boolean',
          defaultValue: false
        });

        variables.push({
          id: this.generateId(),
          name: `${character.name}_affection`,
          type: 'number',
          defaultValue: 0
        });
      }
    }

    if (config.items) {
      for (const item of config.items) {
        variables.push({
          id: this.generateId(),
          name: `${item.name}_count`,
          type: 'number',
          defaultValue: 0
        });

        if (item.price) {
          variables.push({
            id: this.generateId(),
            name: `${item.name}_purchased`,
            type: 'boolean',
            defaultValue: false
          });
        }
      }
    }

    if (config.stats) {
      for (const stat of config.stats) {
        variables.push({
          id: this.generateId(),
          name: stat.name,
          type: 'number',
          defaultValue: stat.initialValue
        });
      }
    }

    return variables;
  }

  private estimateMemoryUsage(screens: VNUIScreen[], variables: VNVariable[]): number {
    return (screens.length * 1024) + (variables.length * 100);
  }

  private calculateSearchFacets(templates: Template[]) {
    const categories: Record<TemplateCategory, number> = {} as Record<TemplateCategory, number>;
    const tags: Record<string, number> = {};
    const complexity: Record<string, number> = {};

    for (const template of templates) {
      categories[template.category] = (categories[template.category] || 0) + 1;

      for (const tag of template.tags) {
        tags[tag] = (tags[tag] || 0) + 1;
      }

      if (template.preview) {
        complexity[template.preview.complexity] = (complexity[template.preview.complexity] || 0) + 1;
      }
    }

    return { categories, tags, complexity };
  }

  private initializeDefaultTemplates(): void {
    this.addDefaultTemplate({
      id: 'template-character-creator',
      name: 'Layered Character Creator',
      description: 'Interactive character creation with composable sprite layers. Mix and match base, hair, eyes, clothes, and accessories to create unique characters.',
      category: 'character-creation',
      state: 'published',
      configSchema: {
        type: 'object',
        properties: {
          screenName: { type: 'string' },
          characterName: { type: 'string' },
          layers: { type: 'array' },
          showRandomizeButton: { type: 'boolean' },
          showResetButton: { type: 'boolean' },
          backgroundColor: { type: 'string' }
        },
        required: ['screenName', 'characterName', 'layers']
      },
      defaultConfig: {
        screenName: 'Character Creator',
        characterName: 'Player Character',
        layers: [
          { name: 'Base', order: 0 },
          { name: 'Hair', order: 1 },
          { name: 'Eyes', order: 2 },
          { name: 'Clothes', order: 3 },
          { name: 'Accessories', order: 4 }
        ],
        showRandomizeButton: true,
        showResetButton: true,
        backgroundColor: '#1a102c'
      },
      tags: ['character', 'customization', 'layered', 'creator'],
      version: '1.0.0',
      customizationLimits: {
        allowStructureChanges: true,
        allowNewComponents: true,
        allowVariableModification: true,
        allowLogicChanges: true,
        requiredFields: ['screenName', 'characterName', 'layers'],
        lockedComponents: []
      },
      preview: {
        features: [
          'Composable sprite layers (base, hair, eyes, clothes, accessories)',
          'Individual asset cyclers for each layer',
          'Real-time character preview with all layers combined',
          'Optional randomize and reset buttons',
          'Variables track selection for each layer'
        ],
        estimatedTime: 8,
        complexity: 'beginner'
      }
    });

    this.addDefaultTemplate({
      id: 'template-shop-screen',
      name: 'Shop System',
      description: 'Complete shop interface with item display, currency tracking, and purchase functionality. Perfect for games with inventory and economy systems.',
      category: 'shop-system',
      state: 'published',
      configSchema: {
        type: 'object',
        properties: {
          screenName: { type: 'string' },
          currencyName: { type: 'string' },
          currencyIcon: { type: 'string' },
          items: { type: 'array' },
          columns: { type: 'number' },
          backgroundColor: { type: 'string' }
        },
        required: ['screenName', 'currencyName', 'items']
      },
      defaultConfig: {
        screenName: 'Shop',
        currencyName: 'Gold',
        currencyIcon: '💰',
        items: [
          { id: 'health_potion', name: 'Health Potion', price: 50, category: 'consumable', description: 'Restores 50 HP', rarity: 'common' },
          { id: 'magic_scroll', name: 'Magic Scroll', price: 100, category: 'consumable', description: 'Learn a new spell', rarity: 'uncommon' },
          { id: 'iron_sword', name: 'Iron Sword', price: 200, category: 'weapon', description: '+10 Attack', rarity: 'common' },
          { id: 'lucky_charm', name: 'Lucky Charm', price: 150, category: 'accessory', description: '+5 Luck', rarity: 'rare' }
        ],
        columns: 2,
        backgroundColor: '#1a102c'
      },
      tags: ['shop', 'economy', 'inventory', 'ui'],
      version: '1.0.0',
      customizationLimits: {
        allowStructureChanges: true,
        allowNewComponents: true,
        allowVariableModification: true,
        allowLogicChanges: true,
        requiredFields: ['screenName', 'currencyName', 'items'],
        lockedComponents: []
      },
      preview: {
        features: [
          'Grid layout for displaying items',
          'Currency display and tracking',
          'Item cards with name, price, and description',
          'Purchase buttons with affordability checking',
          'Inventory tracking variables',
          'Close/Back button'
        ],
        estimatedTime: 10,
        complexity: 'intermediate'
      }
    });

    this.addDefaultTemplate({
      id: 'template-stat-tracker',
      name: 'Stat Tracker System',
      description: 'Track and display character stats like strength, intelligence, charm. Stats affect story outcomes and unlock special dialogue options.',
      category: 'stat-tracker',
      state: 'published',
      configSchema: {
        type: 'object',
        properties: {
          screenName: { type: 'string' },
          statNames: { type: 'array' },
          maxValue: { type: 'number' },
          showUI: { type: 'boolean' },
          backgroundColor: { type: 'string' }
        },
        required: ['screenName', 'statNames']
      },
      defaultConfig: {
        screenName: 'Stats',
        statNames: ['Strength', 'Intelligence', 'Charm'],
        maxValue: 100,
        showUI: true,
        backgroundColor: '#1a102c'
      },
      tags: ['stats', 'tracker', 'rpg', 'gameplay'],
      version: '1.0.0',
      customizationLimits: {
        allowStructureChanges: true,
        allowNewComponents: true,
        allowVariableModification: true,
        allowLogicChanges: true,
        maxStats: 10,
        requiredFields: ['screenName', 'statNames'],
        lockedComponents: []
      },
      preview: {
        features: [
          'Stat bars with labels and values',
          'Configurable stat names and max values',
          'Variables for each stat',
          'Threshold conditions for story branching',
          'Close/Back button'
        ],
        estimatedTime: 5,
        complexity: 'beginner'
      }
    });

    this.addDefaultTemplate({
      id: 'template-dating-sim',
      name: 'Dating Sim System',
      description: 'Affection/relationship tracker for dating sim mechanics. Track relationship levels with characters, unlock special scenes at thresholds.',
      category: 'dating-sim',
      state: 'published',
      configSchema: {
        type: 'object',
        properties: {
          screenName: { type: 'string' },
          characterNames: { type: 'array' },
          maxAffection: { type: 'number' },
          showHearts: { type: 'boolean' },
          backgroundColor: { type: 'string' }
        },
        required: ['screenName', 'characterNames']
      },
      defaultConfig: {
        screenName: 'Relationships',
        characterNames: ['Sakura', 'Kai', 'Luna'],
        maxAffection: 100,
        showHearts: true,
        backgroundColor: '#1a102c'
      },
      tags: ['dating', 'romance', 'affection', 'relationship'],
      version: '1.0.0',
      customizationLimits: {
        allowStructureChanges: true,
        allowNewComponents: true,
        allowVariableModification: true,
        allowLogicChanges: true,
        maxCharacters: 10,
        requiredFields: ['screenName', 'characterNames'],
        lockedComponents: []
      },
      preview: {
        features: [
          'Affection bars per character with heart indicators',
          'Configurable character names and max affection',
          'Affection variables for each character',
          'Relationship threshold conditions',
          'Date invitation scene',
          'Close/Back button'
        ],
        estimatedTime: 8,
        complexity: 'intermediate'
      }
    });

    this.addDefaultTemplate({
      id: 'template-inventory-system',
      name: 'Inventory System',
      description: 'Item-based inventory with collect, use, and trade mechanics. Perfect for adventure and RPG-style visual novels.',
      category: 'inventory',
      state: 'published',
      configSchema: {
        type: 'object',
        properties: {
          screenName: { type: 'string' },
          maxSlots: { type: 'number' },
          categories: { type: 'array' },
          enableTrading: { type: 'boolean' },
          backgroundColor: { type: 'string' }
        },
        required: ['screenName', 'categories']
      },
      defaultConfig: {
        screenName: 'Inventory',
        maxSlots: 20,
        categories: ['Key Items', 'Consumables', 'Equipment'],
        enableTrading: false,
        backgroundColor: '#1a102c'
      },
      tags: ['inventory', 'items', 'rpg', 'adventure'],
      version: '1.0.0',
      customizationLimits: {
        allowStructureChanges: true,
        allowNewComponents: true,
        allowVariableModification: true,
        allowLogicChanges: true,
        maxItems: 50,
        requiredFields: ['screenName', 'categories'],
        lockedComponents: []
      },
      preview: {
        features: [
          'Item grid with category tabs',
          'Inventory slot tracking variable',
          'Item pickup scene template',
          'Inventory check conditions',
          'Optional trading functionality',
          'Close/Back button'
        ],
        estimatedTime: 10,
        complexity: 'intermediate'
      }
    });
  }

  private addDefaultTemplate(templateData: Partial<Template>): void {
    const template: Template = {
      id: templateData.id!,
      name: templateData.name!,
      description: templateData.description!,
      category: templateData.category!,
      state: templateData.state || 'published',
      configSchema: templateData.configSchema!,
      defaultConfig: templateData.defaultConfig!,
      uiGenerator: this.createUIGeneratorForTemplate(templateData.id!),
      previewImage: templateData.previewImage,
      preview: templateData.preview,
      tags: templateData.tags || [],
      version: templateData.version || '1.0.0',
      customizationLimits: templateData.customizationLimits!,
      createdAt: new Date(),
      updatedAt: new Date(),
      author: 'FlourishVNE',
      isUserTemplate: false,
      usageCount: 0
    };

    this.templates.set(template.id, template);
  }

  private createUIGeneratorForTemplate(templateId: string) {
    return (config: TemplateConfig): VNUIScreen[] => {
      switch (templateId) {
        case 'template-character-creator':
          return this.generateCharacterCreatorScreen(config);
        case 'template-shop-screen':
          return this.generateShopScreen(config);
        case 'template-stat-tracker':
          return this.generateStatTrackerScreen(config);
        case 'template-dating-sim':
          return this.generateDatingSimScreen(config);
        case 'template-inventory-system':
          return this.generateInventorySystemScreen(config);
        default:
          return [{
            id: this.generateId(),
            name: config.screenName || 'Template Screen',
            background: { type: 'color', value: config.backgroundColor || '#1a102c' },
            music: { audioId: null, policy: 'continue' },
            ambientNoise: { audioId: null, policy: 'continue' },
            elements: {},
            transitionIn: 'fade',
            transitionOut: 'fade',
            transitionDuration: 300,
            showDialogue: config.showDialogue || false
          }];
      }
    };
  }

  private generateCharacterCreatorScreen(config: TemplateConfig): VNUIScreen[] {
    const screenId = this.generateId();
    const elements: Record<VNID, any> = {};
    
    const characterName = config.characterName as string || 'Character';
    const layers = config.layers as Array<{name: string, order: number, variableId?: VNID}> || [];
    const showRandomizeButton = config.showRandomizeButton !== false;
    const showResetButton = config.showResetButton !== false;
    
    const characterId = this.generateId();
    
    const layerData = layers.map(layer => ({
      layerId: this.generateId(),
      variableId: layer.variableId || this.generateId(),
      name: layer.name,
      order: layer.order
    }));
    
    let yPosition = 14;
    const cyclerSpacing = 13;
    
    const previewId = this.generateId();
    const layerVariableMap: Record<VNID, VNID> = {};
    layerData.forEach(ld => {
      layerVariableMap[ld.layerId] = ld.variableId;
    });
    
    elements[previewId] = {
      id: previewId,
      name: 'Character Preview',
      type: 'CharacterPreview',
      characterId: characterId,
      expressionId: null,
      layerVariableMap: layerVariableMap,
      x: 50,
      y: 10,
      width: 45,
      height: 80,
      anchorX: 0,
      anchorY: 0
    };
    
    layerData.forEach((ld, index) => {
      const cyclerId = this.generateId();
      elements[cyclerId] = {
        id: cyclerId,
        name: `${ld.name} Cycler`,
        type: 'AssetCycler',
        characterId: characterId,
        layerId: ld.layerId,
        variableId: ld.variableId,
        assetIds: [],
        label: ld.name,
        showAssetName: true,
        font: {
          family: 'Poppins, sans-serif',
          size: 18,
          color: '#FFFFFF',
          weight: 'normal',
          italic: false
        },
        arrowColor: '#a855f7',
        arrowSize: 24,
        backgroundColor: 'rgba(30, 41, 59, 0.8)',
        x: 5,
        y: yPosition,
        width: 40,
        height: 8,
        anchorX: 0,
        anchorY: 0
      };
      yPosition += cyclerSpacing;
    });
    
    if (showRandomizeButton) {
      const randomizeBtnId = this.generateId();
      elements[randomizeBtnId] = {
        id: randomizeBtnId,
        name: 'Randomize Button',
        type: 'Button',
        text: 'Randomize',
        font: {
          family: 'Poppins, sans-serif',
          size: 16,
          color: '#FFFFFF',
          weight: 'normal',
          italic: false
        },
        action: {
          type: 'SetVariable',
          variableId: layerData[0]?.variableId || this.generateId(),
          operator: 'random',
          value: ''
        },
        actions: [],
        image: null,
        hoverImage: null,
        clickSoundId: null,
        hoverSoundId: null,
        x: 5,
        y: 85,
        width: 18,
        height: 8,
        anchorX: 0,
        anchorY: 0
      };
    }
    
    if (showResetButton) {
      const resetBtnId = this.generateId();
      elements[resetBtnId] = {
        id: resetBtnId,
        name: 'Reset Button',
        type: 'Button',
        text: 'Reset',
        font: {
          family: 'Poppins, sans-serif',
          size: 16,
          color: '#FFFFFF',
          weight: 'normal',
          italic: false
        },
        action: {
          type: 'SetVariable',
          variableId: layerData[0]?.variableId || this.generateId(),
          operator: 'set',
          value: ''
        },
        actions: [],
        image: null,
        hoverImage: null,
        clickSoundId: null,
        hoverSoundId: null,
        x: 25,
        y: 85,
        width: 18,
        height: 8,
        anchorX: 0,
        anchorY: 0
      };
    }
    
    const confirmBtnId = this.generateId();
    elements[confirmBtnId] = {
      id: confirmBtnId,
      name: 'Done Button',
      type: 'Button',
      text: 'Done',
      font: {
        family: 'Poppins, sans-serif',
        size: 18,
        color: '#FFFFFF',
        weight: 'bold',
        italic: false
      },
      action: {
        type: 'ReturnToPreviousScreen'
      },
      image: null,
      hoverImage: null,
      clickSoundId: null,
      hoverSoundId: null,
      x: 72,
      y: 88,
      width: 20,
      height: 8,
      anchorX: 0,
      anchorY: 0
    };
    
    return [{
      id: screenId,
      name: config.screenName || 'Character Creator',
      background: { type: 'color', value: config.backgroundColor || '#1a102c' },
      music: { audioId: null, policy: 'continue' },
      ambientNoise: { audioId: null, policy: 'continue' },
      elements: elements,
      transitionIn: 'fade',
      transitionOut: 'fade',
      transitionDuration: 300,
      showDialogue: false
    }];
  }

  private generateShopScreen(config: TemplateConfig): VNUIScreen[] {
    const screenId = this.generateId();
    const elements: Record<VNID, any> = {};
    
    const screenName = config.screenName as string || 'Shop';
    const currencyName = config.currencyName as string || 'Gold';
    const currencyIcon = config.currencyIcon as string || '💰';
    const items = config.items as Array<{
      id: string, 
      name: string, 
      price: number, 
      description: string, 
      category: string,
      variableId?: string
    }> || [];
    const columns = config.columns as number || 2;
    
    const currencyVariableId = config.currencyVariableId as string;
    
    const titleId = this.generateId();
    elements[titleId] = {
      id: titleId,
      name: 'Shop Title',
      type: 'Text',
      text: screenName,
      font: {
        family: 'Poppins, sans-serif',
        size: 32,
        color: '#FFFFFF',
        weight: 'bold',
        italic: false
      },
      textAlign: 'center',
      verticalAlign: 'middle',
      x: 50,
      y: 5,
      width: 60,
      height: 8,
      anchorX: 0.5,
      anchorY: 0
    };
    
    const currencyDisplayId = this.generateId();
    elements[currencyDisplayId] = {
      id: currencyDisplayId,
      name: 'Currency Display',
      type: 'Text',
      text: `${currencyIcon} {player_${currencyName.toLowerCase()}} ${currencyName}`,
      font: {
        family: 'Poppins, sans-serif',
        size: 24,
        color: '#FFD700',
        weight: 'bold',
        italic: false
      },
      textAlign: 'center',
      verticalAlign: 'middle',
      x: 50,
      y: 13,
      width: 40,
      height: 6,
      anchorX: 0.5,
      anchorY: 0
    };
    
    const cardWidth = 40;
    const cardHeight = 22;
    const startX = columns === 1 ? 30 : 10;
    const startY = 22;
    const gapX = 48;
    const gapY = 24;
    
    items.forEach((item, index) => {
      const col = index % columns;
      const row = Math.floor(index / columns);
      const x = startX + (col * gapX);
      const y = startY + (row * gapY);
      
      const cardBgId = this.generateId();
      elements[cardBgId] = {
        id: cardBgId,
        name: `${item.name} Card Background`,
        type: 'Image',
        background: { type: 'color', value: 'rgba(30, 41, 59, 0.9)' },
        x: x,
        y: y,
        width: cardWidth,
        height: cardHeight,
        anchorX: 0,
        anchorY: 0
      };
      
      const nameId = this.generateId();
      elements[nameId] = {
        id: nameId,
        name: `${item.name} Name`,
        type: 'Text',
        text: `${item.name} (x{${item.id}_count})`,
        font: {
          family: 'Poppins, sans-serif',
          size: 18,
          color: '#FFFFFF',
          weight: 'bold',
          italic: false
        },
        textAlign: 'center',
        verticalAlign: 'middle',
        x: x + cardWidth / 2,
        y: y + 2,
        width: cardWidth - 2,
        height: 5,
        anchorX: 0.5,
        anchorY: 0
      };
      
      const descId = this.generateId();
      elements[descId] = {
        id: descId,
        name: `${item.name} Description`,
        type: 'Text',
        text: item.description || '',
        font: {
          family: 'Poppins, sans-serif',
          size: 14,
          color: '#C0B4D4',
          weight: 'normal',
          italic: false
        },
        textAlign: 'center',
        verticalAlign: 'middle',
        x: x + cardWidth / 2,
        y: y + 8,
        width: cardWidth - 4,
        height: 6,
        anchorX: 0.5,
        anchorY: 0
      };
      
      const priceId = this.generateId();
      elements[priceId] = {
        id: priceId,
        name: `${item.name} Price`,
        type: 'Text',
        text: `${currencyIcon} ${item.price}`,
        font: {
          family: 'Poppins, sans-serif',
          size: 16,
          color: '#FFD700',
          weight: 'bold',
          italic: false
        },
        textAlign: 'center',
        verticalAlign: 'middle',
        x: x + cardWidth / 2,
        y: y + 14,
        width: cardWidth - 2,
        height: 4,
        anchorX: 0.5,
        anchorY: 0
      };
      
      const buyBtnId = this.generateId();
      const buyButton = {
        id: buyBtnId,
        name: `Buy ${item.name} Button`,
        type: 'Button',
        text: 'Buy',
        font: {
          family: 'Poppins, sans-serif',
          size: 14,
          color: '#FFFFFF',
          weight: 'bold',
          italic: false
        },
        action: {
          type: 'SetVariable',
          variableId: currencyVariableId,
          operator: 'subtract',
          value: item.price.toString()
        },
        actions: [
          {
            type: 'SetVariable',
            variableId: item.variableId!,
            operator: 'add',
            value: '1'
          }
        ],
        image: null,
        hoverImage: null,
        clickSoundId: null,
        hoverSoundId: null,
        x: x + cardWidth / 2,
        y: y + 18,
        width: 15,
        height: 4,
        anchorX: 0.5,
        anchorY: 0
      };
      
      elements[buyBtnId] = buyButton;
    });
    
    const closeBtnId = this.generateId();
    elements[closeBtnId] = {
      id: closeBtnId,
      name: 'Close Button',
      type: 'Button',
      text: 'Close',
      font: {
        family: 'Poppins, sans-serif',
        size: 18,
        color: '#FFFFFF',
        weight: 'bold',
        italic: false
      },
      action: {
        type: 'ReturnToPreviousScreen'
      },
      actions: [],
      image: null,
      hoverImage: null,
      clickSoundId: null,
      hoverSoundId: null,
      x: 50,
      y: 92,
      width: 20,
      height: 6,
      anchorX: 0.5,
      anchorY: 0
    };
    
    return [{
      id: screenId,
      name: screenName,
      background: { type: 'color', value: config.backgroundColor || '#1a102c' },
      music: { audioId: null, policy: 'continue' },
      ambientNoise: { audioId: null, policy: 'continue' },
      elements: elements,
      transitionIn: 'fade',
      transitionOut: 'fade',
      transitionDuration: 300,
      showDialogue: false
    }];
  }

  private generateStatTrackerScreen(config: TemplateConfig): VNUIScreen[] {
    const screenId = this.generateId();
    const elements: Record<VNID, any> = {};

    const screenName = config.screenName as string || 'Stats';
    const statNames = config.statNames as string[] || ['Strength', 'Intelligence', 'Charm'];
    const maxValue = config.maxValue as number || 100;
    const showUI = config.showUI !== false;

    const titleId = this.generateId();
    elements[titleId] = {
      id: titleId,
      name: 'Stats Title',
      type: 'Text',
      text: screenName,
      font: {
        family: 'Poppins, sans-serif',
        size: 32,
        color: '#FFFFFF',
        weight: 'bold',
        italic: false
      },
      textAlign: 'center',
      verticalAlign: 'middle',
      x: 50,
      y: 5,
      width: 60,
      height: 8,
      anchorX: 0.5,
      anchorY: 0
    };

    const startY = 18;
    const statSpacing = 14;

    statNames.forEach((statName: string, index: number) => {
      const varName = `stat_${statName.toLowerCase().replace(/\s+/g, '_')}`;
      const y = startY + (index * statSpacing);

      const labelId = this.generateId();
      elements[labelId] = {
        id: labelId,
        name: `${statName} Label`,
        type: 'Text',
        text: statName,
        font: {
          family: 'Poppins, sans-serif',
          size: 20,
          color: '#FFFFFF',
          weight: 'bold',
          italic: false
        },
        textAlign: 'left',
        verticalAlign: 'middle',
        x: 15,
        y: y,
        width: 25,
        height: 5,
        anchorX: 0,
        anchorY: 0
      };

      const valueId = this.generateId();
      elements[valueId] = {
        id: valueId,
        name: `${statName} Value`,
        type: 'Text',
        text: `{${varName}} / ${maxValue}`,
        font: {
          family: 'Poppins, sans-serif',
          size: 18,
          color: '#A78BFA',
          weight: 'normal',
          italic: false
        },
        textAlign: 'right',
        verticalAlign: 'middle',
        x: 85,
        y: y,
        width: 20,
        height: 5,
        anchorX: 1,
        anchorY: 0
      };

      const barBgId = this.generateId();
      elements[barBgId] = {
        id: barBgId,
        name: `${statName} Bar Background`,
        type: 'Image',
        background: { type: 'color', value: 'rgba(30, 41, 59, 0.8)' },
        x: 15,
        y: y + 6,
        width: 70,
        height: 4,
        anchorX: 0,
        anchorY: 0
      };
    });

    const closeBtnId = this.generateId();
    elements[closeBtnId] = {
      id: closeBtnId,
      name: 'Close Button',
      type: 'Button',
      text: 'Close',
      font: {
        family: 'Poppins, sans-serif',
        size: 18,
        color: '#FFFFFF',
        weight: 'bold',
        italic: false
      },
      action: {
        type: 'ReturnToPreviousScreen'
      },
      actions: [],
      image: null,
      hoverImage: null,
      clickSoundId: null,
      hoverSoundId: null,
      x: 50,
      y: 90,
      width: 20,
      height: 6,
      anchorX: 0.5,
      anchorY: 0
    };

    return [{
      id: screenId,
      name: screenName,
      background: { type: 'color', value: config.backgroundColor || '#1a102c' },
      music: { audioId: null, policy: 'continue' },
      ambientNoise: { audioId: null, policy: 'continue' },
      elements: elements,
      transitionIn: 'fade',
      transitionOut: 'fade',
      transitionDuration: 300,
      showDialogue: false
    }];
  }

  private generateDatingSimScreen(config: TemplateConfig): VNUIScreen[] {
    const screenId = this.generateId();
    const elements: Record<VNID, any> = {};

    const screenName = config.screenName as string || 'Relationships';
    const characterNames = config.characterNames as string[] || ['Sakura', 'Kai', 'Luna'];
    const maxAffection = config.maxAffection as number || 100;
    const showHearts = config.showHearts !== false;

    const titleId = this.generateId();
    elements[titleId] = {
      id: titleId,
      name: 'Relationships Title',
      type: 'Text',
      text: showHearts ? `💕 ${screenName} 💕` : screenName,
      font: {
        family: 'Poppins, sans-serif',
        size: 32,
        color: '#FFFFFF',
        weight: 'bold',
        italic: false
      },
      textAlign: 'center',
      verticalAlign: 'middle',
      x: 50,
      y: 5,
      width: 60,
      height: 8,
      anchorX: 0.5,
      anchorY: 0
    };

    const startY = 18;
    const charSpacing = 16;

    characterNames.forEach((charName: string, index: number) => {
      const varName = `affection_${charName.toLowerCase().replace(/\s+/g, '_')}`;
      const y = startY + (index * charSpacing);

      const nameId = this.generateId();
      elements[nameId] = {
        id: nameId,
        name: `${charName} Name`,
        type: 'Text',
        text: showHearts ? `❤️ ${charName}` : charName,
        font: {
          family: 'Poppins, sans-serif',
          size: 22,
          color: '#FFFFFF',
          weight: 'bold',
          italic: false
        },
        textAlign: 'left',
        verticalAlign: 'middle',
        x: 15,
        y: y,
        width: 30,
        height: 5,
        anchorX: 0,
        anchorY: 0
      };

      const valueId = this.generateId();
      elements[valueId] = {
        id: valueId,
        name: `${charName} Affection`,
        type: 'Text',
        text: `{${varName}} / ${maxAffection}`,
        font: {
          family: 'Poppins, sans-serif',
          size: 18,
          color: '#F472B6',
          weight: 'normal',
          italic: false
        },
        textAlign: 'right',
        verticalAlign: 'middle',
        x: 85,
        y: y,
        width: 20,
        height: 5,
        anchorX: 1,
        anchorY: 0
      };

      const barBgId = this.generateId();
      elements[barBgId] = {
        id: barBgId,
        name: `${charName} Affection Bar`,
        type: 'Image',
        background: { type: 'color', value: 'rgba(244, 114, 182, 0.2)' },
        x: 15,
        y: y + 6,
        width: 70,
        height: 4,
        anchorX: 0,
        anchorY: 0
      };
    });

    const closeBtnId = this.generateId();
    elements[closeBtnId] = {
      id: closeBtnId,
      name: 'Close Button',
      type: 'Button',
      text: 'Close',
      font: {
        family: 'Poppins, sans-serif',
        size: 18,
        color: '#FFFFFF',
        weight: 'bold',
        italic: false
      },
      action: {
        type: 'ReturnToPreviousScreen'
      },
      actions: [],
      image: null,
      hoverImage: null,
      clickSoundId: null,
      hoverSoundId: null,
      x: 50,
      y: 90,
      width: 20,
      height: 6,
      anchorX: 0.5,
      anchorY: 0
    };

    return [{
      id: screenId,
      name: screenName,
      background: { type: 'color', value: config.backgroundColor || '#1a102c' },
      music: { audioId: null, policy: 'continue' },
      ambientNoise: { audioId: null, policy: 'continue' },
      elements: elements,
      transitionIn: 'fade',
      transitionOut: 'fade',
      transitionDuration: 300,
      showDialogue: false
    }];
  }

  private generateInventorySystemScreen(config: TemplateConfig): VNUIScreen[] {
    const screenId = this.generateId();
    const elements: Record<VNID, any> = {};

    const screenName = config.screenName as string || 'Inventory';
    const maxSlots = config.maxSlots as number || 20;
    const categories = config.categories as string[] || ['Key Items', 'Consumables', 'Equipment'];
    const enableTrading = config.enableTrading === true;

    const titleId = this.generateId();
    elements[titleId] = {
      id: titleId,
      name: 'Inventory Title',
      type: 'Text',
      text: screenName,
      font: {
        family: 'Poppins, sans-serif',
        size: 32,
        color: '#FFFFFF',
        weight: 'bold',
        italic: false
      },
      textAlign: 'center',
      verticalAlign: 'middle',
      x: 50,
      y: 5,
      width: 60,
      height: 8,
      anchorX: 0.5,
      anchorY: 0
    };

    const slotCounterId = this.generateId();
    elements[slotCounterId] = {
      id: slotCounterId,
      name: 'Slot Counter',
      type: 'Text',
      text: `{inventory_used_slots} / ${maxSlots} Slots`,
      font: {
        family: 'Poppins, sans-serif',
        size: 18,
        color: '#94A3B8',
        weight: 'normal',
        italic: false
      },
      textAlign: 'center',
      verticalAlign: 'middle',
      x: 50,
      y: 13,
      width: 30,
      height: 5,
      anchorX: 0.5,
      anchorY: 0
    };

    const tabWidth = Math.min(25, 80 / categories.length);
    const tabStartX = 50 - ((categories.length * tabWidth) / 2);

    categories.forEach((category: string, index: number) => {
      const tabId = this.generateId();
      const tabVarName = `inventory_tab_${category.toLowerCase().replace(/\s+/g, '_')}`;
      elements[tabId] = {
        id: tabId,
        name: `${category} Tab`,
        type: 'Button',
        text: category,
        font: {
          family: 'Poppins, sans-serif',
          size: 14,
          color: '#FFFFFF',
          weight: 'bold',
          italic: false
        },
        action: {
          type: 'SetVariable',
          variableId: '',
          operator: 'set',
          value: category
        },
        actions: [],
        image: null,
        hoverImage: null,
        clickSoundId: null,
        hoverSoundId: null,
        x: tabStartX + (index * tabWidth),
        y: 20,
        width: tabWidth - 1,
        height: 5,
        anchorX: 0,
        anchorY: 0
      };
    });

    const gridBgId = this.generateId();
    elements[gridBgId] = {
      id: gridBgId,
      name: 'Inventory Grid',
      type: 'Image',
      background: { type: 'color', value: 'rgba(30, 41, 59, 0.8)' },
      x: 10,
      y: 27,
      width: 80,
      height: 55,
      anchorX: 0,
      anchorY: 0
    };

    const emptyTextId = this.generateId();
    elements[emptyTextId] = {
      id: emptyTextId,
      name: 'Empty Inventory Text',
      type: 'Text',
      text: 'No items in this category',
      font: {
        family: 'Poppins, sans-serif',
        size: 16,
        color: '#64748B',
        weight: 'normal',
        italic: true
      },
      textAlign: 'center',
      verticalAlign: 'middle',
      x: 50,
      y: 50,
      width: 60,
      height: 6,
      anchorX: 0.5,
      anchorY: 0.5
    };

    if (enableTrading) {
      const tradeBtnId = this.generateId();
      elements[tradeBtnId] = {
        id: tradeBtnId,
        name: 'Trade Button',
        type: 'Button',
        text: 'Trade',
        font: {
          family: 'Poppins, sans-serif',
          size: 16,
          color: '#FFFFFF',
          weight: 'bold',
          italic: false
        },
        action: {
          type: 'SetVariable',
          variableId: '',
          operator: 'set',
          value: 'true'
        },
        actions: [],
        image: null,
        hoverImage: null,
        clickSoundId: null,
        hoverSoundId: null,
        x: 75,
        y: 85,
        width: 15,
        height: 5,
        anchorX: 0.5,
        anchorY: 0
      };
    }

    const closeBtnId = this.generateId();
    elements[closeBtnId] = {
      id: closeBtnId,
      name: 'Close Button',
      type: 'Button',
      text: 'Close',
      font: {
        family: 'Poppins, sans-serif',
        size: 18,
        color: '#FFFFFF',
        weight: 'bold',
        italic: false
      },
      action: {
        type: 'ReturnToPreviousScreen'
      },
      actions: [],
      image: null,
      hoverImage: null,
      clickSoundId: null,
      hoverSoundId: null,
      x: 50,
      y: 90,
      width: 20,
      height: 6,
      anchorX: 0.5,
      anchorY: 0
    };

    return [{
      id: screenId,
      name: screenName,
      background: { type: 'color', value: config.backgroundColor || '#1a102c' },
      music: { audioId: null, policy: 'continue' },
      ambientNoise: { audioId: null, policy: 'continue' },
      elements: elements,
      transitionIn: 'fade',
      transitionOut: 'fade',
      transitionDuration: 300,
      showDialogue: false
    }];
  }

  private createUIGenerator(category: TemplateCategory) {
    return (config: TemplateConfig): VNUIScreen[] => {
      return [{
        id: this.generateId(),
        name: `${category} Screen`,
        background: { type: 'color', value: config.colors?.background || '#ffffff' },
        music: { audioId: null, policy: 'continue' },
        ambientNoise: { audioId: null, policy: 'continue' },
        elements: {} as Record<VNID, any>,
        transitionIn: 'fade',
        transitionOut: 'fade',
        transitionDuration: 300,
        showDialogue: false
      }];
    };
  }

  private generateId(): VNID {
    return `id_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}