// Сервис конвертации валют для TogetherBudget
// Работает с ExchangeRate-API для получения актуальных курсов USD/RUB

import { Decimal } from 'decimal.js';

// Интерфейс для курса валют
interface ExchangeRate {
  rate: number;
  lastUpdated: Date;
  source: string;
}

interface ExchangeRateApiResponse {
  base: string;
  date: string;
  rates: {
    [key: string]: number;
  };
}

// Кэш курсов валют в памяти
const exchangeRatesCache = new Map<string, ExchangeRate>();

// Таймауты для обновления курсов (1 час)
const CACHE_TTL = 60 * 60 * 1000; // 1 час в миллисекундах
const FALLBACK_USD_RUB_RATE = 83.75; // Резервный курс на случай недоступности API
const FALLBACK_USD_IDR_RATE = 16700; // Резервный курс IDR на случай недоступности API

// Настройки для retry логики
const MAX_RETRY_ATTEMPTS = 3;
const INITIAL_RETRY_DELAY = 1000; // 1 секунда
const TIMEOUT_MS = 10000; // 10 секунд timeout для запросов

// Backup API providers для повышения надежности (RUB)
const API_PROVIDERS_RUB = [
  {
    name: 'ExchangeRate-API',
    url: 'https://api.exchangerate-api.com/v4/latest/USD',
    parseRate: (data: any) => data.rates?.RUB
  },
  {
    name: 'Fixer.io (free tier)',
    url: 'https://api.fixer.io/latest?base=USD&symbols=RUB',
    parseRate: (data: any) => data.rates?.RUB
  },
  {
    name: 'CurrencyLayer (backup)',
    url: 'https://api.currencylayer.com/live?access_key=free&currencies=RUB&source=USD&format=1',
    parseRate: (data: any) => data.quotes?.USDRUB
  }
];

// API providers для IDR
const API_PROVIDERS_IDR = [
  {
    name: 'ExchangeRate-API',
    url: 'https://api.exchangerate-api.com/v4/latest/USD',
    parseRate: (data: any) => data.rates?.IDR
  },
  {
    name: 'Fixer.io (free tier)',
    url: 'https://api.fixer.io/latest?base=USD&symbols=IDR',
    parseRate: (data: any) => data.rates?.IDR
  },
  {
    name: 'CurrencyLayer (backup)',
    url: 'https://api.currencylayer.com/live?access_key=free&currencies=IDR&source=USD&format=1',
    parseRate: (data: any) => data.quotes?.USDIDR
  }
];

/**
 * Утилита для создания timeout-обертки для fetch
 */
function fetchWithTimeout(url: string, options: RequestInit = {}, timeout: number = TIMEOUT_MS): Promise<Response> {
  return Promise.race([
    fetch(url, options),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Request timeout')), timeout)
    )
  ]);
}

/**
 * Exponential backoff delay
 */
function getRetryDelay(attempt: number): number {
  return INITIAL_RETRY_DELAY * Math.pow(2, attempt - 1);
}

/**
 * Попытка получить курс от одного API provider с retry логикой
 */
async function fetchRateFromProvider(provider: typeof API_PROVIDERS_RUB[0], attempt: number = 1): Promise<number> {
  try {
    console.log(`🔄 Trying ${provider.name} (attempt ${attempt}/${MAX_RETRY_ATTEMPTS})`);
    
    const response = await fetchWithTimeout(provider.url, {
      headers: {
        'User-Agent': 'TogetherBudget/1.0',
        'Accept': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(`${provider.name} API response: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const rate = provider.parseRate(data);
    
    if (!rate || typeof rate !== 'number' || rate <= 0) {
      throw new Error(`Invalid rate from ${provider.name}: ${rate}`);
    }

    console.log(`✅ Successfully fetched rate from ${provider.name}: ${rate}`);
    return rate;

  } catch (error) {
    console.warn(`⚠️ ${provider.name} failed (attempt ${attempt}):`, error instanceof Error ? error.message : error);
    
    if (attempt < MAX_RETRY_ATTEMPTS) {
      const delay = getRetryDelay(attempt);
      console.log(`🔄 Retrying ${provider.name} in ${delay}ms...`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return fetchRateFromProvider(provider, attempt + 1);
    }
    
    throw error;
  }
}

/**
 * Получение курса USD/RUB с улучшенной обработкой ошибок и fallback API
 */
async function fetchUsdRubRate(): Promise<number> {
  const cacheKey = 'USD_RUB';
  
  // Проверяем кэш
  const cached = exchangeRatesCache.get(cacheKey);
  if (cached && (Date.now() - cached.lastUpdated.getTime()) < CACHE_TTL) {
    console.log(`💰 Using cached USD/RUB rate: ${cached.rate} (age: ${Math.round((Date.now() - cached.lastUpdated.getTime()) / 1000 / 60)} minutes)`);
    return cached.rate;
  }

  console.log('🔄 Fetching fresh USD/RUB exchange rate...');
  
  // Пробуем каждый API provider по очереди
  for (const provider of API_PROVIDERS_RUB) {
    try {
      const rate = await fetchRateFromProvider(provider);
      
      // Валидируем полученный курс (проверяем на разумность)
      if (rate < 50 || rate > 150) {
        console.warn(`⚠️ Suspicious rate from ${provider.name}: ${rate}. Expected range 50-150.`);
        continue;
      }
      
      // Сохраняем в кэш
      exchangeRatesCache.set(cacheKey, {
        rate,
        lastUpdated: new Date(),
        source: provider.name
      });

      console.log(`✅ Fresh USD/RUB rate cached: ${rate} (source: ${provider.name})`);
      return rate;

    } catch (error) {
      console.error(`❌ ${provider.name} completely failed:`, error instanceof Error ? error.message : error);
      // Продолжаем к следующему provider
    }
  }

  // Все API провайдеры не сработали
  console.error('❌ All exchange rate providers failed');
  
  // Используем кэшированное значение, если есть (даже если устаревшее)
  if (cached) {
    const ageMinutes = Math.round((Date.now() - cached.lastUpdated.getTime()) / 1000 / 60);
    console.log(`⚠️ Using stale cached rate: ${cached.rate} (age: ${ageMinutes} minutes, source: ${cached.source})`);
    return cached.rate;
  }
  
  // Последний fallback - используем резервный курс
  console.log(`⚠️ Using hardcoded fallback USD/RUB rate: ${FALLBACK_USD_RUB_RATE}`);
  
  // Сохраняем fallback в кэш, чтобы не делать множественные запросы
  exchangeRatesCache.set(cacheKey, {
    rate: FALLBACK_USD_RUB_RATE,
    lastUpdated: new Date(),
    source: 'Hardcoded Fallback'
  });
  
  return FALLBACK_USD_RUB_RATE;
}

/**
 * Конвертация рублей в доллары
 */
export async function convertRubToUsd(rubAmount: number): Promise<number> {
  if (rubAmount <= 0) return 0;
  
  const usdRubRate = await fetchUsdRubRate();
  
  // ✅ ИСПРАВЛЕНО: Используем Decimal.js для точных финансовых расчетов
  const rubAmountDecimal = new Decimal(rubAmount);
  const usdRubRateDecimal = new Decimal(usdRubRate);
  const usdAmountDecimal = rubAmountDecimal.dividedBy(usdRubRateDecimal);
  
  // Округляем до 2 знаков после запятой без потери точности
  return usdAmountDecimal.toDecimalPlaces(2).toNumber();
}

/**
 * Конвертация долларов в рубли (для отображения)
 */
export async function convertUsdToRub(usdAmount: number): Promise<number> {
  if (usdAmount <= 0) return 0;
  
  const usdRubRate = await fetchUsdRubRate();
  
  // ✅ ИСПРАВЛЕНО: Используем Decimal.js для точных финансовых расчетов
  const usdAmountDecimal = new Decimal(usdAmount);
  const usdRubRateDecimal = new Decimal(usdRubRate);
  const rubAmountDecimal = usdAmountDecimal.times(usdRubRateDecimal);
  
  // Округляем до 2 знаков после запятой без потери точности
  return rubAmountDecimal.toDecimalPlaces(2).toNumber();
}

/**
 * Получение курса USD/IDR с улучшенной обработкой ошибок и fallback API
 */
async function fetchUsdIdrRate(): Promise<number> {
  const cacheKey = 'USD_IDR';
  
  // Проверяем кэш
  const cached = exchangeRatesCache.get(cacheKey);
  if (cached && (Date.now() - cached.lastUpdated.getTime()) < CACHE_TTL) {
    console.log(`💰 Using cached USD/IDR rate: ${cached.rate} (age: ${Math.round((Date.now() - cached.lastUpdated.getTime()) / 1000 / 60)} minutes)`);
    return cached.rate;
  }

  console.log('🔄 Fetching fresh USD/IDR exchange rate...');
  
  // Пробуем каждый API provider по очереди
  for (const provider of API_PROVIDERS_IDR) {
    try {
      const rate = await fetchRateFromProvider(provider);
      
      // Валидируем полученный курс (проверяем на разумность для IDR)
      if (rate < 10000 || rate > 25000) {
        console.warn(`⚠️ Suspicious rate from ${provider.name}: ${rate}. Expected range 10000-25000.`);
        continue;
      }
      
      // Сохраняем в кэш
      exchangeRatesCache.set(cacheKey, {
        rate,
        lastUpdated: new Date(),
        source: provider.name
      });

      console.log(`✅ Fresh USD/IDR rate cached: ${rate} (source: ${provider.name})`);
      return rate;

    } catch (error) {
      console.error(`❌ ${provider.name} completely failed:`, error instanceof Error ? error.message : error);
      // Продолжаем к следующему provider
    }
  }

  // Все API провайдеры не сработали
  console.error('❌ All IDR exchange rate providers failed');
  
  // Используем кэшированное значение, если есть (даже если устаревшее)
  if (cached) {
    const ageMinutes = Math.round((Date.now() - cached.lastUpdated.getTime()) / 1000 / 60);
    console.log(`⚠️ Using stale cached IDR rate: ${cached.rate} (age: ${ageMinutes} minutes, source: ${cached.source})`);
    return cached.rate;
  }
  
  // Последний fallback - используем резервный курс
  console.log(`⚠️ Using hardcoded fallback USD/IDR rate: ${FALLBACK_USD_IDR_RATE}`);
  
  // Сохраняем fallback в кэш, чтобы не делать множественные запросы
  exchangeRatesCache.set(cacheKey, {
    rate: FALLBACK_USD_IDR_RATE,
    lastUpdated: new Date(),
    source: 'Hardcoded Fallback'
  });
  
  return FALLBACK_USD_IDR_RATE;
}

/**
 * Конвертация рупий в доллары
 */
export async function convertIdrToUsd(idrAmount: number): Promise<number> {
  if (idrAmount <= 0) return 0;
  
  const usdIdrRate = await fetchUsdIdrRate();
  
  // ✅ Используем Decimal.js для точных финансовых расчетов
  const idrAmountDecimal = new Decimal(idrAmount);
  const usdIdrRateDecimal = new Decimal(usdIdrRate);
  const usdAmountDecimal = idrAmountDecimal.dividedBy(usdIdrRateDecimal);
  
  // Округляем до 2 знаков после запятой без потери точности
  return usdAmountDecimal.toDecimalPlaces(2).toNumber();
}

/**
 * Конвертация долларов в рупии (для отображения)
 */
export async function convertUsdToIdr(usdAmount: number): Promise<number> {
  if (usdAmount <= 0) return 0;
  
  const usdIdrRate = await fetchUsdIdrRate();
  
  // ✅ Используем Decimal.js для точных финансовых расчетов
  const usdAmountDecimal = new Decimal(usdAmount);
  const usdIdrRateDecimal = new Decimal(usdIdrRate);
  const idrAmountDecimal = usdAmountDecimal.times(usdIdrRateDecimal);
  
  // Округляем до 2 знаков после запятой без потери точности
  return idrAmountDecimal.toDecimalPlaces(2).toNumber();
}

/**
 * Определение валюты из текста пользователя
 */
export function detectCurrency(text: string): 'USD' | 'RUB' {
  const lowerText = text.toLowerCase();
  
  // Паттерны для рублей
  const rubPatterns = [
    /₽/,
    /руб\.?/,
    /рубл/,
    /рупи/,
    /р\./
  ];
  
  // Паттерны для долларов  
  const usdPatterns = [
    /\$/,
    /долл/,
    /usd/,
    /dollar/
  ];
  
  // Проверяем доллары первыми (более приоритетные)
  for (const pattern of usdPatterns) {
    if (pattern.test(lowerText)) {
      return 'USD';
    }
  }
  
  // Проверяем рубли
  for (const pattern of rubPatterns) {
    if (pattern.test(lowerText)) {
      return 'RUB';
    }
  }
  
  // По умолчанию - доллары (новый стандарт)
  return 'USD';
}

/**
 * Получение информации о текущем курсе
 */
export async function getExchangeRateInfo(): Promise<{
  rate: number;
  lastUpdated: Date;
  source: string;
  isCached: boolean;
}> {
  const cached = exchangeRatesCache.get('USD_RUB');
  const isCached = cached && (Date.now() - cached.lastUpdated.getTime()) < CACHE_TTL;
  
  let currentRate: number;
  let lastUpdated: Date;
  let source: string;
  
  if (isCached && cached) {
    currentRate = cached.rate;
    lastUpdated = cached.lastUpdated;
    source = cached.source;
  } else {
    // Принудительно обновляем курс
    currentRate = await fetchUsdRubRate();
    const fresh = exchangeRatesCache.get('USD_RUB');
    lastUpdated = fresh?.lastUpdated || new Date();
    source = fresh?.source || 'Fallback';
  }
  
  return {
    rate: currentRate,
    lastUpdated,
    source,
    isCached: !!isCached
  };
}

/**
 * Очистка кэша курсов (для принудительного обновления)
 */
export function clearExchangeRateCache(): void {
  exchangeRatesCache.clear();
  console.log('🗑️ Exchange rate cache cleared');
}

/**
 * Парсинг суммы и валюты из текста
 */
export function parseAmountWithCurrency(text: string): {
  amount: number;
  currency: 'USD' | 'RUB';
  description: string;
} | null {
  const cleanText = text.trim();
  
  // Определяем валюту
  const currency = detectCurrency(cleanText);
  
  // Паттерны для поиска сумм (обновленные для двух валют)
  const patterns = [
    // Цифры с символами валюты: "200₽", "1500 рублей", "50$", "100 долларов"
    /(\d+(?:[.,]\d+)?)\s*(?:₽|руб\.?|рублей?|р\.?|\$|долл\.?|долларов?|usd)/gi,
    // "потратил/заплатил/купил X"
    /(?:потратил[а]?|заплатил[а]?|купил[а]?)\s+(\d+(?:[.,]\d+)?)/gi,
    // "за X" или "X за"
    /за\s+(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s+за/gi,
    // Просто числа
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
      const amountStr = match[1] || match[2];
      if (amountStr) {
        // ✅ ИСПРАВЛЕНО: Используем Decimal.js для точного парсинга финансовых сумм
        const amountDecimal = new Decimal(amountStr.replace(',', '.'));
        amount = amountDecimal.toNumber();
        matchedPattern = match[0];
        break;
      }
    }
  }

  if (!amount || amount <= 0) {
    return null;
  }

  // Очищаем описание от найденной суммы и валютных символов
  description = cleanText
    .replace(matchedPattern, '')
    .replace(/₽|руб\.?|рублей?|р\.?|\$|долл\.?|долларов?|usd/gi, '')
    .replace(/^(потратил[а]?|заплатил[а]?|купил[а]?|потратил|за|на)\s+/gi, '')
    .replace(/\s+(потратил[а]?|заплатил[а]?|купил[а]?|потрачено)$/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Если описание пустое
  if (!description || description.length < 2) {
    description = 'Расход';
  }

  // Делаем первую букву заглавной
  description = description.charAt(0).toUpperCase() + description.slice(1);

  return { amount, currency, description };
}