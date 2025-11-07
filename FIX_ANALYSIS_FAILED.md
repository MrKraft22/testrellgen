# ✅ КАК ИСПРАВИТЬ "ANALYSIS FAILED"

**Проблема:** Анализ падает с ошибкой "Analysis failed"  
**Причина:** Нет Anthropic API ключа  
**Решение:** Добавить ключ (2 минуты!)

---

## 🚀 БЫСТРОЕ ИСПРАВЛЕНИЕ:

### Шаг 1: Получить API Key (1 мин)
```
1. Открой https://console.anthropic.com/
2. Sign in (или создай аккаунт)
3. Нажми "API Keys" → "Create Key"
4. Скопируй ключ (начинается с sk-ant-api03-...)
```

### Шаг 2: Добавить в приложение (1 мин)

#### Вариант A: Через Settings (рекомендуется) 👍
```
1. Перейди на http://localhost:3000/settings
2. Найди "AI API Keys" секцию
3. Вставь ключ в поле "Anthropic API Key"
4. Нажми "Save" / "Сохранить"
5. ✅ Готово!
```

#### Вариант B: Через .env файл
```bash
# Открой .env в корне проекта
# Добавь строку:
ANTHROPIC_API_KEY=sk-ant-api03-твой-ключ

# Перезапусти сервер:
# Ctrl+C
# npm run dev
```

### Шаг 3: Попробовать анализ снова
```
1. Обнови страницу: http://localhost:3000/statement-uploads
2. Удали старый файл (🗑️)
3. Загрузи CSV заново
4. Нажми "Анализировать"
```

**Должно заработать!** ✅

---

## 🔍 КАК ПОНЯТЬ ЧТО РАБОТАЕТ:

### В логах терминала увидишь:
```
✅ [INFO] 🤖 Starting AI CSV analysis
✅ [INFO] ✅ AI determined CSV structure { currency: 'IDR', ... }
✅ [INFO] 📊 Parsing 226 records
✅ [INFO] ✅ Parsed 226 transactions
```

### В UI увидишь:
```
✅ "🤖 AI обнаружил 226 транзакций (IDR)"
✅ Модалка с транзакциями откроется
✅ Правильные суммы: 3,000 IDR (не $3,000!)
✅ Конвертация: $0.19 USD
```

---

## 💰 СТОИМОСТЬ:

### Claude Sonnet 4 Pricing:
```
Input:  $3 per 1M tokens
Output: $15 per 1M tokens
```

### Для CSV анализа:
```
1 файл = ~500 tokens
1000 файлов = $1.50

Очень дешево! 💵
```

### Free Credits:
```
Anthropic даёт $5 бесплатно при регистрации
= 3300+ CSV файлов! 🎁
```

---

## 🎯 ЧТО ПОЛУЧИШЬ:

После добавления ключа:
```
✅ Работает с ЛЮБЫМ CSV (Maybank, Сбербанк, BCA, любой банк!)
✅ AI определяет структуру автоматически
✅ Парсит числа правильно (3.000,00 → 3000 ✅)
✅ Конвертирует валюту (3000 IDR → $0.19 USD ✅)
✅ Сохраняет original currency
✅ Показывает exchange rate
```

---

## 📋 TROUBLESHOOTING:

### Если не работает после добавления ключа:

1. **Проверь формат ключа:**
```
Должен начинаться с: sk-ant-api03-...
Длина: ~100+ символов
```

2. **Проверь что сохранил:**
```
Settings → API Keys → Save
Или .env → перезапуск сервера
```

3. **Проверь баланс:**
```
https://console.anthropic.com/
→ Settings → Billing
Должно быть > $0
```

4. **Смотри логи в терминале:**
```
Должно быть:
[INFO] 🤖 Starting AI CSV analysis

НЕ должно быть:
[ERROR] NO_API_KEY
```

---

## ⚡ QUICK COMMANDS:

```bash
# Получить ключ:
open https://console.anthropic.com/

# Добавить в .env:
echo 'ANTHROPIC_API_KEY=sk-ant-твой-ключ' >> .env

# Перезапустить сервер:
npm run dev

# Открыть settings в браузере:
open http://localhost:3000/settings
```

---

## 🆘 НУЖНА ПОМОЩЬ?

### Документация:
- Anthropic Console: https://console.anthropic.com/
- API Docs: https://docs.anthropic.com/

### Альтернатива (БЕЗ AI):
Можно вернуться к старому парсеру (БЕЗ AI анализа)
**НО!** Он работает только для ONE формата CSV

**Лучше добавить ключ!** Это быстро и дёшево 🔥

---

**СТАТУС:** 
- ✅ Сервер перезапущен
- ✅ BYOK система подключена
- ✅ Поддержка User/Service/Env ключей
- ⏳ Нужен API ключ от пользователя

**СЛЕДУЮЩИЙ ШАГ:** 
1. Получи ключ: https://console.anthropic.com/
2. Добавь в Settings: http://localhost:3000/settings
3. Попробуй анализ: http://localhost:3000/statement-uploads

**ПОПРОБУЙ СЕЙЧАС!** 🚀
