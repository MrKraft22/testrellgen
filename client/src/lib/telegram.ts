declare global {
  interface Window {
    Telegram?: {
      WebApp: TelegramWebApp;
    };
  }
}

export interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  photo_url?: string;
}

export interface TelegramWebApp {
  initData: string;
  initDataUnsafe: {
    query_id?: string;
    user?: TelegramUser;
    auth_date?: number;
    hash?: string;
  };
  version: string;
  platform: string;
  colorScheme: 'light' | 'dark';
  themeParams: {
    bg_color?: string;
    text_color?: string;
    hint_color?: string;
    link_color?: string;
    button_color?: string;
    button_text_color?: string;
    secondary_bg_color?: string;
  };
  isExpanded: boolean;
  viewportHeight: number;
  viewportStableHeight: number;
  headerColor: string;
  backgroundColor: string;
  isClosingConfirmationEnabled: boolean;

  ready(): void;
  expand(): void;
  close(): void;
  setHeaderColor(color: string): void;
  setBackgroundColor(color: string): void;
  enableClosingConfirmation(): void;
  disableClosingConfirmation(): void;
  
  MainButton: {
    text: string;
    color: string;
    textColor: string;
    isVisible: boolean;
    isActive: boolean;
    isProgressVisible: boolean;
    setText(text: string): void;
    onClick(callback: () => void): void;
    offClick(callback: () => void): void;
    show(): void;
    hide(): void;
    enable(): void;
    disable(): void;
    showProgress(leaveActive?: boolean): void;
    hideProgress(): void;
    setParams(params: {
      text?: string;
      color?: string;
      text_color?: string;
      is_active?: boolean;
      is_visible?: boolean;
    }): void;
  };

  BackButton: {
    isVisible: boolean;
    onClick(callback: () => void): void;
    offClick(callback: () => void): void;
    show(): void;
    hide(): void;
  };

  HapticFeedback: {
    impactOccurred(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void;
    notificationOccurred(type: 'error' | 'success' | 'warning'): void;
    selectionChanged(): void;
  };

  showPopup(params: {
    title?: string;
    message: string;
    buttons?: Array<{
      id?: string;
      type?: 'default' | 'ok' | 'close' | 'cancel' | 'destructive';
      text?: string;
    }>;
  }, callback?: (buttonId: string) => void): void;

  showAlert(message: string, callback?: () => void): void;
  showConfirm(message: string, callback?: (confirmed: boolean) => void): void;

  sendData(data: string): void;

  onEvent(eventType: string, eventHandler: () => void): void;
  offEvent(eventType: string, eventHandler: () => void): void;
}

export class TelegramService {
  private static instance: TelegramService;
  public webApp: TelegramWebApp | null = null;
  private initPromise: Promise<void> | null = null;

  private constructor() {
    this.initPromise = this.initialize();
  }

  private async initialize(): Promise<void> {
    if (typeof window === 'undefined') {
      console.log('TelegramService: No window object');
      return;
    }

    console.log('TelegramService: Starting initialization...', {
      hasTelegramGlobal: !!window.Telegram,
      hasWebApp: !!(window.Telegram as any)?.WebApp,
      telegramKeys: window.Telegram ? Object.keys(window.Telegram) : 'undefined',
    });

    // Wait for Telegram SDK to load (max 3 seconds with more attempts)
    const maxAttempts = 30;
    for (let i = 0; i < maxAttempts; i++) {
      if (window.Telegram?.WebApp) {
        this.webApp = window.Telegram.WebApp;
        console.log('✅ Telegram WebApp detected:', {
          initData: this.webApp.initData,
          initDataLength: this.webApp.initData?.length,
          user: this.webApp.initDataUnsafe?.user,
          platform: this.webApp.platform,
          version: this.webApp.version,
        });
        this.webApp.ready();
        this.webApp.expand();
        return;
      }
      
      // Log progress every 500ms
      if (i % 5 === 0 && i > 0) {
        console.log(`Still waiting for Telegram SDK... (${i * 100}ms)`);
      }
      
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    console.log('❌ Telegram WebApp NOT detected after 3 seconds - running in standard browser mode', {
      hasTelegramGlobal: !!window.Telegram,
      windowKeys: Object.keys(window).filter(k => k.toLowerCase().includes('telegram')),
    });
  }

  static getInstance(): TelegramService {
    if (!TelegramService.instance) {
      TelegramService.instance = new TelegramService();
    }
    return TelegramService.instance;
  }

  async waitForInit(): Promise<void> {
    await this.initPromise;
  }

  isTelegramWebApp(): boolean {
    return !!this.webApp;
  }

  getUser(): TelegramUser | null {
    return this.webApp?.initDataUnsafe?.user || null;
  }

  getInitData(): string {
    return this.webApp?.initData || '';
  }

  getColorScheme(): 'light' | 'dark' {
    return this.webApp?.colorScheme || 'light';
  }

  getThemeParams() {
    return this.webApp?.themeParams || {};
  }

  showMainButton(text: string, onClick: () => void) {
    if (this.webApp?.MainButton) {
      this.webApp.MainButton.setText(text);
      this.webApp.MainButton.onClick(onClick);
      this.webApp.MainButton.show();
    }
  }

  hideMainButton() {
    if (this.webApp?.MainButton) {
      this.webApp.MainButton.hide();
    }
  }

  showBackButton(onClick: () => void) {
    if (this.webApp?.BackButton) {
      this.webApp.BackButton.onClick(onClick);
      this.webApp.BackButton.show();
    }
  }

  hideBackButton() {
    if (this.webApp?.BackButton) {
      this.webApp.BackButton.hide();
    }
  }

  hapticFeedback(type: 'light' | 'medium' | 'heavy' = 'medium') {
    if (this.webApp?.HapticFeedback) {
      this.webApp.HapticFeedback.impactOccurred(type);
    }
  }

  showAlert(message: string, callback?: () => void) {
    if (this.webApp) {
      this.webApp.showAlert(message, callback);
    } else {
      alert(message);
      callback?.();
    }
  }

  showConfirm(message: string, callback?: (confirmed: boolean) => void) {
    if (this.webApp) {
      this.webApp.showConfirm(message, callback);
    } else {
      const confirmed = confirm(message);
      callback?.(confirmed);
    }
  }

  close() {
    if (this.webApp) {
      this.webApp.close();
    }
  }
}

export const telegramService = TelegramService.getInstance();
