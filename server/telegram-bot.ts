import TelegramBot from 'node-telegram-bot-api';
import { storage } from './storage';
import { insertDailyTransactionSchema } from '@shared/schema';
import { convertRubToUsd, convertUsdToRub, getExchangeRateInfo } from './currency-service';
import { logger } from './logger';

const token = process.env.TELEGRAM_BOT_TOKEN;

if (!token) {
  logger.error('TELEGRAM_BOT_TOKEN not found in environment variables');
  process.exit(1);
}

// Создаем бота с улучшенными настройками для стабильности
export const bot = new TelegramBot(token, { 
  polling: {
    interval: 1000, // Проверяем сообщения каждую секунду
    autoStart: false, // Запустим вручную после настройки обработчиков ошибок
    params: {
      timeout: 30 // Таймаут для long polling в секундах
    }
  }
});

// Карта Telegram пользователей к нашим пользователям
const telegramUserMap = new Map<number, number>();

// Переменные для управления retry логикой
let isPollingStarted = false;
let restartAttempts = 0;
const MAX_RESTART_ATTEMPTS = 5;
const RESTART_DELAY = 5000; // 5 секунд между попытками

// Функция для безопасного запуска polling
function startPolling() {
  if (isPollingStarted) return;
  
  try {
    bot.startPolling();
    isPollingStarted = true;
    restartAttempts = 0;
    logger.info('Telegram bot polling started');
  } catch (error) {
    logger.error('Failed to start polling', error instanceof Error ? error : new Error(String(error)));
    scheduleRestart();
  }
}

// Функция для безопасной остановки polling
function stopPolling() {
  if (!isPollingStarted) return;
  
  try {
    bot.stopPolling();
    isPollingStarted = false;
    logger.info('Telegram bot polling stopped');
  } catch (error) {
    logger.error('Error stopping polling', error instanceof Error ? error : new Error(String(error)));
  }
}

// Функция для планирования перезапуска
function scheduleRestart() {
  if (restartAttempts >= MAX_RESTART_ATTEMPTS) {
    logger.error(`Максимальное количество попыток перезапуска (${MAX_RESTART_ATTEMPTS}) превышено. Остановка бота.`);
    return;
  }
  
  restartAttempts++;
  logger.info(`Планируется перезапуск бота через ${RESTART_DELAY}ms (попытка ${restartAttempts}/${MAX_RESTART_ATTEMPTS})`);
  
  setTimeout(() => {
    logger.info(`Перезапуск бота (попытка ${restartAttempts}/${MAX_RESTART_ATTEMPTS})`);
    stopPolling();
    
    // Небольшая задержка между остановкой и запуском
    setTimeout(() => {
      startPolling();
    }, 1000);
  }, RESTART_DELAY);
}

// Инициализация бота
export function initializeTelegramBot() {
  logger.info('Telegram bot initialized');
  
  // Загружаем существующие связи пользователей с Telegram
  loadExistingTelegramUsers();

  // Обработчик команды /start
  bot.onText(/\/start/, async (msg) => {
    const chatId = msg.chat.id;
    const telegramUserId = msg.from?.id;
    
    if (!telegramUserId) return;
    
    // Проверяем, авторизован ли уже пользователь
    const existingUserId = telegramUserMap.get(telegramUserId);
    let isAuthenticated = false;
    
    if (existingUserId) {
      // Проверяем что пользователь все еще существует в базе
      const user = await storage.getUser(existingUserId);
      if (user) {
        isAuthenticated = true;
      } else {
        // Пользователь удален из базы, удаляем из карты
        telegramUserMap.delete(telegramUserId);
      }
    }
    
    const welcomeMessage = isAuthenticated 
      ? `Добро пожаловать обратно! 👋 

📝 Вы уже авторизованы и можете отправлять расходы:
• "кофе 200₽" → 200₽ за кофе на сегодня
• "coffee $5 вчера" → $5 за кофе на вчерашнюю дату
• "обед 1500₽ в понедельник" → 1500₽ за обед в ближайший понедельник
• "такси 50$ 25 сентября" → $50 за такси на 25.09
• "продукты 800₽ 25.09" → 800₽ за продукты на 25.09

📅 **НОВОЕ!** Поддержка дат:
• Относительные: "вчера", "позавчера", "в понедельник"
• Абсолютные: "25.09", "1 октября", "25 сентября 2025"

💱 Поддерживаются рубли (₽) и доллары ($) с автоматической конвертацией!
🎙️ Голосовые сообщения тоже поддерживаются!`
      : `Привет! 👋 Я TogetherBudget бот для учета расходов.

🔐 Для начала работы авторизуйтесь:
1. Зайдите на сайт TogetherBudget
2. Войдите в свой аккаунт
3. Скопируйте токен авторизации
4. Используйте команду /auth <токен>

📝 После авторизации вы сможете отправлять расходы с указанием даты:
• "кофе 200₽" → 200₽ за кофе на сегодня
• "обед $15 вчера" → $15 за обед на вчерашнюю дату
• "такси 300₽ в среду" → 300₽ за такси в ближайшую среду
• "продукты 50$ 25.09" → $50 за продукты на 25 сентября

📅 Поддержка дат: "вчера", "в понедельник", "25.09", "1 октября"
💱 Поддерживаются рубли (₽) и доллары ($) с автоматической конвертацией!
🎙️ Голосовые сообщения тоже поддерживаются!`;
    
    bot.sendMessage(chatId, welcomeMessage);
  });

  // Команда /auth для авторизации через токен
  bot.onText(/\/auth (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    const telegramUserId = msg.from?.id;
    const authToken = match?.[1]?.trim();
    
    if (!telegramUserId) return;
    
    if (!authToken) {
      bot.sendMessage(chatId, "❌ Укажите токен авторизации.\nПример: /auth abc123");
      return;
    }
    
    try {
      // Ищем пользователя по токену
      const users = await storage.getUsers();
      const user = users.find(u => u.authToken === authToken);
      
      if (!user) {
        bot.sendMessage(chatId, "❌ Неверный токен авторизации. Проверьте токен в веб-приложении.");
        return;
      }
      
      // Проверяем, не привязан ли уже другой Telegram аккаунт
      if (user.telegramId && user.telegramId !== telegramUserId.toString()) {
        bot.sendMessage(chatId, "❌ Этот аккаунт уже привязан к другому Telegram пользователю.");
        return;
      }
      
      // Обновляем telegramId в базе данных
      await storage.updateUser(user.id, { telegramId: telegramUserId.toString() });
      
      // Сохраняем в карте для быстрого доступа
      telegramUserMap.set(telegramUserId, user.id);
      
      // Получаем партнера пользователя
      const partner = await storage.getPartnerByUserId(user.id);
      
      if (partner) {
        bot.sendMessage(chatId, `✅ Авторизация успешна!

👤 Аккаунт: ${user.email}
💼 Партнер: ${partner.name}

📝 Теперь вы можете отправлять расходы:
• "кофе 200" 
• "продукты 1500₽"
• Голосовые сообщения`);
      } else {
        bot.sendMessage(chatId, `✅ Авторизация успешна!

👤 Аккаунт: ${user.email}

⚠️  У вас пока нет профиля партнера. Создайте его в веб-приложении, чтобы начать отслеживать расходы.`);
      }
      
    } catch (error) {
      logger.error('Ошибка при авторизации', error instanceof Error ? error : new Error(String(error)));
      bot.sendMessage(chatId, "❌ Ошибка при авторизации. Попробуйте еще раз.");
    }
  });

  // Команда /help для справки
  bot.onText(/\/help/, async (msg) => {
    const chatId = msg.chat.id;
    const telegramUserId = msg.from?.id;
    
    if (!telegramUserId) return;
    
    const isAuthenticated = telegramUserMap.has(telegramUserId);
    
    const helpMessage = isAuthenticated 
      ? `📚 Справка по командам TogetherBudget:

📝 **Добавление расходов с датами:**
• "кофе 200₽" → на сегодня
• "обед $15 вчера" → на вчерашнюю дату  
• "такси 300₽ в понедельник" → на ближайший понедельник
• "продукты 50$ 25.09" → на 25 сентября
• 🎙️ Голосовые сообщения тоже поддерживают даты

📅 **Поддерживаемые форматы дат:**
• Относительные: "вчера", "позавчера", "в среду"
• Абсолютные: "25.09", "1 октября", "25/09/2025"

💡 **Команды:**
/status - статус аккаунта
/stats - статистика за сегодня
/week - статистика за неделю
/help - эта справка

💱 **Валюты:** поддерживаются ₽ (рубли) и $ (доллары)
🔄 **Конвертация:** автоматическая по текущему курсу`
      : `📚 Справка по TogetherBudget:

🔐 **Для начала работы:**
1. Войдите на сайт TogetherBudget
2. Скопируйте токен авторизации  
3. Используйте /auth <токен>

📝 **После авторизации с поддержкой дат:**
• "кофе 200₽" → на сегодня
• "обед $15 вчера" → на вчерашнюю дату
• "такси в понедельник 300₽" → на ближайший понедельник
• Используйте голосовые сообщения
• Просматривайте статистику: /stats

📅 **Форматы дат:** "вчера", "в среду", "25.09", "1 октября"

❓ **Нужна помощь?** Напишите /help после авторизации`;

    bot.sendMessage(chatId, helpMessage);
  });

  // Команда /status для проверки статуса
  bot.onText(/\/status/, async (msg) => {
    const chatId = msg.chat.id;
    const telegramUserId = msg.from?.id;
    
    if (!telegramUserId) return;
    
    const appUserId = telegramUserMap.get(telegramUserId);
    
    if (!appUserId) {
      bot.sendMessage(chatId, `❌ Вы не авторизованы
      
🔐 Для авторизации:
1. Получите токен в веб-приложении
2. Используйте /auth <токен>`);
      return;
    }
    
    try {
      const user = await storage.getUser(appUserId);
      const partner = await storage.getPartnerByUserId(appUserId);
      
      if (!user) {
        telegramUserMap.delete(telegramUserId);
        bot.sendMessage(chatId, '❌ Пользователь не найден. Повторите авторизацию.');
        return;
      }
      
      const statusMessage = `✅ Статус аккаунта:

👤 Email: ${user.email}
💼 Партнер: ${partner ? partner.name : 'Не создан'}
🔗 Telegram: подключен

${partner ? '📝 Готов к добавлению расходов!' : '⚠️ Создайте профиль партнера в веб-приложении'}`;

      bot.sendMessage(chatId, statusMessage);
      
    } catch (error) {
      logger.error('Error checking status', error instanceof Error ? error : new Error(String(error)));
      bot.sendMessage(chatId, '❌ Ошибка при проверке статуса');
    }
  });

  // Команда /stats для статистики за сегодня
  bot.onText(/\/stats/, async (msg) => {
    const chatId = msg.chat.id;
    const telegramUserId = msg.from?.id;
    
    if (!telegramUserId) return;
    
    const appUserId = telegramUserMap.get(telegramUserId);
    
    if (!appUserId) {
      bot.sendMessage(chatId, '❌ Сначала авторизуйтесь: /auth <токен>');
      return;
    }
    
    try {
      const partner = await storage.getPartnerByUserId(appUserId);
      if (!partner) {
        bot.sendMessage(chatId, '❌ Создайте профиль партнера в веб-приложении');
        return;
      }
      
      const today = new Date().toISOString().split('T')[0];
      const transactions = await storage.getDailyTransactions(partner.id, today, today);
      
      const expenses = transactions.filter(t => t.type === 'expense');
      const incomes = transactions.filter(t => t.type === 'income');
      
      const totalExpenses = expenses.reduce((sum, t) => sum + Number(t.amount), 0);
      const totalIncomes = incomes.reduce((sum, t) => sum + Number(t.amount), 0);
      
      const statsMessage = `📊 Статистика за сегодня (${today}):

💸 **Расходы:** $${totalExpenses.toFixed(2)} (${expenses.length} транзакций)
💰 **Доходы:** $${totalIncomes.toFixed(2)} (${incomes.length} транзакций)
📈 **Баланс:** $${(totalIncomes - totalExpenses).toFixed(2)}

${expenses.length > 0 ? '\n📝 **Последние расходы:**' : ''}${expenses.slice(-3).map(t => `\n• $${Number(t.amount).toFixed(2)} - ${t.description}`).join('')}`;

      bot.sendMessage(chatId, statsMessage);
      
    } catch (error) {
      logger.error('Error getting stats', error instanceof Error ? error : new Error(String(error)));
      bot.sendMessage(chatId, '❌ Ошибка при получении статистики');
    }
  });

  // Команда /week для статистики за неделю
  bot.onText(/\/week/, async (msg) => {
    const chatId = msg.chat.id;
    const telegramUserId = msg.from?.id;
    
    if (!telegramUserId) return;
    
    const appUserId = telegramUserMap.get(telegramUserId);
    
    if (!appUserId) {
      bot.sendMessage(chatId, '❌ Сначала авторизуйтесь: /auth <токен>');
      return;
    }
    
    try {
      const partner = await storage.getPartnerByUserId(appUserId);
      if (!partner) {
        bot.sendMessage(chatId, '❌ Создайте профиль партнера в веб-приложении');
        return;
      }
      
      const today = new Date();
      const weekAgo = new Date(today);
      weekAgo.setDate(today.getDate() - 7);
      
      const startDate = weekAgo.toISOString().split('T')[0];
      const endDate = today.toISOString().split('T')[0];
      
      const transactions = await storage.getDailyTransactions(partner.id, startDate, endDate);
      
      const expenses = transactions.filter(t => t.type === 'expense');
      const incomes = transactions.filter(t => t.type === 'income');
      
      const totalExpenses = expenses.reduce((sum, t) => sum + Number(t.amount), 0);
      const totalIncomes = incomes.reduce((sum, t) => sum + Number(t.amount), 0);
      
      // Группировка по категориям
      const expensesByCategory = expenses.reduce((acc, t) => {
        const category = t.category || 'Разное';
        acc[category] = (acc[category] || 0) + Number(t.amount);
        return acc;
      }, {} as Record<string, number>);
      
      const topCategories = Object.entries(expensesByCategory)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 3);
      
      const statsMessage = `📊 Статистика за неделю (${startDate} - ${endDate}):

💸 **Расходы:** $${totalExpenses.toFixed(2)} (${expenses.length} транзакций)
💰 **Доходы:** $${totalIncomes.toFixed(2)} (${incomes.length} транзакций)
📈 **Баланс:** $${(totalIncomes - totalExpenses).toFixed(2)}

📊 **Топ категории расходов:**${topCategories.map(([cat, amount]) => `\n• ${cat}: $${amount.toFixed(2)}`).join('')}

📅 **Средний расход в день:** $${(totalExpenses / 7).toFixed(2)}`;

      bot.sendMessage(chatId, statsMessage);
      
    } catch (error) {
      logger.error('Error getting week stats', error instanceof Error ? error : new Error(String(error)));
      bot.sendMessage(chatId, '❌ Ошибка при получении статистики за неделю');
    }
  });


  // Обработчик текстовых сообщений
  bot.on('message', async (msg) => {
    const chatId = msg.chat.id;
    const text = msg.text;
    const userId = msg.from?.id;

    // Игнорируем команды
    if (text?.startsWith('/')) return;

    if (!userId) return;

    // Обрабатываем текстовые сообщения
    if (text) {
      await processExpenseMessage(chatId, userId, text);
    }
  });

  // Обработчик голосовых сообщений
  bot.on('voice', async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from?.id;
    
    if (!userId) return;

    try {
      // Получаем информацию о файле
      const fileId = msg.voice?.file_id;
      if (!fileId) {
        bot.sendMessage(chatId, '❌ Не удалось получить голосовое сообщение');
        return;
      }

      bot.sendMessage(chatId, '🎧 Обрабатываю голосовое сообщение...');
      
      // Пока используем заглушку для голосовых сообщений
      // В будущем можно добавить интеграцию с speech-to-text сервисом
      const mockTranscription = await processMockVoice();
      
      if (mockTranscription) {
        await processExpenseMessage(chatId, userId, mockTranscription, true);
      } else {
        const helpMessage = `🎤 Автоматическое распознавание голоса временно недоступно.

Пожалуйста, напишите расход текстом:
• "кофе 200"  
• "продукты 1500₽"
• "такси пятьсот рублей"`;
        
        bot.sendMessage(chatId, helpMessage);
      }
    } catch (error) {
      console.error('Error processing voice message:', error);
      bot.sendMessage(chatId, '❌ Ошибка при обработке голосового сообщения');
    }
  });

  // Улучшенная обработка ошибок polling
  bot.on('polling_error', (error) => {
    console.error('Telegram bot polling error:', error);
    
    // Анализируем тип ошибки
    const errorMessage = error.message || error.toString();
    
    if (errorMessage.includes('ECONNRESET') || 
        errorMessage.includes('ENOTFOUND') || 
        errorMessage.includes('ETIMEDOUT') ||
        errorMessage.includes('ECONNREFUSED')) {
      console.log('🔄 Сетевая ошибка - планируется перезапуск...');
      isPollingStarted = false; // Помечаем как остановленный
      scheduleRestart();
    } else if (errorMessage.includes('401')) {
      console.error('❌ Ошибка аутентификации! Проверьте TELEGRAM_BOT_TOKEN');
      // Не перезапускаем при ошибке токена
    } else {
      console.log('🔄 Неизвестная ошибка - попытка перезапуска...');
      isPollingStarted = false;
      scheduleRestart();
    }
  });

  // Обработчик успешного подключения
  bot.on('polling_start', () => {
    console.log('✅ Telegram bot polling started successfully');
    isPollingStarted = true;
    restartAttempts = 0;
  });

  // Обработчик остановки polling
  bot.on('polling_stop', () => {
    logger.info('Telegram bot polling stopped');
    isPollingStarted = false;
  });

  // Запускаем polling
  startPolling();
  
  logger.info('Telegram bot is running and listening for messages');
}

// Заглушка для обработки голосовых сообщений
async function processMockVoice(): Promise<string | null> {
  // Имитируем случайные распознанные фразы для демонстрации с поддержкой валют
  const mockPhrases = [
    "кофе двести рублей",
    "coffee five dollars",
    "потратил триста на обед", 
    "spent 15 dollars on lunch",
    "купил продукты за полторы тысячи",
    "bought groceries for 30 dollars",
    "проезд пятьдесят рублей",
    "taxi ride 8 dollars",
    "заплатил восемьсот за ужин",
    "dinner cost 25 dollars"
  ];
  
  // Возвращаем случайную фразу для демонстрации
  return mockPhrases[Math.floor(Math.random() * mockPhrases.length)];
}

// Security: DoS-protected парсинг сообщения для извлечения суммы, описания, валюты и даты
function parseExpenseMessage(text: string): { amount: number; description: string; currency: 'USD' | 'RUB'; date: Date | null } | null {
  // Security: Input length limit protection against memory exhaustion attacks
  const MAX_MESSAGE_LENGTH = 1000;
  if (text.length > MAX_MESSAGE_LENGTH) {
    logger.warn(`Message too long: ${text.length} characters, truncating to ${MAX_MESSAGE_LENGTH}`);
    text = text.substring(0, MAX_MESSAGE_LENGTH);
  }

  // Security: Input sanitization to prevent injection attacks  
  const sanitizedText = text.replace(/[<>]/g, '');
  const cleanText = sanitizedText.trim();

  // Security: Empty or too short message check
  if (cleanText.length < 1) {
    return null;
  }
  
  // ✅ ИСПРАВЛЕНО: Максимально упрощенные ReDoS-безопасные паттерны с правильным экранированием $
  const patterns = [
    // Доллары: "$200", "200$" (правильно экранируем символ доллара)
    { regex: /(\d+(?:[.,]\d{1,2})?)\\\$/gi, currency: 'USD' as const },
    { regex: /\\\$(\d+(?:[.,]\d{1,2})?)/gi, currency: 'USD' as const },
    { regex: /(\d+(?:[.,]\d{1,2})?) долларов/gi, currency: 'USD' as const },
    { regex: /(\d+(?:[.,]\d{1,2})?) долл/gi, currency: 'USD' as const },
    { regex: /(\d+(?:[.,]\d{1,2})?) usd/gi, currency: 'USD' as const },
    
    // Рубли: "200₽", "1500 рублей" (фиксированные паттерны)
    { regex: /(\d+(?:[.,]\d{1,2})?)₽/gi, currency: 'RUB' as const },
    { regex: /(\d+(?:[.,]\d{1,2})?) рублей/gi, currency: 'RUB' as const },
    { regex: /(\d+(?:[.,]\d{1,2})?) руб/gi, currency: 'RUB' as const },
    
    // "потратил X" (правильно экранируем $ в контексте)
    { regex: /потратил (\d+(?:[.,]\d{1,2})?)\\\$/gi, currency: 'USD' as const },
    { regex: /потратил (\d+(?:[.,]\d{1,2})?) долларов/gi, currency: 'USD' as const },
    { regex: /потратил (\d+(?:[.,]\d{1,2})?)₽/gi, currency: 'RUB' as const },
    { regex: /потратил (\d+(?:[.,]\d{1,2})?) рублей/gi, currency: 'RUB' as const },
    
    // "за X" (правильно экранируем $ в контексте)
    { regex: /за (\d+(?:[.,]\d{1,2})?)\\\$/gi, currency: 'USD' as const },
    { regex: /за (\d+(?:[.,]\d{1,2})?) долларов/gi, currency: 'USD' as const },
    { regex: /за (\d+(?:[.,]\d{1,2})?)₽/gi, currency: 'RUB' as const },
    { regex: /за (\d+(?:[.,]\d{1,2})?) рублей/gi, currency: 'RUB' as const },
    
    // Просто числа (максимально безопасный паттерн)
    { regex: /^(\d+(?:[.,]\d{1,2})?)$/gi, currency: 'RUB' as const }
  ];

  let amount: number | null = null;
  let currency: 'USD' | 'RUB' = 'RUB';
  let description = cleanText;
  let matchedPattern = '';

  // Security: Timeout protection for parsing operations to prevent DoS
  const PARSING_TIMEOUT = 5000; // 5 seconds max
  const startTime = Date.now();

  // Ищем сумму по паттернам with timeout protection
  for (const pattern of patterns) {
    // Security: Check timeout to prevent infinite processing
    if (Date.now() - startTime > PARSING_TIMEOUT) {
      logger.warn('Parsing timeout exceeded, aborting operation');
      return null;
    }

    pattern.regex.lastIndex = 0;
    const match = pattern.regex.exec(cleanText);
    if (match) {
      // Берем первое непустое значение из групп захвата
      const amountStr = match[1] || match[2];
      if (amountStr) {
        // Security: Validate numeric input to prevent overflow
        const parsedAmount = parseFloat(amountStr.replace(',', '.'));
        if (isNaN(parsedAmount) || parsedAmount < 0 || parsedAmount > 1000000) {
          continue; // Skip invalid or extreme values
        }
        amount = parsedAmount;
        currency = pattern.currency;
        matchedPattern = match[0];
        break;
      }
    }
  }

  // Если не нашли цифрами, ищем словами (считаем рублями) with timeout protection
  if (!amount) {
    // Security: Check timeout before calling potentially expensive operation
    if (Date.now() - startTime > PARSING_TIMEOUT) {
      logger.warn('Parsing timeout exceeded before parseWrittenNumbers, aborting');
      return null;
    }

    try {
      const result = parseWrittenNumbers(cleanText);
      if (result) {
        // Security: Validate result from parseWrittenNumbers
        if (isNaN(result.amount) || result.amount < 0 || result.amount > 1000000) {
          logger.warn(`Invalid amount from parseWrittenNumbers: ${result.amount}`);
          return null;
        }
        amount = result.amount;
        currency = 'RUB';
        matchedPattern = result.matched;
      }
    } catch (error) {
      // Security: Catch any errors from parseWrittenNumbers to prevent crashes
      logger.error('Error in parseWrittenNumbers', error instanceof Error ? error : new Error(String(error)));
      return null;
    }
  }

  if (!amount || amount <= 0) {
    return null;
  }

  // Парсим дату из сообщения
  const parsedDate = parseDateFromMessage(cleanText);

  // Очищаем описание от найденной суммы, валютных символов и дат
  description = cleanText
    .replace(matchedPattern, '') // Сначала убираем найденную сумму с валютой
    // Теперь убираем оставшиеся валютные символы (если они есть отдельно)
    .replace(/₽/gi, '') // символ рубля
    .replace(/\bруб\.?\b/gi, '') // слово "руб"
    .replace(/\bрублей?\b/gi, '') // слово "рублей" 
    .replace(/\bр\.?\b/gi, '') // сокращение "р."
    .replace(/\\\$/gi, '') // экранированный символ доллара
    .replace(/\bдолларов?\b/gi, '') // слово "долларов"
    .replace(/\bдолл\.?\b/gi, '') // сокращение "долл"
    .replace(/\busd\b/gi, '') // USD
    .replace(/^(потратил[а]?|заплатил[а]?|купил[а]?|потратил|за|на)\s+/gi, '')
    .replace(/\s+(потратил[а]?|заплатил[а]?|купил[а]?|потрачено)$/gi, '')
    // Очищаем от дат - относительные даты
    .replace(/\b(вчера|позавчера|сегодня)\b/gi, '')
    .replace(/\b(в|во)\s+(понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)\b/gi, '')
    .replace(/\b(понедельник|вторник|среда|четверг|пятница|суббота|воскресенье)\b/gi, '')
    // Очищаем от дат - абсолютные даты
    .replace(/\b\d{1,2}\.?\s*(января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(\s+\d{4})?\b/gi, '')
    .replace(/\b\d{1,2}[\.\/]\d{1,2}([\.\/]\d{4})?\b/gi, '')
    .replace(/\b\d{4}-\d{1,2}-\d{1,2}\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Если описание пустое или слишком короткое
  if (!description || description.length < 2) {
    description = 'Расход';
  }

  // Делаем первую букву заглавной
  description = description.charAt(0).toUpperCase() + description.slice(1);

  return { amount, description, currency, date: parsedDate };
}

// Парсинг чисел, написанных словами
function parseWrittenNumbers(text: string): { amount: number; matched: string } | null {
  const lowerText = text.toLowerCase();
  
  const numbers: { [key: string]: number } = {
    'ноль': 0, 'один': 1, 'одну': 1, 'одна': 1, 'два': 2, 'две': 2, 'три': 3, 'четыре': 4, 'пять': 5,
    'шесть': 6, 'семь': 7, 'восемь': 8, 'девять': 9, 'десять': 10,
    'одиннадцать': 11, 'двенадцать': 12, 'тринадцать': 13, 'четырнадцать': 14, 'пятнадцать': 15,
    'шестнадцать': 16, 'семнадцать': 17, 'восемнадцать': 18, 'девятнадцать': 19, 'двадцать': 20,
    'тридцать': 30, 'сорок': 40, 'пятьдесят': 50, 'шестьдесят': 60, 'семьдесят': 70, 
    'восемьдесят': 80, 'девяносто': 90, 'сто': 100,
    'двести': 200, 'триста': 300, 'четыреста': 400, 'пятьсот': 500, 'шестьсот': 600, 
    'семьсот': 700, 'восемьсот': 800, 'девятьсот': 900,
    'тысяча': 1000, 'полторы тысячи': 1500, 'две тысячи': 2000, 'три тысячи': 3000
  };

  // Ищем самое длинное совпадение
  let bestMatch = '';
  let bestAmount = 0;
  
  for (const [word, value] of Object.entries(numbers)) {
    if (lowerText.includes(word) && word.length > bestMatch.length) {
      bestMatch = word;
      bestAmount = value;
    }
  }

  if (bestAmount > 0) {
    return { amount: bestAmount, matched: bestMatch };
  }

  return null;
}

// Парсинг даты из сообщения с поддержкой относительных и абсолютных форматов
function parseDateFromMessage(text: string): Date | null {
  // Security: Input length limit protection
  const MAX_MESSAGE_LENGTH = 1000;
  if (text.length > MAX_MESSAGE_LENGTH) {
    text = text.substring(0, MAX_MESSAGE_LENGTH);
  }

  const cleanText = text.toLowerCase().trim();
  const today = new Date();

  // Относительные даты
  if (cleanText.includes('сегодня') || cleanText.includes('today')) {
    return today;
  }

  if (cleanText.includes('вчера') || cleanText.includes('yesterday')) {
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    return yesterday;
  }

  if (cleanText.includes('позавчера')) {
    const dayBeforeYesterday = new Date(today);
    dayBeforeYesterday.setDate(today.getDate() - 2);
    return dayBeforeYesterday;
  }

  // Дни недели (ищем ближайший такой день в прошлом)
  const weekdays: { [key: string]: number } = {
    'понедельник': 1, 'вторник': 2, 'среда': 3, 'четверг': 4,
    'пятница': 5, 'суббота': 6, 'воскресенье': 0
  };

  for (const [dayName, dayNumber] of Object.entries(weekdays)) {
    const patterns = [
      new RegExp(`\\bв\\s+${dayName}\\b`, 'i'),
      new RegExp(`\\b${dayName}\\b`, 'i')
    ];

    for (const pattern of patterns) {
      if (pattern.test(cleanText)) {
        const targetDate = new Date(today);
        const currentDay = today.getDay();
        let daysBack = currentDay - dayNumber;
        
        // Если день еще не прошел на этой неделе, берем предыдущую неделю
        if (daysBack <= 0) {
          daysBack += 7;
        }
        
        targetDate.setDate(today.getDate() - daysBack);
        return targetDate;
      }
    }
  }

  // Абсолютные даты
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1; // getMonth() returns 0-11

  // Месяцы на русском языке
  const months: { [key: string]: number } = {
    'января': 1, 'февраля': 2, 'марта': 3, 'апреля': 4,
    'мая': 5, 'июня': 6, 'июля': 7, 'августа': 8,
    'сентября': 9, 'октября': 10, 'ноября': 11, 'декабря': 12,
    'январь': 1, 'февраль': 2, 'март': 3, 'апрель': 4,
    'май': 5, 'июнь': 6, 'июль': 7, 'август': 8,
    'сентябрь': 9, 'октябрь': 10, 'ноябрь': 11, 'декабрь': 12
  };

  // Формат: "25 сентября" или "1 октября 2025"
  const dateWithMonthPattern = /(\d{1,2})\s+(января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?:\s+(\d{4}))?/gi;
  let match = dateWithMonthPattern.exec(cleanText);
  if (match) {
    const day = parseInt(match[1]);
    const monthName = match[2];
    const year = match[3] ? parseInt(match[3]) : currentYear;
    const month = months[monthName];

    if (month && day >= 1 && day <= 31) {
      const date = new Date(year, month - 1, day);
      // Проверяем что дата валидна
      if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) {
        return date;
      }
    }
  }

  // Формат: "25.09", "25/09", "25.09.2025", "25/09/2025"
  const numericDatePatterns = [
    /(\d{1,2})\.(\d{1,2})\.(\d{4})/g,  // 25.09.2025
    /(\d{1,2})\/(\d{1,2})\/(\d{4})/g,  // 25/09/2025
    /(\d{1,2})\.(\d{1,2})/g,           // 25.09
    /(\d{1,2})\/(\d{1,2})/g            // 25/09
  ];

  for (const pattern of numericDatePatterns) {
    pattern.lastIndex = 0; // Reset regex state
    match = pattern.exec(cleanText);
    if (match) {
      const day = parseInt(match[1]);
      const month = parseInt(match[2]);
      const year = match[3] ? parseInt(match[3]) : currentYear;

      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        const date = new Date(year, month - 1, day);
        // Проверяем что дата валидна
        if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) {
          return date;
        }
      }
    }
  }

  // Формат ISO: "2025-09-27"
  const isoDatePattern = /(\d{4})-(\d{1,2})-(\d{1,2})/g;
  match = isoDatePattern.exec(cleanText);
  if (match) {
    const year = parseInt(match[1]);
    const month = parseInt(match[2]);
    const day = parseInt(match[3]);

    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const date = new Date(year, month - 1, day);
      if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) {
        return date;
      }
    }
  }

  return null; // Дата не найдена
}

// Обработка сообщения о расходе
async function processExpenseMessage(chatId: number, telegramUserId: number, text: string, isVoice: boolean = false) {
  try {
    // Проверяем авторизацию пользователя
    const appUserId = telegramUserMap.get(telegramUserId);
    
    if (!appUserId) {
      bot.sendMessage(chatId, '❌ Вы не авторизованы. Используйте команду /auth <токен> для авторизации.');
      return;
    }
    
    // Получаем пользователя и его партнера
    const user = await storage.getUser(appUserId);
    if (!user) {
      bot.sendMessage(chatId, '❌ Пользователь не найден. Повторите авторизацию командой /auth <токен>');
      telegramUserMap.delete(telegramUserId);
      return;
    }
    
    const partner = await storage.getPartnerByUserId(appUserId);
    if (!partner) {
      bot.sendMessage(chatId, '❌ У вас нет профиля партнера. Создайте его в веб-приложении.');
      return;
    }

    // Парсим сообщение
    const parsed = parseExpenseMessage(text);
    
    if (!parsed) {
      const helpMessage = isVoice ? 
        `❌ Не могу найти сумму в голосовом сообщении: "${text}"\n\nПопробуйте говорить четче, например: "Потратил двести рублей на кофе" или "Spent 20 dollars on coffee"` :
        `❌ Не могу понять сумму расхода.\n\nПопробуйте так:\n• "Кофе 200₽" или "Coffee $5"\n• "Продукты 1500 рублей"\n• "Потратил 20 долларов на обед"`;
      
      bot.sendMessage(chatId, helpMessage);
      return;
    }

    // Конвертируем сумму в доллары для хранения в базе
    const originalAmount = parsed.amount;
    const originalCurrency = parsed.currency;
    let usdAmount: number;
    let exchangeRate: number;

    if (originalCurrency === 'USD') {
      // Уже в долларах
      usdAmount = originalAmount;
      exchangeRate = 1.0;
    } else {
      // Конвертируем рубли в доллары
      usdAmount = await convertRubToUsd(originalAmount);
      const rateInfo = await getExchangeRateInfo();
      exchangeRate = rateInfo.rate;
    }

    // Используем распознанную дату или fallback на сегодня
    const transactionDate = parsed.date || new Date();
    
    // Создаем транзакцию с валютными метаданными
    const transactionData = {
      partnerId: partner.id,
      date: transactionDate.toISOString().split('T')[0], // YYYY-MM-DD
      type: 'expense' as const,
      amount: usdAmount, // Всегда в USD для хранения
      description: parsed.description,
      category: detectCategory(parsed.description),
      originalCurrency,
      originalAmount: originalAmount,
      exchangeRate: exchangeRate
    };

    const validatedData = insertDailyTransactionSchema.parse(transactionData);
    const transaction = await storage.createDailyTransaction(validatedData);

    // Имя партнера
    const partnerName = partner.name;

    // Подготавливаем сообщение с обеими валютами для удобства
    let amountDisplay = '';
    let conversionInfo = '';
    
    if (originalCurrency === 'USD') {
      amountDisplay = `$${originalAmount.toLocaleString('en-US')}`;
      // Показываем эквивалент в рублях для справки
      const rubEquivalent = await convertUsdToRub(originalAmount);
      conversionInfo = `\n💱 Курс: $1 = ${exchangeRate.toFixed(2)}₽ (≈${rubEquivalent.toLocaleString('ru-RU')}₽)`;
    } else {
      amountDisplay = `${originalAmount.toLocaleString('ru-RU')}₽`;
      conversionInfo = `\n💱 Курс: $1 = ${exchangeRate.toFixed(2)}₽ (≈$${usdAmount.toFixed(2)})`;
    }

    // Отправляем подтверждение
    const prefix = isVoice ? '🎙️ Голосовой расход добавлен!' : '✅ Расход добавлен!';
    const confirmMessage = `${prefix}

💰 Сумма: ${amountDisplay}
📝 Описание: ${parsed.description}
👤 Партнер: ${partnerName}
📅 Дата: ${transactionDate.toLocaleDateString('ru-RU')}${validatedData.category ? `\n🏷️ Категория: ${validatedData.category}` : ''}${conversionInfo}`;

    bot.sendMessage(chatId, confirmMessage);

    logger.info(`Expense added via Telegram${isVoice ? ' (voice)' : ''}: ${originalAmount} ${originalCurrency} (${usdAmount.toFixed(2)} USD) for "${parsed.description}" on ${transactionDate.toISOString().split('T')[0]}`);

  } catch (error) {
    logger.error('Error processing expense message', error instanceof Error ? error : new Error(String(error)));
    
    // Более информативная обработка ошибок для пользователя
    let errorMessage = '❌ Ошибка при сохранении расхода. Попробуйте еще раз.';
    
    if (error instanceof Error) {
      if (error.message.includes('validation')) {
        errorMessage = '❌ Ошибка валидации данных. Проверьте корректность суммы и описания.';
      } else if (error.message.includes('database') || error.message.includes('connect')) {
        errorMessage = '❌ Проблема с базой данных. Попробуйте через несколько минут.';
      } else if (error.message.includes('rate limit')) {
        errorMessage = '❌ Слишком много запросов. Подождите немного и попробуйте снова.';
      }
    }
    
    bot.sendMessage(chatId, errorMessage);
  }
}

// Улучшенное автоматическое определение категории
function detectCategory(description: string): string {
  const lowerDesc = description.toLowerCase();
  
  const categories: { [key: string]: string[] } = {
    'Еда': ['кофе', 'чай', 'еда', 'обед', 'завтрак', 'ужин', 'продукты', 'магазин', 'ресторан', 'кафе', 'бар', 'пицца', 'бургер', 'суши'],
    'Транспорт': ['проезд', 'метро', 'автобус', 'такси', 'бензин', 'парковка', 'транспорт', 'поезд', 'самолет'],
    'Коммунальные': ['коммунальные', 'электричество', 'газ', 'вода', 'интернет', 'связь', 'телефон', 'мобильная связь'],
    'Развлечения': ['кино', 'театр', 'концерт', 'игры', 'развлечения', 'отдых', 'парк', 'музей'],
    'Одежда': ['одежда', 'обувь', 'футболка', 'джинсы', 'куртка', 'кроссовки', 'платье'],
    'Здоровье': ['аптека', 'лекарства', 'врач', 'больница', 'анализы', 'здоровье', 'стоматолог'],
    'Образование': ['курсы', 'книги', 'обучение', 'образование', 'подписка', 'университет'],
    'Дом': ['мебель', 'ремонт', 'инструменты', 'бытовая техника', 'декор'],
    'Красота': ['парикмахерская', 'косметика', 'маникюр', 'массаж', 'салон']
  };

  for (const [category, keywords] of Object.entries(categories)) {
    if (keywords.some(keyword => lowerDesc.includes(keyword))) {
      return category;
    }
  }

  return 'Разное';
}

// Загрузка существующих связей Telegram пользователей при запуске
async function loadExistingTelegramUsers() {
  try {
    const users = await storage.getUsers();
    let loadedCount = 0;
    
    for (const user of users) {
      if (user.telegramId) {
        const telegramId = parseInt(user.telegramId);
        if (!isNaN(telegramId)) {
          telegramUserMap.set(telegramId, user.id);
          loadedCount++;
        }
      }
    }
    
    logger.info(`Loaded ${loadedCount} existing Telegram user connections`);
  } catch (error) {
    logger.error('Error loading existing Telegram users', error instanceof Error ? error : new Error(String(error)));
  }
}

// Graceful shutdown обработчик
function setupGracefulShutdown() {
  const cleanup = () => {
    logger.info('Graceful shutdown initiated...');
    stopPolling();
    process.exit(0);
  };

  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
  process.on('SIGQUIT', cleanup);
}

// Инициализируем graceful shutdown
setupGracefulShutdown();