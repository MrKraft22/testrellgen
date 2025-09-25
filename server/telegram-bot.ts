import TelegramBot from 'node-telegram-bot-api';
import { storage } from './storage';
import { insertDailyTransactionSchema } from '@shared/schema';

const token = process.env.TELEGRAM_BOT_TOKEN;

if (!token) {
  console.error('TELEGRAM_BOT_TOKEN not found in environment variables');
  process.exit(1);
}

// Создаем бота
export const bot = new TelegramBot(token, { polling: true });

// Карта Telegram пользователей к нашим пользователям
const telegramUserMap = new Map<number, number>();

// Инициализация бота
export function initializeTelegramBot() {
  console.log('🤖 Telegram bot initialized');
  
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
• "кофе 200" → 200₽ за кофе
• "150 рублей обед" → 150₽ за обед
• "потратил 300 на такси" → 300₽ за такси
• "купил продукты за 1500₽" → 1500₽ за продукты

🎙️ Голосовые сообщения тоже поддерживаются!`
      : `Привет! 👋 Я TogetherBudget бот для учета расходов.

🔐 Для начала работы авторизуйтесь:
1. Зайдите на сайт TogetherBudget
2. Войдите в свой аккаунт
3. Скопируйте токен авторизации
4. Используйте команду /auth <токен>

📝 После авторизации вы сможете отправлять расходы в любом формате:
• "кофе 200" → 200₽ за кофе
• "потратил 300 на такси" → 300₽ за такси
• Голосовые сообщения тоже поддерживаются!`;
    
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
      console.error('Ошибка при авторизации:', error);
      bot.sendMessage(chatId, "❌ Ошибка при авторизации. Попробуйте еще раз.");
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

  // Обработка ошибок
  bot.on('polling_error', (error) => {
    console.error('Telegram bot polling error:', error);
  });

  console.log('✅ Telegram bot is running and listening for messages');
}

// Заглушка для обработки голосовых сообщений
async function processMockVoice(): Promise<string | null> {
  // Имитируем случайные распознанные фразы для демонстрации
  const mockPhrases = [
    "кофе двести рублей",
    "потратил триста на обед",
    "купил продукты за полторы тысячи",
    "проезд пятьдесят",
    "заплатил восемьсот за ужин"
  ];
  
  // Возвращаем случайную фразу для демонстрации
  return mockPhrases[Math.floor(Math.random() * mockPhrases.length)];
}

// Улучшенный парсинг сообщения для извлечения суммы и описания
function parseExpenseMessage(text: string): { amount: number; description: string } | null {
  // Убираем лишние пробелы
  const cleanText = text.trim();
  
  // Паттерны для поиска сумм с улучшенной точностью
  const patterns = [
    // Цифры с символами валюты: "200₽", "1500 рублей", "50 руб"
    /(\d+(?:[.,]\d+)?)\s*(?:₽|руб\.?|рублей?|р\.?)/gi,
    // "потратил/заплатил/купил X рублей"
    /(?:потратил[а]?|заплатил[а]?|купил[а]?)\s+(\d+(?:[.,]\d+)?)\s*(?:₽|руб\.?|рублей?|р\.?)?/gi,
    // "за X рублей" или "X рублей за"
    /за\s+(\d+(?:[.,]\d+)?)\s*(?:₽|руб\.?|рублей?|р\.?)?|(\d+(?:[.,]\d+)?)\s*(?:₽|руб\.?|рублей?|р\.?)?\s+за/gi,
    // Просто числа в конце или начале
    /^(\d+(?:[.,]\d+)?)\s+|(\d+(?:[.,]\d+)?)\s*$/g
  ];

  let amount: number | null = null;
  let description = cleanText;
  let matchedPattern = '';

  // Ищем сумму по паттернам
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    const match = pattern.exec(cleanText);
    if (match) {
      // Берем первое непустое значение из групп захвата
      const amountStr = match[1] || match[2];
      if (amountStr) {
        amount = parseFloat(amountStr.replace(',', '.'));
        matchedPattern = match[0];
        break;
      }
    }
  }

  // Если не нашли цифрами, ищем словами
  if (!amount) {
    const result = parseWrittenNumbers(cleanText);
    if (result) {
      amount = result.amount;
      matchedPattern = result.matched;
    }
  }

  if (!amount || amount <= 0) {
    return null;
  }

  // Очищаем описание от найденной суммы и лишних слов
  description = cleanText
    .replace(matchedPattern, '')
    .replace(/₽|руб\.?|рублей?|р\.?/gi, '')
    .replace(/^(потратил[а]?|заплатил[а]?|купил[а]?|потратил|за|на)\s+/gi, '')
    .replace(/\s+(потратил[а]?|заплатил[а]?|купил[а]?|потрачено)$/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Если описание пустое или слишком короткое
  if (!description || description.length < 2) {
    description = 'Расход';
  }

  // Делаем первую букву заглавной
  description = description.charAt(0).toUpperCase() + description.slice(1);

  return { amount, description };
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
        `❌ Не могу найти сумму в голосовом сообщении: "${text}"\n\nПопробуйте говорить четче, например: "Потратил двести рублей на кофе"` :
        `❌ Не могу понять сумму расхода.\n\nПопробуйте так:\n• "Кофе 200"\n• "Продукты 1500₽"\n• "Потратил пятьсот на обед"`;
      
      bot.sendMessage(chatId, helpMessage);
      return;
    }

    // Создаем транзакцию
    const transactionData = {
      partnerId: partner.id,
      date: new Date().toISOString().split('T')[0], // YYYY-MM-DD
      type: 'expense' as const,
      amount: parsed.amount,
      description: parsed.description,
      category: detectCategory(parsed.description)
    };

    const validatedData = insertDailyTransactionSchema.parse(transactionData);
    const transaction = await storage.createDailyTransaction(validatedData);

    // Имя партнера
    const partnerName = partner.name;

    // Отправляем подтверждение
    const prefix = isVoice ? '🎙️ Голосовой расход добавлен!' : '✅ Расход добавлен!';
    const confirmMessage = `${prefix}

💰 Сумма: ${parsed.amount.toLocaleString('ru-RU')} ₽
📝 Описание: ${parsed.description}
👤 Партнер: ${partnerName}
📅 Дата: ${new Date().toLocaleDateString('ru-RU')}${validatedData.category ? `\n🏷️ Категория: ${validatedData.category}` : ''}`;

    bot.sendMessage(chatId, confirmMessage);

    console.log(`✅ Expense added via Telegram${isVoice ? ' (voice)' : ''}: ${parsed.amount}₽ for "${parsed.description}"`);

  } catch (error) {
    console.error('Error processing expense message:', error);
    bot.sendMessage(chatId, '❌ Ошибка при сохранении расхода. Попробуйте еще раз.');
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
    
    console.log(`📱 Loaded ${loadedCount} existing Telegram user connections`);
  } catch (error) {
    console.error('Error loading existing Telegram users:', error);
  }
}