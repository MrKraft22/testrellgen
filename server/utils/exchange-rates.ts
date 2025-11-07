import { logger } from '../logger.js';

// Кеш exchange rates (обновляется раз в день)
let cachedRates: Record<string, number> | null = null;
let lastUpdate: Date | null = null;

// Фиксированные курсы (fallback если API недоступно)
const FALLBACK_RATES: Record<string, number> = {
  'USD': 1,
  'IDR': 15600,    // 1 USD = 15,600 IDR
  'RUB': 90,       // 1 USD = 90 RUB
  'EUR': 0.92,     // 1 USD = 0.92 EUR
};

/**
 * Get exchange rate: How many units of currency = 1 USD
 * Example: IDR → 15600 means 15600 IDR = 1 USD
 */
export async function getExchangeRate(currency: string): Promise<number> {
  if (currency === 'USD') return 1;
  
  // Check cache (24 hour TTL)
  if (cachedRates && lastUpdate) {
    const hoursSinceUpdate = (Date.now() - lastUpdate.getTime()) / (1000 * 60 * 60);
    if (hoursSinceUpdate < 24 && cachedRates[currency]) {
      logger.debug(`Using cached exchange rate for ${currency}: ${cachedRates[currency]}`);
      return cachedRates[currency];
    }
  }
  
  // Try to fetch fresh rates
  try {
    const rates = await fetchExchangeRates();
    cachedRates = rates;
    lastUpdate = new Date();
    
    if (rates[currency]) {
      logger.info(`Fetched fresh exchange rate for ${currency}: ${rates[currency]}`);
      return rates[currency];
    }
  } catch (error: any) {
    logger.warn(`Failed to fetch exchange rates: ${error.message}`);
  }
  
  // Fallback to fixed rates
  if (FALLBACK_RATES[currency]) {
    logger.info(`Using fallback exchange rate for ${currency}: ${FALLBACK_RATES[currency]}`);
    return FALLBACK_RATES[currency];
  }
  
  logger.warn(`Unknown currency ${currency}, using rate 1`);
  return 1;
}

/**
 * Convert amount from source currency to USD
 */
export async function convertToUSD(
  amount: number,
  currency: string
): Promise<number> {
  if (currency === 'USD') return amount;
  
  const rate = await getExchangeRate(currency);
  return amount / rate;
}

/**
 * Fetch exchange rates from API
 */
async function fetchExchangeRates(): Promise<Record<string, number>> {
  // Use exchangerate-api.com (free tier: 1500 requests/month)
  const API_URL = 'https://api.exchangerate-api.com/v4/latest/USD';
  
  const response = await fetch(API_URL, {
    method: 'GET',
    headers: {
      'Accept': 'application/json'
    }
  });
  
  if (!response.ok) {
    throw new Error(`Exchange rate API returned ${response.status}`);
  }
  
  const data = await response.json();
  
  if (!data.rates) {
    throw new Error('Invalid response from exchange rate API');
  }
  
  logger.info('✅ Exchange rates fetched successfully', {
    currencies: Object.keys(data.rates).length
  });
  
  return data.rates;
}

/**
 * Get all cached rates
 */
export function getCachedRates(): Record<string, number> | null {
  return cachedRates;
}

/**
 * Clear cache (for testing)
 */
export function clearCache(): void {
  cachedRates = null;
  lastUpdate = null;
}
