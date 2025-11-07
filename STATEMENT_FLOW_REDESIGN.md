# 📋 НОВЫЙ FLOW ЗАГРУЗКИ ВЫПИСОК

**Дата:** Nov 3, 2025, 11:07 AM  
**Цель:** Пошаговый процесс с AI категоризацией

---

## 🎯 Новый Flow (4 шага):

### Шаг 1: **Загрузка файла**
```
User: Выбирает CSV/PDF
      ↓
System: Сохраняет файл
        Статус: "uploaded"
      ↓
UI: Показывает в списке с кнопкой "Анализ"
```

### Шаг 2: **Анализ (AI)**
```
User: Нажимает "Анализ"
      ↓
System: Парсит файл
        AI предлагает категории
        Статус: "analyzed"
      ↓
UI: Показывает список транзакций с предложенными категориями
```

### Шаг 3: **Категоризация**
```
User: Видит список:
      ┌────────────────────────────────────────┐
      │ Кофе 35000 IDR                        │
      │ Категория: [Еда ▼] ✅                 │
      │ □ Запомнить для "Кофе"                │
      ├────────────────────────────────────────┤
      │ FLEX GYM 35000 IDR                    │
      │ Категория: [Здоровье ▼] ✅            │
      │ ☑ Запомнить для "FLEX GYM"            │
      ├────────────────────────────────────────┤
      │ Groceries 183400 IDR                  │
      │ Категория: [Еда ▼] ✅                 │
      │ ☑ Запомнить для "Groceries"           │
      └────────────────────────────────────────┘
      ↓
User: Меняет категории если нужно
      Включает "Запомнить" для повторяющихся
      ↓
User: Нажимает "Импортировать"
```

### Шаг 4: **Импорт**
```
System: Создаёт транзакции
        Сохраняет правила категоризации
        Статус: "completed"
      ↓
UI: Транзакции в Personal Budget
    Toast: "✅ Импортировано X транзакций"
```

---

## 🔧 Технические изменения:

### 1️⃣ Upload Endpoint (изменён)
```typescript
POST /api/statements/upload
→ Сохраняет файл
→ Статус: "uploaded"
→ НЕ обрабатывает автоматически
```

### 2️⃣ Analysis Endpoint (переделан)
```typescript
POST /api/statements/:id/process
→ Парсит файл
→ AI предлагает категории
→ Сохраняет parsedData в БД
→ Статус: "analyzed"
→ Возвращает: список транзакций + категории
```

### 3️⃣ Import Endpoint (новый)
```typescript
POST /api/statements/:id/import
Body: {
  transactions: [
    {
      id: "temp-1",
      category: "food",
      rememberRule: true
    },
    ...
  ]
}
→ Создаёт транзакции
→ Сохраняет правила
→ Статус: "completed"
```

### 4️⃣ Rules System (новый)
```typescript
Table: categorization_rules
- id
- userId
- merchantPattern  (например: "FLEX GYM")
- category
- confidence
- createdAt
```

---

## 📊 UI Changes:

### Statement List

**Статус: uploaded**
```
┌──────────────────────────────────────────┐
│ 📄 maybank_transactions_2025-09.csv     │
│                                          │
│ Размер: 45 KB                            │
│ Дата: 01/11/2025                         │
│                                          │
│ [🔍 Анализ]                              │
└──────────────────────────────────────────┘
```

**Статус: analyzed**
```
┌──────────────────────────────────────────┐
│ 📄 maybank_transactions_2025-09.csv     │
│                                          │
│ ✅ Найдено: 24 транзакции                │
│ Дата: 01/11/2025                         │
│                                          │
│ [📝 Категоризация]                       │
└──────────────────────────────────────────┘
```

**Статус: completed**
```
┌──────────────────────────────────────────┐
│ 📄 maybank_transactions_2025-09.csv     │
│                                          │
│ ✅ Импортировано: 24 транзакции          │
│ Дата: 01/11/2025                         │
│                                          │
│ [👁️ Просмотр]                            │
└──────────────────────────────────────────┘
```

---

### Categorization Screen (новый)

```
┌─────────────────────────────────────────────────────┐
│  Категоризация транзакций                           │
│  maybank_transactions_2025-09.csv                   │
│                                                     │
│  Найдено: 24 транзакции                             │
│  ──────────────────────────────────────────────────│
│                                                     │
│  🔄 Расходы (22)                                    │
│  ┌─────────────────────────────────────────────┐  │
│  │ 01/09 • IBS TRX PLN                         │  │
│  │ 3,000 IDR                                   │  │
│  │ Категория: [Коммунальные ▼] 95%            │  │
│  │ □ Запомнить для "IBS TRX"                   │  │
│  └─────────────────────────────────────────────┘  │
│                                                     │
│  ┌─────────────────────────────────────────────┐  │
│  │ 01/09 • FLEX GYM HO                         │  │
│  │ 35,000 IDR                                  │  │
│  │ Категория: [Здоровье ▼] 98%                │  │
│  │ ☑ Запомнить для "FLEX GYM"                  │  │
│  └─────────────────────────────────────────────┘  │
│                                                     │
│  ┌─────────────────────────────────────────────┐  │
│  │ 02/09 • MORIS GROCER                        │  │
│  │ 183,400 IDR                                 │  │
│  │ Категория: [Еда ▼] 92%                      │  │
│  │ ☑ Запомнить для "MORIS GROCER"              │  │
│  └─────────────────────────────────────────────┘  │
│                                                     │
│  💰 Доходы (2)                                      │
│  ┌─────────────────────────────────────────────┐  │
│  │ 01/09 • Salary                              │  │
│  │ 12,410,410 IDR                              │  │
│  │ Категория: [Зарплата ▼] 99%                │  │
│  │ ☑ Запомнить для "Salary"                    │  │
│  └─────────────────────────────────────────────┘  │
│                                                     │
│  [Отмена] [Импортировать 24 транзакции]            │
└─────────────────────────────────────────────────────┘
```

---

## 🤖 AI Категоризация:

### Логика предложения категорий:

1. **Проверить существующие правила**
   ```typescript
   const rule = await findRuleByMerchant(merchantName);
   if (rule) {
     suggestedCategory = rule.category;
     confidence = 0.99;
   }
   ```

2. **Использовать AI (Claude)**
   ```typescript
   const prompt = `
   Определи категорию для транзакции:
   - Описание: "${description}"
   - Сумма: ${amount} ${currency}
   - Тип: ${type}
   
   Категории: Еда, Транспорт, Коммунальные, Здоровье, 
              Развлечения, Одежда, Образование, Дом, Разное
   
   Ответь JSON: { "category": "...", "confidence": 0.0-1.0 }
   `;
   ```

3. **Fallback на ключевые слова**
   ```typescript
   const keywords = {
     'food': ['кофе', 'cafe', 'restaurant', 'grocer'],
     'transport': ['taxi', 'uber', 'fuel', 'parking'],
     'utilities': ['pln', 'electricity', 'water', 'internet'],
     'health': ['gym', 'hospital', 'pharmacy', 'doctor']
   };
   ```

---

## 💾 Система правил:

### Таблица: categorization_rules

```sql
CREATE TABLE categorization_rules (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  merchant_pattern TEXT NOT NULL,  -- "FLEX GYM", "MORIS GROCER"
  category TEXT NOT NULL,
  confidence DECIMAL(3,2) DEFAULT 0.99,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, merchant_pattern)
);
```

### Использование:

```typescript
// При импорте с rememberRule=true
if (transaction.rememberRule) {
  await createCategorizationRule({
    userId,
    merchantPattern: transaction.merchantName,
    category: transaction.category,
    confidence: 0.99
  });
}

// При следующем анализе
const rule = await findRule(userId, merchantName);
if (rule) {
  transaction.suggestedCategory = rule.category;
  transaction.confidence = rule.confidence;
}
```

---

## ✅ План реализации:

### Этап 1: Backend (в процессе)
- ✅ Убрать авто-обработку upload
- ✅ Переделать /process → возвращать транзакции
- ⏳ Создать /import endpoint
- ⏳ Создать categorization_rules таблицу
- ⏳ Добавить AI категоризацию

### Этап 2: Frontend
- ⏳ Добавить кнопку "Анализ"
- ⏳ Создать Categorization Screen
- ⏳ Добавить редактирование категорий
- ⏳ Добавить чекбоксы "Запомнить"
- ⏳ Кнопка "Импортировать"

### Этап 3: AI Integration
- ⏳ Anthropic API для категоризации
- ⏳ Fallback на keywords
- ⏳ Learning system (правила)

---

## 📝 Следующие шаги:

1. ✅ Откатить авто-процессинг
2. ✅ Изменить /process endpoint
3. ⏳ Создать /import endpoint
4. ⏳ Создать миграцию для categorization_rules
5. ⏳ Обновить frontend UI
6. ⏳ Добавить AI категоризацию

---

**Статус:** 🚧 В разработке  
**Следующий шаг:** Создать /import endpoint
