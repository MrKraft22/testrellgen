import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { telegramService, TelegramUser } from '@/lib/telegram';

interface TelegramContextType {
  isTelegramWebApp: boolean;
  user: TelegramUser | null;
  colorScheme: 'light' | 'dark';
  themeParams: Record<string, string>;
  initData: string;
}

const TelegramContext = createContext<TelegramContextType>({
  isTelegramWebApp: false,
  user: null,
  colorScheme: 'light',
  themeParams: {},
  initData: '',
});

export const useTelegram = () => useContext(TelegramContext);

export function TelegramProvider({ children }: { children: ReactNode }) {
  const [isTelegramWebApp] = useState(() => telegramService.isTelegramWebApp());
  const [user] = useState(() => telegramService.getUser());
  const [colorScheme] = useState(() => telegramService.getColorScheme());
  const [themeParams] = useState(() => telegramService.getThemeParams());
  const [initData] = useState(() => telegramService.getInitData());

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
      }}
    >
      {children}
    </TelegramContext.Provider>
  );
}
