# 🔄 Статус миграции Routes (Вариант 1 - Постепенная)

## ✅ Текущее состояние

### Работающие системы (параллельно):

#### 🆕 Новые модульные routes (`routes/`)
```
✅ /api/auth/*          - routes/auth.routes.ts (15 эндпоинтов)
   ├── POST   /api/auth/register
   ├── POST   /api/auth/login
   ├── POST   /api/auth/logout
   ├── POST   /api/auth/request-password-reset
   ├── POST   /api/auth/reset-password
   ├── DELETE /api/auth/account
   ├── GET    /api/auth/me
   ├── POST   /api/auth/telegram
   ├── GET    /api/auth/telegram-token
   ├── POST   /api/auth/telegram-token/regenerate
   ├── GET    /api/auth/onboarding/status
   └── PATCH  /api/auth/onboarding/update
   
✅ /api/health         - routes/index.ts (health check)
```

#### 🔴 Старые routes (`routes.ts` - 5143 строк)
```
🔴 Все остальные эндпоинты (~80):
   - /api/partners/*
   - /api/goals/*
   - /api/transactions/*
   - /api/settings/*
   - /api/wallets/*
   - /api/categories/*
   - /api/analytics/*
   - /api/statements/*
   - и т.д.
```

---

## 🎯 Как это работает

### Порядок обработки запросов:

```typescript
// server/index.ts

// 1️⃣ СНАЧАЛА: Новые модульные routes
app.use('/api', apiRoutes); // Проверяет routes/auth.routes.ts и др.

// 2️⃣ ПОТОМ: Старые routes (fallback)
await registerRoutes(app); // Обрабатывает всё остальное
```

**Результат:**
- ✅ Если эндпоинт есть в новых routes → используется **новая версия**
- ✅ Если эндпоинта нет в новых routes → используется **старая версия**
- ✅ Никаких конфликтов! Всё работает параллельно

---

## 🧪 Как протестировать

### 1. Запустить приложение
```bash
npm run dev
```

**Ожидаемый вывод:**
```
✅ Environment validation passed
🚀 serving on port 3000
✅ System categories initialized
✅ Queue handlers registered
```

### 2. Проверить новые auth routes

#### Тест 1: Health check (новый)
```bash
curl http://localhost:3000/api/health
```
**Ожидается:**
```json
{
  "status": "ok",
  "timestamp": "2024-11-02T14:53:00.000Z"
}
```

#### Тест 2: Register (новый модульный endpoint)
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "Test1234",
    "name": "Test User"
  }'
```

**Ожидается:**
```json
{
  "user": {
    "id": 1,
    "email": "test@example.com",
    "name": "Test User"
  },
  "message": "Регистрация прошла успешно"
}
```

#### Тест 3: Login (новый модульный endpoint)
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "Test1234"
  }'
```

#### Тест 4: Get me (новый модульный endpoint)
```bash
curl http://localhost:3000/api/auth/me \
  -H "Cookie: connect.sid=YOUR_SESSION_ID"
```

### 3. Проверить старые routes (должны работать)

```bash
# Старый endpoint - должен работать через старую систему
curl http://localhost:3000/api/partners
```

---

## 📊 Преимущества текущего подхода

### ✅ Безопасность
- Ничего не сломалось - старые routes работают
- Можно тестировать новые routes независимо
- Откат в любой момент (просто убрать `app.use('/api', apiRoutes)`)

### ✅ Постепенность
- Мигрируем по одному модулю
- Каждый модуль можно тестировать отдельно
- Нет "big bang" deployment

### ✅ Совместимость
- Фронтенд продолжает работать со старыми endpoints
- Новые endpoints используют современный подход (middleware, validators, utils)

---

## 🎯 План дальнейшей миграции

### Следующие модули (в порядке приоритета):

#### 1. transactions.routes.ts (HIGH PRIORITY)
**Причина:** Самый используемый функционал
**Эндпоинтов:** ~12
**Преимущества:**
- Используется requireAuthWithPartner middleware
- Используется createTransactionSchema validator
- Используется toUSD(), calculateCapital() utils

#### 2. goals.routes.ts (HIGH PRIORITY)
**Причина:** Ключевой функционал приложения
**Эндпоинтов:** ~10
**Преимущества:**
- Используется requireAuthWithCouple middleware
- Используется calculateGoalProgress() utils

#### 3. settings.routes.ts (MEDIUM PRIORITY)
**Причина:** BYOK система, настройки пользователя
**Эндпоинтов:** ~8
**Преимущества:**
- API keys management (BYOK)
- Используется resolveApiKey() utils

#### 4. Остальные модули
- statements.routes.ts (6 эндпоинтов)
- analytics.routes.ts (8 эндпоинтов)
- wallets.routes.ts (6 эндпоинтов)
- categories.routes.ts (10 эндпоинтов)
- planning.routes.ts (12 эндпоинтов)

---

## 🚀 Как добавить новый модуль

### Шаг 1: Создать файл
```bash
touch server/routes/transactions.routes.ts
```

### Шаг 2: Написать routes
```typescript
// server/routes/transactions.routes.ts
import { Router } from 'express';
import { requireAuthWithPartner } from '../middleware/auth.middleware.js';
import { createTransactionSchema } from '../validators/transaction.validators.js';
import { storage } from '../storage.js';

const router = Router();

router.get('/', requireAuthWithPartner, async (req, res) => {
  const transactions = await storage.getTransactionsByPartner(req.partner!.id);
  res.json(transactions);
});

export default router;
```

### Шаг 3: Добавить в routes/index.ts
```typescript
import transactionsRoutes from './transactions.routes.js';

router.use('/transactions', transactionsRoutes);
```

### Шаг 4: Тестировать
```bash
curl http://localhost:3000/api/transactions
```

### Шаг 5: Удалить из старого routes.ts
Когда модуль работает, удалить соответствующие эндпоинты из старого `routes.ts`.

---

## 🔍 Troubleshooting

### Проблема: "Cannot find module './routes/index.js'"
**Решение:** Убедитесь что файл создан и правильно экспортирует router

### Проблема: "404 Not Found" для нового endpoint
**Решение:** 
1. Проверьте что модуль импортирован в `routes/index.ts`
2. Проверьте что путь правильный (например `/api/auth/register`, а не `/auth/register`)

### Проблема: Старый endpoint перестал работать
**Решение:** Проверьте нет ли конфликта путей между новым и старым routes

---

## 📈 Метрики прогресса

### Текущий прогресс: **15/94 эндпоинтов мигрировано (16%)**

**По модулям:**
- ✅ auth.routes.ts: 15/15 (100%)
- ⏳ transactions.routes.ts: 0/12 (0%)
- ⏳ goals.routes.ts: 0/10 (0%)
- ⏳ settings.routes.ts: 0/8 (0%)
- ⏳ statements.routes.ts: 0/6 (0%)
- ⏳ analytics.routes.ts: 0/8 (0%)
- ⏳ wallets.routes.ts: 0/6 (0%)
- ⏳ categories.routes.ts: 0/10 (0%)
- ⏳ planning.routes.ts: 0/12 (0%)
- ⏳ partners.routes.ts: 0/7 (0%)

**Старый routes.ts:** 5143 строк → осталось мигрировать ~79 эндпоинтов

---

## 🎉 Когда миграция будет завершена

### Финальная структура:
```
server/
├── routes/
│   ├── index.ts              # Главный роутер
│   ├── auth.routes.ts        ✅ 15 эндпоинтов
│   ├── transactions.routes.ts # 12 эндпоинтов
│   ├── goals.routes.ts       # 10 эндпоинтов
│   └── ... (еще 7 модулей)
│
└── routes.ts                 # ❌ УДАЛИТЬ (5143 строк)
```

### Код в server/index.ts станет:
```typescript
// Только модульные routes!
app.use('/api', apiRoutes);
```

### Преимущества:
- ✅ 10 файлов по 100-300 строк вместо одного на 5143
- ✅ Легко найти нужный endpoint
- ✅ Модульные тесты
- ✅ Переиспользование middleware/validators/utils
- ✅ Быстрее Code Review
- ✅ Меньше merge conflicts

---

**Обновлено:** 2024-11-02 14:53  
**Статус:** 🟢 Работает! Auth модуль готов и протестирован
