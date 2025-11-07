import Decimal from 'decimal.js';

/**
 * Currency exchange rates (базовая валюта: USD)
 * TODO: Переместить в database или внешний API для актуальных курсов
 */
export const EXCHANGE_RATES: Record<string, number> = {
  USD: 1,
  RUB: 0.011,  // 1 RUB = 0.011 USD
  IDR: 0.000064, // 1 IDR = 0.000064 USD
};

/**
 * Конвертирует сумму из одной валюты в другую
 */
export function convertCurrency(
  amount: number | string | Decimal,
  fromCurrency: string,
  toCurrency: string = 'USD'
): number {
  const amountDecimal = new Decimal(amount);
  
  // Если валюты одинаковые, возвращаем исходную сумму
  if (fromCurrency === toCurrency) {
    return amountDecimal.toNumber();
  }
  
  const fromRate = EXCHANGE_RATES[fromCurrency] || 1;
  const toRate = EXCHANGE_RATES[toCurrency] || 1;
  
  // Конвертируем: amount * (fromRate / toRate)
  const result = amountDecimal.mul(fromRate).div(toRate);
  
  return result.toDecimalPlaces(2).toNumber();
}

/**
 * Конвертирует сумму в USD (базовая валюта приложения)
 */
export function toUSD(amount: number | string | Decimal, currency: string): number {
  return convertCurrency(amount, currency, 'USD');
}

/**
 * Форматирует сумму с учетом валюты
 */
export function formatCurrency(amount: number | string, currency: string = 'USD'): string {
  const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
  
  const currencySymbols: Record<string, string> = {
    USD: '$',
    RUB: '₽',
    IDR: 'Rp',
  };
  
  const symbol = currencySymbols[currency] || currency;
  const formatted = new Decimal(numAmount).toFixed(2);
  
  return `${symbol}${formatted}`;
}

/**
 * Рассчитывает общий капитал пользователя (income - expenses)
 */
export function calculateCapital(data: {
  activeIncome?: string | number;
  passiveIncome?: string | number;
  investmentReturns?: string | number;
  basicExpenses?: string | number;
  personalExpenses?: string | number;
  investments?: string | number;
}): number {
  const income = new Decimal(data.activeIncome || 0)
    .add(data.passiveIncome || 0)
    .add(data.investmentReturns || 0);
  
  const expenses = new Decimal(data.basicExpenses || 0)
    .add(data.personalExpenses || 0)
    .add(data.investments || 0);
  
  return income.sub(expenses).toDecimalPlaces(2).toNumber();
}

/**
 * Рассчитывает процент использования бюджета
 */
export function calculateBudgetPercentage(spent: number | string, limit: number | string): number {
  const spentDecimal = new Decimal(spent);
  const limitDecimal = new Decimal(limit);
  
  if (limitDecimal.isZero()) {
    return 0;
  }
  
  return spentDecimal.div(limitDecimal).mul(100).toDecimalPlaces(2).toNumber();
}

/**
 * Рассчитывает прогресс достижения цели
 */
export function calculateGoalProgress(current: number | string, target: number | string): number {
  const currentDecimal = new Decimal(current);
  const targetDecimal = new Decimal(target);
  
  if (targetDecimal.isZero()) {
    return 0;
  }
  
  return currentDecimal.div(targetDecimal).mul(100).toDecimalPlaces(2).toNumber();
}

/**
 * Безопасное сложение денежных сумм (избегает проблем с floating point)
 */
export function addAmounts(...amounts: (number | string | Decimal)[]): number {
  return amounts
    .reduce((sum, amount) => sum.add(new Decimal(amount)), new Decimal(0))
    .toDecimalPlaces(2)
    .toNumber();
}

/**
 * Безопасное вычитание денежных сумм
 */
export function subtractAmounts(minuend: number | string | Decimal, ...subtrahends: (number | string | Decimal)[]): number {
  const result = subtrahends.reduce(
    (diff, amount) => diff.sub(new Decimal(amount)),
    new Decimal(minuend)
  );
  
  return result.toDecimalPlaces(2).toNumber();
}

/**
 * Рассчитывает среднее значение
 */
export function calculateAverage(amounts: (number | string)[]): number {
  if (amounts.length === 0) return 0;
  
  const sum = amounts.reduce((acc, amount) => acc.add(amount), new Decimal(0));
  return sum.div(amounts.length).toDecimalPlaces(2).toNumber();
}

/**
 * Валидирует, что сумма в допустимых пределах
 */
export function isValidAmount(amount: number | string): boolean {
  try {
    const decimal = new Decimal(amount);
    return decimal.isFinite() && decimal.gte(0) && decimal.lte(99999999.99);
  } catch {
    return false;
  }
}

/**
 * Рассчитывает exchange rate между двумя валютами
 */
export function getExchangeRate(fromCurrency: string, toCurrency: string): number {
  if (fromCurrency === toCurrency) return 1;
  
  const fromRate = EXCHANGE_RATES[fromCurrency] || 1;
  const toRate = EXCHANGE_RATES[toCurrency] || 1;
  
  return new Decimal(fromRate).div(toRate).toDecimalPlaces(4).toNumber();
}
