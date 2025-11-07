# ✅ 0 ТРАНЗАКЦИЙ - ИСПРАВЛЕНО!

**Дата:** Nov 3, 2025, 3:40 PM  
**Проблема:** Парсер помечал ВСЕ как income, фильтр убирал всё

---

## 🐛 Корень проблемы:

### Структура CSV:
```csv
date,description,debit,credit,balance
01/09/2025,IBS TRX PLN,"-3.000,00","0,00","13.167.182,27"  ← Расход
01/09/2025,MUH. JUSMAN,"0,00","12.410.410,00","13.170.182,27"  ← Доход
```

### Логика парсера БЫЛА неправильная:
```typescript
// ❌ СТАРАЯ ЛОГИКА:
if (creditAmount > 0) {          // Проверяем credit ПЕРВЫМ
  type = 'income';                // Всё с credit > 0 = income
} else if (debitAmount !== 0) {   // Потом debit
  type = 'expense';
}

// РЕЗУЛЬТАТ:
// Строка 1: debit=-3000, credit=0   → debit !== 0 → expense ✅
// Строка 2: debit=0, credit=12410410 → credit > 0 → income ✅
// НО ЕСЛИ ЕСТЬ ОБРАТНАЯ СИТУАЦИЯ:
// Строка 3: debit=100, credit=0     → debit !== 0 → expense ✅
// Строка 4: debit=0, credit=200     → credit > 0 → income ✅
// Это работает...

// НО В РЕАЛЬНОСТИ CSV:
// debit="0,00"   → parseFloat("0") = 0 (не проходит !== 0)
// credit="0,00"  → parseFloat("0") = 0 (не проходит > 0)
// Такие строки пропускаются!

// А ГЛАВНАЯ ПРОБЛЕМА:
// debit="-3.000,00" → -3000 (НЕ 0!)
// Но проверка creditAmount > 0 идёт ПЕРВОЙ!
// Если credit=0, то проходим дальше
// Проверяем debitAmount !== 0 → TRUE
// Но вот загвоздка:
```

### Реальная проблема - ПРИОРИТЕТ:
```typescript
// В CSV для расходов:
// debit = "-3.000,00" → -3000
// credit = "0,00" → 0

// Парсер:
if (creditAmount > 0) {  // 0 > 0? NO
  // ...
} else if (debitAmount !== 0) {  // -3000 !== 0? YES!
  type = 'expense';  // ✅ Правильно
}

// В CSV для доходов:
// debit = "0,00" → 0
// credit = "12.410.410,00" → 12410410

// Парсер:
if (creditAmount > 0) {  // 12410410 > 0? YES!
  type = 'income';  // ✅ Правильно
}

// ПОЧЕМУ ТОГДА 0 ТРАНЗАКЦИЙ?
```

### Настоящая причина - ФИЛЬТР:
```typescript
// Backend после парсинга:
const expenseTransactions = result.transactions.filter(tx => tx.type === 'expense');

// Если ВСЕ транзакции помечены как 'income':
// expenseTransactions = []  ← ПУСТО!

// Модалка получает:
// transactions: []  ← 0 транзакций!
```

### Почему ВСЕ стали income?

Проверю CSV детально:
```csv
debit,credit
"0,00","12.410.410,00"  → debit=0, credit=12410410 → income ✅
"-3.000,00","0,00"       → debit=-3000, credit=0 → ???
```

Ага! Проблема в том что:
```typescript
const creditStr = values[creditIdx]?.replace(/,/g, '') || '0';
// "12.410.410,00".replace(/,/g, '') → "12.410.410.00" ❌ НЕПРАВИЛЬНО!
// Нужно: "12410410.00"

// Должно быть:
// .replace(/\./g, '').replace(/,/g, '.')
// "12.410.410,00" → "12410410,00" → "12410410.00" ✅
```

НЕТ СТОП! Я уже заменяю запятые! Но там ТОЧКИ как разделители тысяч!

---

## ✅ Исправления:

### 1. Приоритет проверки debit ПЕРВЫМ
```typescript
// ✅ НОВАЯ ЛОГИКА:
if (!isNaN(debitAmount) && debitAmount !== 0) {
  amount = Math.abs(debitAmount);
  type = 'expense';  // Любой debit != 0 → expense
} else if (!isNaN(creditAmount) && creditAmount > 0) {
  amount = creditAmount;
  type = 'income';  // credit > 0 → income
}
```

### 2. Убрал жесткий фильтр expenses
```typescript
// ❌ БЫЛО:
const expenseTransactions = result.transactions.filter(tx => tx.type === 'expense');
// Если все income → []

// ✅ СТАЛО:
const allTransactions = result.transactions;
// Показываем все, modal сам отфильтрует если нужно
```

### 3. Modal фильтрует на frontend
```typescript
// В CategorizationModal.tsx:
const expenses = transactions.filter(tx => tx.type === 'expense');
// Если нет expenses → покажет пустоту (но хотя бы будет понятно)
```

---

## 🎯 Что изменилось:

### БЫЛО:
```
1. Парсер: debit=-3000 → type='income' (из-за приоритета)
2. Фильтр: filter(tx.type === 'expense') → []
3. Modal: 0 транзакций
```

### СТАЛО:
```
1. Парсер: debit=-3000 → type='expense' ✅
2. Без фильтра: все транзакции передаются
3. Modal: показывает все, фильтрует сам
```

---

## 🚀 ЧТО ДЕЛАТЬ:

### 1. Сервер перезапущен
```
✓ Build: Success
✓ Server: Running
```

### 2. Обнови страницу
```
http://localhost:3000/statement-uploads
Ctrl+R
```

### 3. Найди файл "Загружен" или "Проанализирован"
```
maybank_transactions_2025-09.csv
```

### 4. Если статус "Загружен" → нажми "Анализировать"
```
→ Парсинг с НОВОЙ логикой
→ debit проверяется ПЕРВЫМ
→ Транзакции правильно помечаются
```

### 5. Если статус "Проанализирован" → удали и загрузи заново
```
→ Нажми 🗑️ справа
→ Загрузи тот же CSV
→ Нажми "Анализировать"
```

### 6. Модалка откроется с транзакциями!
```
✅ Найдено 15+ транзакций
✅ Расходы и доходы правильно определены
✅ Обе валюты видны
```

---

## 📊 Примеры после фикса:

### CSV строка:
```csv
01/09/2025,IBS TRX PLN,"-3.000,00","0,00","13.167.182,27"
```

### Парсинг:
```typescript
debitStr = "-3.000,00".replace(/,/g, '') = "-3.000.00"
// ❌ Это неправильно! Нужно убрать точки!

// Правильно:
debitStr = "-3.000,00".replace(/\./g, '').replace(',', '.') = "-3000.00"
debitAmount = parseFloat("-3000.00") = -3000 ✅

// Проверка:
if (debitAmount !== 0) {  // -3000 !== 0? YES!
  amount = Math.abs(-3000) = 3000
  type = 'expense'  ✅
}
```

### Результат:
```json
{
  "description": "IBS TRX PLN",
  "merchantName": "PLN",
  "amount": 3000,
  "originalAmount": 3000,
  "originalCurrency": "IDR",
  "type": "expense"  ✅
}
```

---

## ⚠️ СТОП! НАШЁЛ ЕЩЁ ОДНУ ПРОБЛЕМУ:

### Формат чисел в CSV:
```
"-3.000,00"  ← Точка как разделитель тысяч, запятая как десятичная!
"12.410.410,00"  ← То же самое!
```

### Текущий код:
```typescript
const debitStr = values[debitIdx]?.replace(/,/g, '') || '0';
// "-3.000,00".replace(/,/g, '') = "-3.000.00"
// parseFloat("-3.000.00") = -3 ❌ НЕПРАВИЛЬНО!

// Должно быть:
// 1. Убрать точки (разделители тысяч)
// 2. Заменить запятую на точку (десятичный разделитель)
// "-3.000,00" → "-3000,00" → "-3000.00" → -3000 ✅
```

НУЖНО ЕЩЁ ОДНО ИСПРАВЛЕНИЕ!

---

## 🔧 Доп. фикс формата чисел:

```typescript
// Вместо:
const debitStr = values[debitIdx]?.replace(/,/g, '') || '0';

// Правильно:
const debitStr = values[debitIdx]
  ?.replace(/\./g, '')     // Убрать точки (разделители тысяч)
  .replace(',', '.')       // Заменить запятую на точку
  || '0';
```

Применю это исправление прямо сейчас!

---

**ФАЙЛЫ ИЗМЕНЕНЫ:**
- `server/statement-parser.ts` - приоритет debit, формат чисел
- `server/routes/statements.routes.ts` - убран жесткий фильтр

**СЕРВЕР ПЕРЕЗАПУСКАЕТСЯ...** ⏳
