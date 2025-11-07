/**
 * Telegram Bot Configuration
 * 
 * Centralized configuration for expense parsing, categories, and currencies
 */

// Supported currencies
export enum Currency {
  USD = 'USD',
  RUB = 'RUB',
  IDR = 'IDR'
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

// Category detection keywords (Russian and English)
export const CATEGORY_KEYWORDS: Record<ExpenseCategory, string[]> = {
  [ExpenseCategory.FOOD]: [
    // Russian
    'кофе', 'чай', 'еда', 'обед', 'завтрак', 'ужин', 'продукты', 
    'магазин', 'ресторан', 'кафе', 'бар', 'пицца', 'бургер', 'суши',
    'перекус', 'столовая', 'фастфуд', 'макдональдс', 'кфс', 'бургер кинг',
    // English
    'coffee', 'tea', 'food', 'lunch', 'breakfast', 'dinner', 'groceries',
    'restaurant', 'cafe', 'pizza', 'burger', 'sushi', 'snack', 'meal'
  ],
  [ExpenseCategory.TRANSPORT]: [
    // Russian
    'такси', 'метро', 'автобус', 'трамвай', 'бензин', 'топливо', 'заправка',
    'парковка', 'uber', 'яндекс', 'bolt', 'билет', 'проезд',
    // English
    'taxi', 'metro', 'subway', 'bus', 'tram', 'gas', 'fuel', 'parking',
    'ticket', 'transport', 'ride'
  ],
  [ExpenseCategory.UTILITIES]: [
    // Russian
    'коммунальные', 'электричество', 'свет', 'вода', 'газ', 'отопление',
    'интернет', 'телефон', 'связь', 'жкх',
    // English
    'utilities', 'electricity', 'water', 'heating', 'internet', 'phone'
  ],
  [ExpenseCategory.ENTERTAINMENT]: [
    // Russian
    'кино', 'театр', 'концерт', 'развлечения', 'игра', 'подписка',
    'netflix', 'spotify', 'youtube', 'стриминг', 'парк', 'аттракцион',
    // English
    'cinema', 'movie', 'theater', 'concert', 'entertainment', 'game',
    'subscription', 'streaming', 'park'
  ],
  [ExpenseCategory.CLOTHING]: [
    // Russian
    'одежда', 'обувь', 'куртка', 'платье', 'брюки', 'рубашка', 'футболка',
    'кроссовки', 'ботинки', 'магазин одежды', 'зара', 'h&m',
    // English
    'clothes', 'clothing', 'shoes', 'jacket', 'dress', 'pants', 'shirt',
    't-shirt', 'sneakers', 'boots'
  ],
  [ExpenseCategory.HEALTH]: [
    // Russian
    'аптека', 'лекарство', 'врач', 'больница', 'поликлиника', 'анализы',
    'медицина', 'здоровье', 'витамины', 'таблетки',
    // English
    'pharmacy', 'medicine', 'doctor', 'hospital', 'health', 'vitamins',
    'pills', 'medical'
  ],
  [ExpenseCategory.EDUCATION]: [
    // Russian
    'курсы', 'обучение', 'книги', 'книга', 'учеба', 'образование', 'семинар',
    'тренинг', 'университет', 'школа',
    // English
    'course', 'courses', 'learning', 'books', 'book', 'education', 'seminar',
    'training', 'university', 'school'
  ],
  [ExpenseCategory.HOME]: [
    // Russian
    'мебель', 'ремонт', 'квартира', 'дом', 'уборка', 'техника',
    'посуда', 'декор', 'инструменты', 'хозтовары',
    // English
    'furniture', 'repair', 'apartment', 'home', 'cleaning', 'appliance',
    'dishes', 'decor', 'tools'
  ],
  [ExpenseCategory.BEAUTY]: [
    // Russian
    'салон', 'парикмахерская', 'стрижка', 'маникюр', 'косметика',
    'красота', 'спа', 'массаж', 'уход',
    // English
    'salon', 'haircut', 'manicure', 'cosmetics', 'beauty', 'spa', 'massage'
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
  // USD patterns (highest priority - most specific)
  { 
    regex: /\$(\d+(?:[.,]\d{1,2})?)/gi, 
    currency: Currency.USD,
    description: '$ followed by number' 
  },
  { 
    regex: /(\d+(?:[.,]\d{1,2})?)\$/gi, 
    currency: Currency.USD,
    description: 'Number followed by $' 
  },
  { 
    regex: /(\d+(?:[.,]\d{1,2})?) dollars?/gi, 
    currency: Currency.USD,
    description: 'Number followed by "dollars"' 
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
  
  // IDR patterns (Indonesian Rupiah - supports large numbers)
  { 
    regex: /(\d+(?:[.,]\d{1,2})?)\s*IDR/gi, 
    currency: Currency.IDR,
    description: 'Number followed by IDR' 
  },
  { 
    regex: /IDR\s*(\d+(?:[.,]\d{1,2})?)/gi, 
    currency: Currency.IDR,
    description: 'IDR followed by number' 
  },
  { 
    regex: /(\d+(?:[.,]\d{1,2})?)\s*Rp/gi, 
    currency: Currency.IDR,
    description: 'Number followed by Rp' 
  },
  { 
    regex: /Rp\s*(\d+(?:[.,]\d{1,2})?)/gi, 
    currency: Currency.IDR,
    description: 'Rp followed by number' 
  },
  { 
    regex: /(\d+(?:[.,]\d{1,2})?)\s*рупий/gi, 
    currency: Currency.IDR,
    description: 'Number followed by "рупий"' 
  },
  { 
    regex: /(\d+(?:[.,]\d{1,2})?)\s*индонезийских?\s+рупий/gi, 
    currency: Currency.IDR,
    description: 'Number followed by "индонезийских рупий"' 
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
    regex: /потратил\s+(\d+(?:[.,]\d{1,2})?)\$/gi, 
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
    regex: /за\s+(\d+(?:[.,]\d{1,2})?)\$/gi, 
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
  
  // Fallback: plain number (lowest priority - defaults to RUB)
  { 
    regex: /(\d+(?:[.,]\d{1,2})?)/gi, 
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
  /\busd\b/gi,
  /\bIDR\b/gi,
  /\bRp\b/gi,
  /\bрупий\b/gi,
  /\bиндонезийских?\s+рупий\b/gi
];

// Parsing limits for security
export const PARSING_LIMITS = {
  MAX_MESSAGE_LENGTH: 1000,
  MAX_AMOUNT: 100000000, // Increased to support IDR (Indonesian Rupiah uses large numbers)
  MIN_AMOUNT: 0,
  MIN_DESCRIPTION_LENGTH: 2,
  PARSING_TIMEOUT: 5000 // milliseconds
};
