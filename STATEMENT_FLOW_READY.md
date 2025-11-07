# ✅ НОВЫЙ FLOW ВЫПИСОК - BACKEND ГОТОВ!

**Дата:** Nov 3, 2025, 11:10 AM  
**Статус:** Backend реализован, Frontend нужен

---

## ✅ Что готово (Backend):

### 1️⃣ POST /api/statements/upload
```
✅ Загружает файл (CSV/PDF)
✅ Сохраняет на диск
✅ Статус: "uploaded"
✅ НЕ обрабатывает автоматически
```

### 2️⃣ POST /api/statements/:id/process
```
✅ Парсит файл
✅ Извлекает транзакции
✅ Предлагает категории (базово)
✅ Сохраняет в parsedData
✅ Статус: "analyzed"
✅ Возвращает: список транзакций + метаданные
```

### 3️⃣ POST /api/statements/:id/import
```
✅ Принимает выбранные категории
✅ Создаёт транзакции в БД
✅ Сохраняет правила (TODO: таблица)
✅ Статус: "completed"
✅ Возвращает: количество импортированных
```

### 4️⃣ GET /api/statements
```
✅ Список всех выписок
✅ Показывает статус: uploaded/analyzed/completed
```

---

## 🎯 Новый Flow (реализован):

```
┌─────────────┐
│  1. Upload  │  → POST /upload
│  (сохранить)│     Статус: "uploaded"
└──────┬──────┘
       │
       ↓ [User нажимает "Анализ"]
       │
┌──────┴──────┐
│  2. Analyze │  → POST /:id/process
│  (парсить)  │     Статус: "analyzed"
└──────┬──────┘     Возвращает: транзакции + категории
       │
       ↓ [User выбирает категории]
       │
┌──────┴──────┐
│  3. Import  │  → POST /:id/import
│  (создать)  │     Статус: "completed"
└─────────────┘     Транзакции в БД
```

---

## 📊 Response Formats:

### Upload Response:
```json
{
  "statement": {
    "id": 123,
    "fileName": "maybank_2025-09.csv",
    "status": "uploaded",
    "fileSize": 45000,
    ...
  },
  "message": "Файл успешно загружен. Нажмите \"Анализ\" для обработки."
}
```

### Analyze Response:
```json
{
  "success": true,
  "statement": {
    "id": 123,
    "status": "analyzed"
  },
  "transactions": [
    {
      "id": "temp-0",
      "date": "2025-09-01T00:00:00.000Z",
      "description": "IBS TRX PLN",
      "merchantName": "IBS TRX PLN",
      "amount": 3000,
      "currency": "IDR",
      "type": "expense",
      "suggestedCategory": "utilities",
      "confidence": 0.8
    },
    ...
  ],
  "metadata": {
    "totalTransactions": 24,
    "aiModel": "simple-csv-parser",
    "confidence": 0.8,
    "processingTimeMs": 145
  },
  "message": "Найдено 24 транзакций"
}
```

### Import Request:
```json
{
  "transactions": [
    {
      "id": "temp-0",
      "date": "2025-09-01",
      "description": "IBS TRX PLN",
      "merchantName": "IBS TRX PLN",
      "amount": 3000,
      "currency": "IDR",
      "type": "expense",
      "category": "utilities"  // User selected
    },
    ...
  ],
  "rules": [
    {
      "merchantPattern": "FLEX GYM",
      "category": "health"
    },
    {
      "merchantPattern": "MORIS GROCER",
      "category": "food"
    }
  ]
}
```

### Import Response:
```json
{
  "success": true,
  "imported": 24,
  "message": "Импортировано 24 транзакций"
}
```

---

## ⏳ TODO (Frontend):

### 1️⃣ Statement List Updates

**Для статуса "uploaded":**
```tsx
<Button onClick={() => analyzeStatement(statementId)}>
  🔍 Анализ
</Button>
```

**Для статуса "analyzed":**
```tsx
<Button onClick={() => openCategorizationModal(statementId)}>
  📝 Категоризация
</Button>
```

**Для статуса "completed":**
```tsx
<Badge>✅ Импортировано: {count} транзакций</Badge>
```

---

### 2️⃣ Categorization Modal (новый компонент)

```tsx
<CategorizationModal
  statementId={123}
  transactions={analyzedTransactions}
  onImport={(transactions, rules) => {
    // POST /api/statements/:id/import
  }}
  onCancel={() => setOpen(false)}
/>
```

**Структура:**
```
┌────────────────────────────────────────────┐
│  Категоризация транзакций                  │
│  maybank_2025-09.csv                       │
│  ────────────────────────────────────────  │
│                                            │
│  Найдено: 24 транзакции                    │
│                                            │
│  🔄 Расходы (22)                           │
│  ┌──────────────────────────────────────┐ │
│  │ 01/09 • IBS TRX PLN                  │ │
│  │ 3,000 IDR                            │ │
│  │ Категория: [Коммунальные ▼] 80%     │ │
│  │ □ Запомнить для "IBS TRX"            │ │
│  └──────────────────────────────────────┘ │
│                                            │
│  [Отмена] [Импортировать 24 транзакции]   │
└────────────────────────────────────────────┘
```

---

### 3️⃣ API Calls (React Query)

```tsx
// Analyze
const analyzeMutation = useMutation({
  mutationFn: async (statementId) => {
    const res = await apiRequest('POST', `/api/statements/${statementId}/process`);
    return res.json();
  }
});

// Import
const importMutation = useMutation({
  mutationFn: async ({ statementId, transactions, rules }) => {
    const res = await apiRequest('POST', `/api/statements/${statementId}/import`, {
      transactions,
      rules
    });
    return res.json();
  }
});
```

---

## 🤖 AI Категоризация (TODO):

### Сейчас (базово):
```typescript
// statement-parser.ts
suggestedCategory: 'other'  // Для всех
confidence: 0.8
```

### Нужно добавить:
```typescript
// 1. Keyword matching
const keywords = {
  utilities: ['pln', 'electricity', 'water'],
  food: ['cafe', 'grocer', 'restaurant'],
  health: ['gym', 'hospital', 'pharmacy'],
  transport: ['taxi', 'fuel', 'parking']
};

// 2. AI (Anthropic) для сложных случаев
if (!matchedByKeyword && hasAnthropicKey) {
  const category = await suggestCategoryWithAI(description);
}

// 3. User rules (из БД)
const rule = await findCategorizationRule(userId, merchantName);
if (rule) {
  suggestedCategory = rule.category;
  confidence = 0.99;
}
```

---

## 📋 Categorization Rules Table (TODO):

```sql
CREATE TABLE categorization_rules (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  merchant_pattern TEXT NOT NULL,
  category TEXT NOT NULL,
  confidence DECIMAL(3,2) DEFAULT 0.99,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, merchant_pattern)
);
```

---

## ✅ Готово к тестированию (Backend):

### 1. Загрузи файл:
```bash
curl -X POST http://localhost:3000/api/statements/upload \
  -H "Cookie: sessionId=..." \
  -F "statement=@maybank.csv"

→ { "statement": { "id": 123, "status": "uploaded" } }
```

### 2. Анализируй:
```bash
curl -X POST http://localhost:3000/api/statements/123/process \
  -H "Cookie: sessionId=..."

→ {
    "transactions": [...],
    "metadata": {...},
    "message": "Найдено 24 транзакций"
  }
```

### 3. Импортируй:
```bash
curl -X POST http://localhost:3000/api/statements/123/import \
  -H "Cookie: sessionId=..." \
  -H "Content-Type: application/json" \
  -d '{
    "transactions": [...],
    "rules": [...]
  }'

→ { "success": true, "imported": 24 }
```

---

## 🎯 Следующие шаги:

### Frontend (критично):
1. ⏳ Добавить кнопку "Анализ" для uploaded statements
2. ⏳ Создать CategorizationModal компонент
3. ⏳ Добавить выбор категорий (dropdown)
4. ⏳ Добавить чекбоксы "Запомнить"
5. ⏳ Подключить /process и /import endpoints

### Backend (улучшения):
6. ⏳ Создать categorization_rules таблицу
7. ⏳ Добавить AI категоризацию (Anthropic)
8. ⏳ Добавить keyword matching
9. ⏳ Реализовать сохранение/применение правил

### UX:
10. ⏳ Loading states для анализа
11. ⏳ Прогресс-бар импорта
12. ⏳ Success toast после импорта

---

## 📊 Текущий статус:

```
Build: ✅ Success (816.5kb)
Server: ✅ Running

Backend Endpoints:
  POST /upload    → ✅ Ready
  POST /process   → ✅ Ready
  POST /import    → ✅ Ready
  GET  /          → ✅ Ready

Frontend:
  Upload UI       → ✅ Ready
  Analyze Button  → ⏳ TODO
  Categorization  → ⏳ TODO
  Import Button   → ⏳ TODO
```

---

**Следующий шаг:** Создать Categorization Modal в frontend! 🚀

**Время:** ~2-3 часа для frontend UI  
**Приоритет:** HIGH (критично для flow)
