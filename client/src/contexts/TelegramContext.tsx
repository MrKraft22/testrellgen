import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { telegramService, TelegramUser } from '@/lib/telegram';

interface TelegramContextType {
  isTelegramWebApp: boolean;
  user: TelegramUser | null;
  colorScheme: 'light' | 'dark';
  themeParams: Record<string, string>;
  initData: string;
  isInitialized: boolean;
}

const TelegramContext = createContext<TelegramContextType>({
  isTelegramWebApp: false,
  user: null,
  colorScheme: 'light',
  themeParams: {},
  initData: '',
  isInitialized: false,
});

export const useTelegram = () => useContext(TelegramContext);

export function TelegramProvider({ children }: { children: ReactNode }) {
  const [isTelegramWebApp, setIsTelegramWebApp] = useState(false);
  const [user, setUser] = useState<TelegramUser | null>(null);
  const [colorScheme, setColorScheme] = useState<'light' | 'dark'>('light');
  const [themeParams, setThemeParams] = useState<Record<string, string>>({});
  const [initData, setInitData] = useState('');
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    const initializeTelegram = async () => {
      await telegramService.waitForInit();
      
      setIsTelegramWebApp(telegramService.isTelegramWebApp());
      setUser(telegramService.getUser());
      setColorScheme(telegramService.getColorScheme());
      setThemeParams(telegramService.getThemeParams());
      setInitData(telegramService.getInitData());
      setIsInitialized(true);

      console.log('TelegramContext initialized:', {
        isTelegramWebApp: telegramService.isTelegramWebApp(),
        hasInitData: !!telegramService.getInitData(),
        initDataLength: telegramService.getInitData()?.length,
      });
    };

    initializeTelegram();
  }, []);

  useEffect(() => {
    if (isTelegramWebApp && colorScheme) {
      document.documentElement.classList.toggle('dark', colorScheme === 'dark');
    }
  }, [isTelegramWebApp, colorScheme]);

  return (
    <TelegramContext.Provider
      value={{
        isTelegramWebApp,
        user,
        colorScheme,
        themeParams,
        initData,
        isInitialized,
      }}
    >
      {children}
    </TelegramContext.Provider>
  );
}
