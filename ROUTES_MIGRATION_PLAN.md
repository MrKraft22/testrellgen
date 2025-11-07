# 📋 План миграции routes.ts → Модульная архитектура

## 🎯 Текущее состояние

- **routes.ts**: 5143 строк, 94 эндпоинта в одном файле
- **Проблемы**: 
  - Невозможно навигировать
  - Дублирование auth логики в каждом эндпоинте
  - Сложно тестировать
  - Merge conflicts при командной работе

---

## ✅ Что уже сделано (Фаза 1-3)

### Подготовка инфраструктуры:
- ✅ `utils/calculations.ts` - конвертация валют, расчёты
- ✅ `utils/formatting.ts` - форматирование дат/сумм
- ✅ `utils/api-key-resolver.ts` - BYOK система
- ✅ `middleware/auth.middleware.ts` - 8 переиспользуемых middleware
- ✅ `validators/` - Zod схемы валидации

### Начало модулей (Фаза 4):
- ✅ `routes/auth.routes.ts` - 15 эндпоинтов (регистрация, вход, пароли, Telegram)
- ✅ `routes/index.ts` - главный роутер (собирает все модули)

---

## 📊 Структура новых routes

```
server/routes/
├── index.ts                  ✅ ГОТОВО - главный роутер
├── auth.routes.ts            ✅ ГОТОВО - аутентификация
├── transactions.routes.ts    ⏳ TODO
├── goals.routes.ts           ⏳ TODO
├── settings.routes.ts        ⏳ TODO
├── statements.routes.ts      ⏳ TODO
├── analytics.routes.ts       ⏳ TODO
├── wallets.routes.ts         ⏳ TODO
├── categories.routes.ts      ⏳ TODO
└── planning.routes.ts        ⏳ TODO
```

---

## 📝 Детальный план миграции

### 1. auth.routes.ts ✅ ГОТОВО (15 эндпоинтов)
```typescript
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/logout
POST   /api/auth/request-password-reset
POST   /api/auth/reset-password
DELETE /api/auth/account
GET    /api/auth/me
POST   /api/auth/telegram
GET    /api/auth/telegram-token
POST   /api/auth/telegram-token/regenerate
GET    /api/onboarding/status
PATCH  /api/onboarding/update
```

### 2. transactions.routes.ts ⏳ TODO (~12 эндпоинтов)
```typescript
GET    /api/transactions              // Все транзакции
GET    /api/transactions/:id          // Одна транзакция
POST   /api/transactions              // Создать
PUT    /api/transactions/:id          // Обновить
DELETE /api/transactions/:id          // Удалить
POST   /api/transactions/bulk         // Массовое создание
DELETE /api/transactions/bulk         // Массовое удаление
GET    /api/transactions/export       // Экспорт CSV/JSON
```

**Использует:**
- `requireAuthWithPartner` middleware
- `createTransactionSchema` validator
- `toUSD()`, `calculateCapital()` utils

### 3. goals.routes.ts ⏳ TODO (~10 эндпоинтов)
```typescript
GET    /api/goals                     // Все цели
GET    /api/goals/:id                 // Одна цель
POST   /api/goals                     // Создать
PUT    /api/goals/:id                 // Обновить
DELETE /api/goals/:id                 // Удалить
GET    /api/goals/:id/items           // Элементы цели
POST   /api/goals/:id/items           // Добавить элемент
PUT    /api/goal-items/:id            // Обновить элемент
DELETE /api/goal-items/:id            // Удалить элемент
POST   /api/goal-items/:id/contribute // Внести вклад
```

**Использует:**
- `requireAuthWithCouple` middleware
- `createGoalSchema` validator
- `calculateGoalProgress()` utils

### 4. settings.routes.ts ⏳ TODO (~8 эндпоинтов)
```typescript
GET    /api/settings                  // Получить настройки
PATCH  /api/settings                  // Обновить настройки
GET    /api/settings/api-keys         // Список API ключей (BYOK)
POST   /api/settings/api-keys         // Добавить API ключ
PUT    /api/settings/api-keys/:id     // Обновить API ключ
DELETE /api/settings/api-keys/:id     // Удалить API ключ
PATCH  /api/settings/profile          // Обновить профиль
POST   /api/settings/change-password  // Изменить пароль
```

**Использует:**
- `requireAuth` middleware
- `updateUserSettingsSchema`, `addApiKeySchema` validators
- `resolveApiKey()` utils

### 5. statements.routes.ts ⏳ TODO (~6 эндпоинтов)
```typescript
GET    /api/statements                // Список выписок
POST   /api/statements/upload         // Загрузить выписку (PDF/CSV)
GET    /api/statements/:id            // Одна выписка
DELETE /api/statements/:id            // Удалить выписку
POST   /api/statements/:id/process    // Обработать AI
GET    /api/statements/:id/transactions // Транзакции из выписки
```

**Использует:**
- `requireAuthWithPartner` middleware
- Multer для file uploads
- `ocrService`, `aiService` для парсинга

### 6. analytics.routes.ts ⏳ TODO (~8 эндпоинтов)
```typescript
GET    /api/analytics/overview        // Общая статистика
GET    /api/analytics/trends          // Тренды расходов
GET    /api/analytics/categories      // Анализ по категориям
GET    /api/analytics/predictions     // AI предсказания
POST   /api/analytics/ai-advice       // Получить AI совет
GET    /api/analytics/reports         // Отчёты
POST   /api/analytics/reports/generate // Сгенерировать отчёт
GET    /api/analytics/export          // Экспорт аналитики
```

**Использует:**
- `requireAuthWithCouple` middleware
- `aiService` для AI анализа
- `calculateAverage()`, `formatCompactNumber()` utils

### 7. wallets.routes.ts ⏳ TODO (~6 эндпоинтов)
```typescript
GET    /api/wallets                   // Все кошельки
POST   /api/wallets                   // Создать кошелёк
PUT    /api/wallets/:id               // Обновить
DELETE /api/wallets/:id               // Удалить
POST   /api/wallets/:id/calibrate     // Калибровка капитала
GET    /api/wallets/:id/history       // История калибровок
```

### 8. categories.routes.ts ⏳ TODO (~10 эндпоинтов)
```typescript
GET    /api/categories                // Все категории
POST   /api/categories                // Создать категорию
PUT    /api/categories/:id            // Обновить
DELETE /api/categories/:id            // Удалить
GET    /api/categories/:id/rules      // Правила категории
POST   /api/categories/:id/rules      // Добавить правило
PUT    /api/category-rules/:id        // Обновить правило
DELETE /api/category-rules/:id        // Удалить правило
POST   /api/categories/predict        // AI предсказание категории
GET    /api/categories/stats          // Статистика использования
```

### 9. planning.routes.ts ⏳ TODO (~12 эндпоинтов)
```typescript
// Recurring Transactions
GET    /api/planning/recurring
POST   /api/planning/recurring
PUT    /api/planning/recurring/:id
DELETE /api/planning/recurring/:id

// Budget Forecasts
GET    /api/planning/forecasts
POST   /api/planning/forecasts
PUT    /api/planning/forecasts/:id
DELETE /api/planning/forecasts/:id

// Savings Plans
GET    /api/planning/savings
POST   /api/planning/savings
PUT    /api/planning/savings/:id
DELETE /api/planning/savings/:id
```

---

## 🔄 Стратегия миграции

### Вариант 1: Постепенная миграция (РЕКОМЕНДУЕТСЯ)
1. Оставить старый `routes.ts` работающим
2. Создать новые модули в `routes/`
3. Добавить новые роуты параллельно старым (например `/api/v2/...`)
4. Постепенно мигрировать фронтенд
5. Удалить старый `routes.ts` когда всё работает

### Вариант 2: Агрессивная миграция
1. Создать все модули сразу
2. Заменить старый `routes.ts` на `routes/index.ts`
3. Протестировать все эндпоинты
4. Deploy

---

## 🧪 План тестирования

### Для каждого модуля:
1. **Unit тесты** (Jest/Vitest):
   ```typescript
   describe('auth.routes', () => {
     test('POST /auth/register creates user', async () => {
       const res = await request(app)
         .post('/api/auth/register')
         .send({ email: 'test@example.com', password: 'Test1234', name: 'Test' });
       expect(res.status).toBe(201);
     });
   });
   ```

2. **Integration тесты** - тестировать с реальной БД
3. **E2E тесты** - через Playwright
4. **Manual тестирование** - проверить в браузере/Postman

---

## 📈 Метрики улучшений

### До миграции:
- ❌ 5143 строк в одном файле
- ❌ 94 эндпоинта без группировки
- ❌ Дублирование auth кода
- ❌ Сложно найти конкретный эндпоинт

### После миграции:
- ✅ ~10 файлов по 100-300 строк каждый
- ✅ Логическая группировка по доменам
- ✅ Переиспользование middleware
- ✅ Быстрый поиск по имени файла

---

## 🚀 Следующие шаги

### Сейчас сделать:
1. ✅ Завершить auth.routes.ts (готово)
2. ⏳ Создать transactions.routes.ts
3. ⏳ Создать goals.routes.ts
4. ⏳ Обновить server/index.ts для использования новых routes
5. ⏳ Протестировать auth эндпоинты

### Потом:
- Создать остальные модули
- Добавить тесты для каждого модуля
- Мигрировать фронтенд на новые эндпоинты
- Удалить старый routes.ts

---

## 💡 Пример использования нового модуля

**В server/index.ts:**
```typescript
import apiRoutes from './routes/index.js';

// Вместо:
// import { setupRoutes } from './routes.js';
// setupRoutes(app);

// Используем:
app.use('/api', apiRoutes);
```

**Результат:**
- `POST /api/auth/register` → `routes/auth.routes.ts`
- `GET /api/transactions` → `routes/transactions.routes.ts`
- `POST /api/goals` → `routes/goals.routes.ts`

---

## 📞 Помощь

Вопросы по миграции:
1. Посмотри этот файл (ROUTES_MIGRATION_PLAN.md)
2. Посмотри REFACTORING_GUIDE.md
3. Проверь примеры в `routes/auth.routes.ts`

---

**Статус:** 🟡 В процессе (1 из 10 модулей готов)
**Следующий шаг:** Создать transactions.routes.ts
