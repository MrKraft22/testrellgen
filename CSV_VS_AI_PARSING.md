# 🤖 CSV vs AI Парсинг

**Вопрос:** "Там нейронка анализирует файл или как?"

---

## 📊 Как работает парсинг:

### 1. **CSV файлы** - БЕЗ нейронки! ⚡
```typescript
// В statement-parser.ts:
if (fileType === 'text/csv') {
  logger.info('Using simple CSV parser (no AI)');
  return await parseSimpleCSV(fileContent, startTime);
}
```

**Почему:**
- CSV = структурированные данные
- Нейронка не нужна
- Быстрее и дешевле
- Точнее (нет галлюцинаций AI)

**Как работает простой парсер:**
```typescript
1. Читает headers: date, description, debit, credit
2. Находит индексы колонок
3. Парсит каждую строку:
   - Извлекает дату
   - Читает description
   - Парсит debit/credit
   - Определяет тип (income/expense)
   - Извлекает merchant name (regex patterns)
```

---

### 2. **PDF файлы** - С нейронкой (Anthropic Claude)! 🧠
```typescript
if (fileType === 'application/pdf') {
  // Using Claude Sonnet 4.5 for PDF parsing
  const message = await anthropic.messages.create({
    model: 'claude-sonnet-4-5',
    max_tokens: 4096,
    messages: [{
      role: 'user',
      content: [
        { type: 'document', source: { ... } },
        { type: 'text', text: prompt }
      ]
    }]
  });
}
```

**Почему:**
- PDF = неструктурированные данные
- Может быть отсканированный документ
- Разные форматы у разных банков
- Нужен OCR + понимание контекста
- AI извлекает информацию

---

## 🔍 Текущая проблема:

### Ты загрузил CSV → Использует простой парсер → 0 транзакций

### Возможные причины:

**1. Формат CSV не соответствует ожиданиям**
```csv
# Ожидаемый формат:
date,description,debit,credit,balance

# Но может быть:
Date,Description,Debit (IDR),Credit (IDR),Balance
# ← Скобки в названии колонки!
```

**2. Разделитель не запятая**
```csv
# Может быть точка с запятой:
date;description;debit;credit

# Парсер ищет запятую:
lines[i].split(',')  ← Найдёт одну большую строку!
```

**3. Лишние строки сверху**
```csv
Bank Statement
Account: 123456789
Period: September 2025

date,description,debit,credit  ← Headers на строке 4!
# Парсер думает что headers на строке 1
```

---

## 🚀 Добавил debug логи:

Теперь можно увидеть что происходит:

```typescript
logger.info('CSV parsing started', {
  totalLines: lines.length,  // Сколько строк в файле
  headers: headers          // Какие нашли headers
});

logger.info('CSV column indexes', {
  dateIdx,    // Индекс колонки date
  debitIdx,   // Индекс колонки debit
  creditIdx,  // Индекс колонки credit
  // Если -1 → колонка НЕ найдена!
});

logger.info('CSV parsing completed', {
  totalParsed: transactions.length,  // Сколько распарсили
  expenses: ...,  // Сколько расходов
  income: ...     // Сколько доходов
});
```

---

## 📋 Что делать СЕЙЧАС:

### 1. **Перезапусти анализ**
```
1. Обнови страницу (Ctrl+R)
2. Удали файл (кнопка 🗑️)
3. Загрузи CSV заново
4. Нажми "Анализировать"
```

### 2. **Смотри логи в терминале**
```
Ищи строки:
✅ CSV parsing started
✅ CSV column indexes  ← Проверь что все !== -1
✅ CSV parsing completed  ← Сколько транзакций?
```

### 3. **Пришли логи сюда**
```
Скопируй из терминала:
[INFO] CSV parsing started { totalLines: ..., headers: [...] }
[INFO] CSV column indexes { dateIdx: ..., debitIdx: ... }
[INFO] CSV parsing completed { totalParsed: ... }
```

---

## 🎯 Ответы на вопросы:

### Q: Там нейронка анализирует файл?
**A:** Для CSV - НЕТ! Только для PDF.

### Q: Почему тогда 0 транзакций?
**A:** Проблема в простом парсере - он не может найти колонки или разобрать строки.

### Q: Можно ли использовать AI для CSV?
**A:** Можно, но не нужно. CSV = структурированные данные, простой парсер точнее и быстрее.

### Q: Как понять что не так с CSV?
**A:** Смотри логи после анализа - там будет видно что парсер нашёл (или не нашёл).

---

## 🔧 Следующие шаги:

### Вариант 1: Проверить CSV формат
```bash
# Открой CSV в текстовом редакторе
# Проверь:
- Первая строка = headers
- Разделитель = запятая (не точка с запятой)
- Есть колонки: date, description, debit, credit
```

### Вариант 2: Адаптировать парсер
```typescript
// Если разделитель другой:
const lines = content.split('\n');
const values = lines[i].split(';');  // Вместо ','

// Если headers с пробелами:
h.includes('debit (idr)')  // Вместо 'debit'
```

### Вариант 3: Использовать AI для CSV (опция)
```typescript
// Можно добавить флаг:
if (fileType === 'text/csv' && useAIForCSV) {
  return await parseWithAI(fileContent);
}
```

---

## ✅ КРАТКИЙ ОТВЕТ:

**Для CSV:**
- ❌ Нейронка НЕ используется
- ✅ Простой парсер (быстро, точно, бесплатно)
- 🐛 Проблема: парсер не понимает твой формат CSV

**Для PDF:**
- ✅ Anthropic Claude Sonnet 4.5
- 🧠 AI OCR + извлечение данных
- 💰 Стоит ~$3 за 1M tokens

---

**СЕЙЧАС:**
1. Перезапусти анализ
2. Смотри логи в терминале
3. Пришли результат сюда

**Логи покажут что именно не так с CSV!** 🔍
