/**
 * Telegram Bot Configuration
 * 
 * Centralized configuration for expense parsing, categories, and currencies
 */

// Supported currencies
export enum Currency {
  USD = 'USD',
  RUB = 'RUB'
}

// Expense categories
export enum ExpenseCategory {
  FOOD = 'Еда',
  TRANSPORT = 'Транспорт',
  UTILITIES = 'Коммунальные',
  ENTERTAINMENT = 'Развлечения',
  CLOTHING = 'Одежда',
  HEALTH = 'Здоровье',
  EDUCATION = 'Образование',
  HOME = 'Дом',
  BEAUTY = 'Красота',
  OTHER = 'Разное'
}

// Category detection keywords
export const CATEGORY_KEYWORDS: Record<ExpenseCategory, string[]> = {
  [ExpenseCategory.FOOD]: [
    'кофе', 'чай', 'еда', 'обед', 'завтрак', 'ужин', 'продукты', 
    'магазин', 'ресторан', 'кафе', 'бар', 'пицца', 'бургер', 'суши',
    'перекус', 'столовая', 'фастфуд', 'макдональдс', 'кфс', 'бургер кинг'
  ],
  [ExpenseCategory.TRANSPORT]: [
    'такси', 'метро', 'автобус', 'трамвай', 'бензин', 'топливо', 'заправка',
    'парковка', 'uber', 'яндекс', 'bolt', 'билет', 'проезд'
  ],
  [ExpenseCategory.UTILITIES]: [
    'коммунальные', 'электричество', 'свет', 'вода', 'газ', 'отопление',
    'интернет', 'телефон', 'связь', 'жкх'
  ],
  [ExpenseCategory.ENTERTAINMENT]: [
    'кино', 'театр', 'концерт', 'развлечения', 'игра', 'подписка',
    'netflix', 'spotify', 'youtube', 'стриминг', 'парк', 'аттракцион'
  ],
  [ExpenseCategory.CLOTHING]: [
    'одежда', 'обувь', 'куртка', 'платье', 'брюки', 'рубашка', 'футболка',
    'кроссовки', 'ботинки', 'магазин одежды', 'зара', 'h&m'
  ],
  [ExpenseCategory.HEALTH]: [
    'аптека', 'лекарство', 'врач', 'больница', 'поликлиника', 'анализы',
    'медицина', 'здоровье', 'витамины', 'таблетки'
  ],
  [ExpenseCategory.EDUCATION]: [
    'курсы', 'обучение', 'книги', 'учеба', 'образование', 'семинар',
    'тренинг', 'университет', 'школа'
  ],
  [ExpenseCategory.HOME]: [
    'мебель', 'ремонт', 'квартира', 'дом', 'уборка', 'техника',
    'посуда', 'декор', 'инструменты', 'хозтовары'
  ],
  [ExpenseCategory.BEAUTY]: [
    'салон', 'парикмахерская', 'стрижка', 'маникюр', 'косметика',
    'красота', 'спа', 'массаж', 'уход'
  ],
  [ExpenseCategory.OTHER]: []
};

// Currency patterns for parsing
export interface CurrencyPattern {
  regex: RegExp;
  currency: Currency;
  description: string;
}

export const CURRENCY_PATTERNS: CurrencyPattern[] = [
  // USD patterns
  { 
    regex: /(\d+(?:[.,]\d{1,2})?)\\\$/gi, 
    currency: Currency.USD,
    description: 'Number followed by $' 
  },
  { 
    regex: /\\\$(\d+(?:[.,]\d{1,2})?)/gi, 
    currency: Currency.USD,
    description: '$ followed by number' 
  },
  { 
    regex: /(\d+(?:[.,]\d{1,2})?) долларов?/gi, 
    currency: Currency.USD,
    description: 'Number followed by "долларов"' 
  },
  { 
    regex: /(\d+(?:[.,]\d{1,2})?) долл\.?/gi, 
    currency: Currency.USD,
    description: 'Number followed by "долл"' 
  },
  { 
    regex: /(\d+(?:[.,]\d{1,2})?) usd/gi, 
    currency: Currency.USD,
    description: 'Number followed by "usd"' 
  },
  
  // RUB patterns
  { 
    regex: /(\d+(?:[.,]\d{1,2})?)₽/gi, 
    currency: Currency.RUB,
    description: 'Number followed by ₽' 
  },
  { 
    regex: /(\d+(?:[.,]\d{1,2})?) рублей?/gi, 
    currency: Currency.RUB,
    description: 'Number followed by "рублей"' 
  },
  { 
    regex: /(\d+(?:[.,]\d{1,2})?) руб\.?/gi, 
    currency: Currency.RUB,
    description: 'Number followed by "руб"' 
  },
  
  // Contextual patterns
  { 
    regex: /потратил\s+(\d+(?:[.,]\d{1,2})?)\\\$/gi, 
    currency: Currency.USD,
    description: '"потратил" followed by number and $' 
  },
  { 
    regex: /потратил\s+(\d+(?:[.,]\d{1,2})?) долларов?/gi, 
    currency: Currency.USD,
    description: '"потратил" followed by number and "долларов"' 
  },
  { 
    regex: /потратил\s+(\d+(?:[.,]\d{1,2})?)₽/gi, 
    currency: Currency.RUB,
    description: '"потратил" followed by number and ₽' 
  },
  { 
    regex: /потратил\s+(\d+(?:[.,]\d{1,2})?) рублей?/gi, 
    currency: Currency.RUB,
    description: '"потратил" followed by number and "рублей"' 
  },
  { 
    regex: /за\s+(\d+(?:[.,]\d{1,2})?)\\\$/gi, 
    currency: Currency.USD,
    description: '"за" followed by number and $' 
  },
  { 
    regex: /за\s+(\d+(?:[.,]\d{1,2})?) долларов?/gi, 
    currency: Currency.USD,
    description: '"за" followed by number and "долларов"' 
  },
  { 
    regex: /за\s+(\d+(?:[.,]\d{1,2})?)₽/gi, 
    currency: Currency.RUB,
    description: '"за" followed by number and ₽' 
  },
  { 
    regex: /за\s+(\d+(?:[.,]\d{1,2})?) рублей?/gi, 
    currency: Currency.RUB,
    description: '"за" followed by number and "рублей"' 
  },
  
  // Fallback: plain number (defaults to RUB)
  { 
    regex: /^(\d+(?:[.,]\d{1,2})?)$/gi, 
    currency: Currency.RUB,
    description: 'Plain number (defaults to RUB)' 
  }
];

// Currency symbols to remove from description
export const CURRENCY_SYMBOLS_TO_REMOVE = [
  '₽',
  '\\$',
  /\bруб\.?\b/gi,
  /\bрублей?\b/gi,
  /\bр\.?\b/gi,
  /\bдолларов?\b/gi,
  /\bдолл\.?\b/gi,
  /\busd\b/gi
];

// Parsing limits for security
export const PARSING_LIMITS = {
  MAX_MESSAGE_LENGTH: 1000,
  MAX_AMOUNT: 1000000,
  MIN_AMOUNT: 0,
  MIN_DESCRIPTION_LENGTH: 2,
  PARSING_TIMEOUT: 5000 // milliseconds
};
