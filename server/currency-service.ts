// Сервис конвертации валют для TogetherBudget
// Работает с ExchangeRate-API для получения актуальных курсов USD/RUB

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

/**
 * Получение курса USD/RUB из ExchangeRate-API с кэшированием
 */
async function fetchUsdRubRate(): Promise<number> {
  const cacheKey = 'USD_RUB';
  
  // Проверяем кэш
  const cached = exchangeRatesCache.get(cacheKey);
  if (cached && (Date.now() - cached.lastUpdated.getTime()) < CACHE_TTL) {
    console.log(`💰 Using cached USD/RUB rate: ${cached.rate}`);
    return cached.rate;
  }

  try {
    console.log('🔄 Fetching fresh USD/RUB exchange rate...');
    
    // Используем бесплатный API ExchangeRate-API
    const response = await fetch('https://api.exchangerate-api.com/v4/latest/USD', {
      headers: {
        'User-Agent': 'TogetherBudget/1.0'
      }
    });

    if (!response.ok) {
      throw new Error(`API response: ${response.status} ${response.statusText}`);
    }

    const data: ExchangeRateApiResponse = await response.json();
    
    if (!data.rates || !data.rates.RUB) {
      throw new Error('RUB rate not found in API response');
    }

    const rate = data.rates.RUB;
    
    // Сохраняем в кэш
    exchangeRatesCache.set(cacheKey, {
      rate,
      lastUpdated: new Date(),
      source: 'ExchangeRate-API'
    });

    console.log(`✅ Fresh USD/RUB rate fetched: ${rate}`);
    return rate;

  } catch (error) {
    console.error('❌ Failed to fetch exchange rate:', error);
    
    // Используем кэшированное значение, если есть
    if (cached) {
      console.log(`⚠️ Using stale cached rate: ${cached.rate} (age: ${Math.round((Date.now() - cached.lastUpdated.getTime()) / 1000 / 60)} minutes)`);
      return cached.rate;
    }
    
    // Последний fallback - используем резервный курс
    console.log(`⚠️ Using fallback USD/RUB rate: ${FALLBACK_USD_RUB_RATE}`);
    return FALLBACK_USD_RUB_RATE;
  }
}

/**
 * Конвертация рублей в доллары
 */
export async function convertRubToUsd(rubAmount: number): Promise<number> {
  if (rubAmount <= 0) return 0;
  
  const usdRubRate = await fetchUsdRubRate();
  const usdAmount = rubAmount / usdRubRate;
  
  // Округляем до 2 знаков после запятой
  return Math.round(usdAmount * 100) / 100;
}

/**
 * Конвертация долларов в рубли (для отображения)
 */
export async function convertUsdToRub(usdAmount: number): Promise<number> {
  if (usdAmount <= 0) return 0;
  
  const usdRubRate = await fetchUsdRubRate();
  const rubAmount = usdAmount * usdRubRate;
  
  // Округляем до 2 знаков после запятой
  return Math.round(rubAmount * 100) / 100;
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
        amount = parseFloat(amountStr.replace(',', '.'));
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