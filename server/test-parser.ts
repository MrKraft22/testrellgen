/**
 * Тестовый скрипт для проверки функций парсинга Telegram бота
 * Запуск: tsx server/test-parser.ts
 */

import { parseExpenseMessage, detectCategory } from './telegram-parser.js';
import { PARSING_LIMITS } from './telegram-config.js';

// ANSI цвета для консоли
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  yellow: '\x1b[33m'
};

interface TestCase {
  input: string;
  expected: {
    amount?: number;
    currency?: string;
    description?: string;
    category?: string;
  };
  shouldPass: boolean;
}

// Тестовые случаи
const testCases: TestCase[] = [
  // Базовые тесты на рубли
  {
    input: "кофе 200",
    expected: { amount: 200, currency: "RUB", category: "Еда" },
    shouldPass: true
  },
  {
    input: "продукты 1500 рублей",
    expected: { amount: 1500, currency: "RUB", category: "Еда" },
    shouldPass: true
  },
  {
    input: "такси триста",
    expected: { amount: 300, currency: "RUB", category: "Транспорт" },
    shouldPass: true
  },
  
  // Тесты на доллары
  {
    input: "coffee $5",
    expected: { amount: 5, currency: "USD", category: "Еда" },
    shouldPass: true
  },
  {
    input: "lunch 15 dollars",
    expected: { amount: 15, currency: "USD", category: "Еда" },
    shouldPass: true
  },
  {
    input: "taxi $20",
    expected: { amount: 20, currency: "USD", category: "Транспорт" },
    shouldPass: true
  },
  
  // Тесты на написанные цифры
  {
    input: "обед триста рублей",
    expected: { amount: 300, currency: "RUB", category: "Еда" },
    shouldPass: true
  },
  {
    input: "метро пятьдесят",
    expected: { amount: 50, currency: "RUB", category: "Транспорт" },
    shouldPass: true
  },
  {
    input: "аптека полторы тысячи",
    expected: { amount: 1500, currency: "RUB", category: "Здоровье" },
    shouldPass: true
  },
  
  // Тесты на категории
  {
    input: "кофе 150",
    expected: { category: "Еда" },
    shouldPass: true
  },
  {
    input: "парикмахерская 800",
    expected: { category: "Красота" },
    shouldPass: true
  },
  {
    input: "книга 500",
    expected: { category: "Образование" },
    shouldPass: true
  },
  
  // Негативные тесты
  {
    input: "просто текст без цифр",
    expected: {},
    shouldPass: false
  },
  {
    input: "",
    expected: {},
    shouldPass: false
  }
];

// Счетчики результатов
let passed = 0;
let failed = 0;

console.log(`${colors.blue}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${colors.reset}\n`);
console.log(`${colors.blue}📊 ТЕСТИРОВАНИЕ УЛУЧШЕННОГО ПАРСЕРА TELEGRAM БОТА${colors.reset}\n`);
console.log(`${colors.blue}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${colors.reset}\n`);

// Тест лимитов парсинга
console.log(`${colors.yellow}🔧 Константы парсинга:${colors.reset}`);
console.log(`   MAX_AMOUNT: ${PARSING_LIMITS.MAX_AMOUNT}`);
console.log(`   MIN_DESCRIPTION_LENGTH: ${PARSING_LIMITS.MIN_DESCRIPTION_LENGTH}`);
console.log(`   MAX_MESSAGE_LENGTH: ${PARSING_LIMITS.MAX_MESSAGE_LENGTH}\n`);

// Запуск тестов
testCases.forEach((testCase, index) => {
  const result = parseExpenseMessage(testCase.input);
  
  let testPassed = true;
  const errors: string[] = [];
  
  if (testCase.shouldPass) {
    if (!result) {
      testPassed = false;
      errors.push("Парсинг не удался (результат null)");
    } else {
      // Проверка amount
      if (testCase.expected.amount !== undefined && result.amount !== testCase.expected.amount) {
        testPassed = false;
        errors.push(`Amount: ожидалось ${testCase.expected.amount}, получено ${result.amount}`);
      }
      
      // Проверка currency
      if (testCase.expected.currency !== undefined && result.currency !== testCase.expected.currency) {
        testPassed = false;
        errors.push(`Currency: ожидалось ${testCase.expected.currency}, получено ${result.currency}`);
      }
      
      // Проверка category
      if (testCase.expected.category !== undefined) {
        const category = detectCategory(result.description);
        if (category !== testCase.expected.category) {
          testPassed = false;
          errors.push(`Category: ожидалось ${testCase.expected.category}, получено ${category}`);
        }
      }
    }
  } else {
    // Негативный тест - должен провалиться
    if (result !== null) {
      testPassed = false;
      errors.push("Парсинг должен был провалиться, но прошел успешно");
    }
  }
  
  // Вывод результата
  const status = testPassed ? `${colors.green}✅ PASS${colors.reset}` : `${colors.red}❌ FAIL${colors.reset}`;
  console.log(`Test ${index + 1}: ${status}`);
  console.log(`   Input: "${testCase.input}"`);
  
  if (result) {
    console.log(`   Result: ${result.amount} ${result.currency} - "${result.description}" (${detectCategory(result.description)})`);
  } else {
    console.log(`   Result: null`);
  }
  
  if (errors.length > 0) {
    errors.forEach(error => console.log(`   ${colors.red}⚠️  ${error}${colors.reset}`));
  }
  
  console.log();
  
  if (testPassed) {
    passed++;
  } else {
    failed++;
  }
});

// Итоговая статистика
console.log(`${colors.blue}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${colors.reset}\n`);
console.log(`${colors.blue}📈 РЕЗУЛЬТАТЫ ТЕСТИРОВАНИЯ${colors.reset}\n`);
console.log(`${colors.green}✅ Успешно: ${passed}${colors.reset}`);
console.log(`${colors.red}❌ Провалено: ${failed}${colors.reset}`);
console.log(`Всего тестов: ${testCases.length}`);
console.log(`Процент успеха: ${((passed / testCases.length) * 100).toFixed(1)}%\n`);

if (failed === 0) {
  console.log(`${colors.green}🎉 ВСЕ ТЕСТЫ ПРОШЛИ УСПЕШНО!${colors.reset}\n`);
  process.exit(0);
} else {
  console.log(`${colors.red}⚠️  ЕСТЬ ОШИБКИ - ТРЕБУЕТСЯ ИСПРАВЛЕНИЕ${colors.reset}\n`);
  process.exit(1);
}
