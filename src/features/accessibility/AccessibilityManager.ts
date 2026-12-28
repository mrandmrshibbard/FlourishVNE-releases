
export interface A11yPreferences {
  highContrast: boolean;
  reducedMotion: boolean;
  reducedMotionMode?: 'system' | 'on' | 'off';
  largeText: boolean;
  keyboardOnly: boolean;
  screenReaderMode: boolean;
  speakEditorSections: boolean;
  editorVoice: string;
}

export class AccessibilityManager {
  private static instance: AccessibilityManager;
  private preferences: A11yPreferences;
  private storageKey = 'flourish_a11y_preferences';
  private listeners = new Set<() => void>();
  private keyboardInput = false;
  private announcementTimer: ReturnType<typeof setTimeout> | undefined;
  private motionQuery = typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : undefined;

  private constructor() {
    this.preferences = this.loadPreferences();
    this.applyPreferences();
    this.setupKeyboardNav();
    this.motionQuery?.addEventListener?.('change',()=>{if(this.preferences.reducedMotionMode==='system'){this.preferences.reducedMotion=!!this.motionQuery?.matches;this.applyPreferences();this.notify();}});
    if(typeof window!=='undefined')window.addEventListener('storage',event=>{if(event.key===this.storageKey){this.preferences=this.loadPreferences();this.applyPreferences();this.notify();}});
  }

  public static getInstance(): AccessibilityManager {
    if (!AccessibilityManager.instance) {
      AccessibilityManager.instance = new AccessibilityManager();
    }
    return AccessibilityManager.instance;
  }

  private loadPreferences(): A11yPreferences {
    let stored:any={};
    try{const value=JSON.parse(localStorage.getItem(this.storageKey)||'{}');if(value&&typeof value==='object'&&!Array.isArray(value))stored=value;}catch{}
    const mode=['system','on','off'].includes(stored.reducedMotionMode)?stored.reducedMotionMode:typeof stored.reducedMotion==='boolean'?(stored.reducedMotion?'on':'off'):'system';
    const bool=(key:string)=>typeof stored[key]==='boolean'?stored[key]:false;
    return {...stored,highContrast:bool('highContrast'),largeText:bool('largeText'),keyboardOnly:bool('keyboardOnly'),screenReaderMode:bool('screenReaderMode'),speakEditorSections:bool('speakEditorSections'),editorVoice:typeof stored.editorVoice==='string'?stored.editorVoice:'',reducedMotionMode:mode,reducedMotion:mode==='system'?!!this.motionQuery?.matches:mode==='on'};
  }
  public subscribe(listener:()=>void):()=>void{this.listeners.add(listener);return()=>{this.listeners.delete(listener);};}
  private notify(){this.listeners.forEach(listener=>listener());}

  public getPreferences(): A11yPreferences {
    return { ...this.preferences };
  }

  public updatePreference<K extends keyof A11yPreferences>(
    key: K,
    value: A11yPreferences[K]
  ): void {
    this.preferences[key] = value;
    if(key==='reducedMotion')this.preferences.reducedMotionMode=value?'on':'off';
    if(key==='reducedMotionMode')this.preferences.reducedMotion=value==='system'?!!this.motionQuery?.matches:value==='on';
    this.applyPreferences();
    this.savePreferences();
    this.notify();
  }

  private applyPreferences(): void {
    if (typeof document === 'undefined') return;

    const root = document.documentElement;
    
    root.classList.toggle('high-contrast', this.preferences.highContrast);
    
    root.classList.toggle('reduced-motion', this.preferences.reducedMotion);
    
    root.classList.toggle('large-text', this.preferences.largeText);
    
    root.classList.toggle('keyboard-only', this.preferences.keyboardOnly || this.keyboardInput);

    root.removeAttribute('role');
    root.removeAttribute('aria-label');
    root.classList.toggle('screen-reader-mode', this.preferences.screenReaderMode);
  }

  private savePreferences(): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.preferences));
    } catch (error) {
      console.warn('Failed to save a11y preferences:', error);
    }
  }

  private setupKeyboardNav(): void {
    if (typeof document === 'undefined') return;

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        this.keyboardInput = true;
        this.applyPreferences();
      }
    });

    document.addEventListener('mousedown', () => {
      if (this.keyboardInput) {
        this.keyboardInput = false;
        this.applyPreferences();
      }
    });
  }

  public announce(message: string, priority: 'polite' | 'assertive' = 'polite'): void {
    if (typeof document === 'undefined') return;

    const announcer = document.getElementById('a11y-announcer') || this.createAnnouncer();
    this.clearAnnouncement();
    announcer.setAttribute('aria-live', priority);
    this.announcementTimer = setTimeout(() => { announcer.textContent = message; }, 50);
  }

  public clearAnnouncement(): void {
    clearTimeout(this.announcementTimer);
    if (typeof document === 'undefined') return;
    const announcer = document.getElementById('a11y-announcer');
    if (announcer) announcer.textContent = '';
  }

  private createAnnouncer(): HTMLElement {
    const announcer = document.createElement('div');
    announcer.id = 'a11y-announcer';
    announcer.setAttribute('role', 'status');
    announcer.setAttribute('aria-live', 'polite');
    announcer.setAttribute('aria-atomic', 'true');
    announcer.style.cssText = 'position:absolute;left:-10000px;width:1px;height:1px;overflow:hidden;';
    document.body.appendChild(announcer);
    return announcer;
  }
}

export const accessibilityManager = AccessibilityManager.getInstance();
export default accessibilityManager;
