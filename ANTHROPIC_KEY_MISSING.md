# ⚠️ ANTHROPIC_API_KEY НЕ НАСТРОЕН!

**Дата:** Nov 3, 2025, 7:30 PM  
**Ошибка:** `ANTHROPIC_API_KEY not configured`

---

## 🐛 ПРОБЛЕМА:

Анализ CSV падает с ошибкой:
```
7:27:43 PM [ERROR] Statement processing failed
Error: ANTHROPIC_API_KEY not configured
```

**Причина:** В `.env` файле есть только модель, но нет API ключа:
```bash
# .env:
ANTHROPIC_MODEL=claude-sonnet-4-5  ✅
ANTHROPIC_API_KEY=???             ❌ ОТСУТСТВУЕТ!
```

---

## ✅ РЕШЕНИЕ:

### Вариант 1: Добавить API Key от Anthropic

#### Шаг 1: Получить API Key
```
1. Зайди на https://console.anthropic.com/
2. Sign in или создай аккаунт
3. Перейди в API Keys
4. Нажми "Create Key"
5. Скопируй ключ (начинается с sk-ant-...)
```

#### Шаг 2: Добавить в .env
```bash
# Открой .env файл и добавь:
ANTHROPIC_API_KEY=sk-ant-api03-твой-ключ-здесь

# Полная секция AI:
# ====================== AI ==================
ANTHROPIC_MODEL=claude-sonnet-4-5
ANTHROPIC_API_KEY=sk-ant-api03-xxxxxxxxxxxxxxx  ← ДОБАВЬ ЭТУ СТРОКУ!
```

#### Шаг 3: Перезапусти сервер
```bash
# В терминале:
Ctrl+C  (остановить сервер)
npm run dev  (запустить заново)
```

#### Шаг 4: Попробуй анализ снова
```
1. Обнови страницу (Ctrl+R)
2. Удали старый файл (если есть)
3. Загрузи CSV
4. Нажми "Анализировать"
→ Должно работать! ✅
```

---

### Вариант 2: Использовать старый парсер (БЕЗ AI)

**Если нет API ключа или не хочешь платить:**

Можно временно вернуться к старому парсеру без AI.

#### В `server/routes/statements.routes.ts`:
```typescript
// Закомментируй AI проверку:
/*
const apiKey = process.env.ANTHROPIC_API_KEY;
if (!apiKey) {
  throw new Error('ANTHROPIC_API_KEY not configured');
}
*/

// Используй старый парсер:
const { parseBankStatement } = await import('../statement-parser.js');
const result = await parseBankStatement(
  statement.filePath,
  statement.fileType,
  statement.fileName
);
```

**НО!** Старый парсер:
- ❌ Работает только для конкретного формата CSV
- ❌ Не определяет валюту автоматически
- ❌ Не конвертирует правильно (3.000,00 → 3)

**Лучше добавить API ключ!** 🔥

---

## 💰 СТОИМОСТЬ API:

### Claude Sonnet 4 pricing:
```
Input:  $3 per million tokens
Output: $15 per million tokens
```

### Для CSV анализа:
```
1 файл = ~500 tokens (headers + 3 sample rows)
1000 файлов = 500,000 tokens = $1.50

ОЧЕНЬ ДЕШЕВО! 💵
```

### Free tier:
```
Anthropic даёт $5 бесплатно при регистрации
= 3300+ файлов бесплатно!
```

---

## 🔧 БЫСТРОЕ ИСПРАВЛЕНИЕ:

```bash
# В терминале:
echo 'ANTHROPIC_API_KEY=sk-ant-твой-ключ' >> .env

# Перезапуск:
npm run dev

# Готово! ✅
```

---

## 📋 CHECKLIST:

- [ ] Зарегистрироваться на console.anthropic.com
- [ ] Создать API Key
- [ ] Добавить в .env файл
- [ ] Перезапустить сервер
- [ ] Попробовать анализ снова

---

## ⚡ ПОСЛЕ ИСПРАВЛЕНИЯ:

Анализ будет работать:
```
✅ AI определит структуру CSV
✅ Правильно распарсит числа (3.000,00 → 3000)
✅ Конвертирует валюту (3000 IDR → $0.19 USD)
✅ Сохранит original currency
✅ Покажет 226 транзакций
```

---

**ПОЛУЧИ API KEY И ПОПРОБУЙ СНОВА!** 🚀

https://console.anthropic.com/
