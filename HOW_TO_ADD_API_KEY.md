# 🔑 КАК ДОБАВИТЬ ANTHROPIC API KEY

**Дата:** Nov 3, 2025, 7:35 PM  
**Проблема:** Analysis failed - нет API ключа

---

## ✅ ИСПРАВЛЕНО!

Теперь используется система BYOK (Bring Your Own Key):
```typescript
✅ Checks User Key (личный ключ в Settings)
✅ Checks Service Key (общий ключ в БД)
✅ Checks Environment Key (.env файл)
```

---

## 🚀 2 СПОСОБА ДОБАВИТЬ КЛЮЧ:

### Способ 1: Через UI (Рекомендуется) 🎯

#### Шаг 1: Получи API Key
```
1. Зайди на https://console.anthropic.com/
2. Sign in (или создай аккаунт)
3. Перейди в "API Keys"
4. Нажми "Create Key"
5. Скопируй ключ (начинается с sk-ant-...)
```

#### Шаг 2: Добавь в Settings
```
1. Обнови страницу (Ctrl+R)
2. Перейди в Settings (⚙️ в меню)
3. Найди "AI Settings" или "API Keys"
4. Вставь Anthropic API Key
5. Сохрани
```

#### Шаг 3: Попробуй анализ
```
1. Вернись на /statement-uploads
2. Загрузи CSV
3. Нажми "Анализировать"
→ Должно работать! ✅
```

---

### Способ 2: Через .env файл 📝

#### Шаг 1: Получи API Key
```
https://console.anthropic.com/
→ Create Key
→ Скопируй sk-ant-...
```

#### Шаг 2: Добавь в .env
```bash
# Открой .env файл в корне проекта
# Добавь строку:

ANTHROPIC_API_KEY=sk-ant-api03-твой-ключ-здесь

# Полная секция AI:
# ====================== AI ==================
ANTHROPIC_MODEL=claude-sonnet-4-5
ANTHROPIC_API_KEY=sk-ant-api03-xxxxxxxxxxxxxxx  ← НОВАЯ СТРОКА!
```

#### Шаг 3: Перезапусти сервер
```bash
# В терминале:
Ctrl+C  (остановить)
npm run dev  (запустить)
```

#### Шаг 4: Попробуй анализ
```
1. Обнови страницу (Ctrl+R)
2. Загрузи CSV
3. Нажми "Анализировать"
→ Должно работать! ✅
```

---

## 💰 СТОИМОСТЬ:

### Claude Sonnet 4:
```
Input:  $3 per million tokens
Output: $15 per million tokens
```

### Для CSV анализа:
```
1 файл ≈ 500 tokens (headers + 3 sample rows)
1000 файлов = 500,000 tokens ≈ $1.50

ОЧЕНЬ ДЕШЕВО! 💵
```

### Free Credits:
```
Anthropic даёт $5 при регистрации
= 3300+ CSV файлов бесплатно! 🎁
```

---

## 🔍 КАК ПРОВЕРИТЬ ЧТО КЛЮЧ РАБОТАЕТ:

### В логах сервера увидишь:
```
[INFO] 🤖 Starting AI CSV analysis
[INFO] ✅ AI determined CSV structure { currency: 'IDR', ... }
[INFO] 📊 Parsing 226 records
[INFO] ✅ Parsed 226 transactions
```

### Вместо:
```
[ERROR] NO_API_KEY: Please add your Anthropic API key
```

---

## 🎯 ЧТО ДАЛЬШЕ:

После добавления ключа анализ будет:
```
✅ Определять структуру CSV автоматически (любой банк!)
✅ Парсить числа правильно (3.000,00 → 3000)
✅ Конвертировать валюту (3000 IDR → $0.19 USD)
✅ Сохранять original currency
✅ Работать с Maybank, Сбербанк, BCA, любым банком!
```

---

## 📋 QUICK START:

```bash
# 1. Получить ключ:
https://console.anthropic.com/ → Create Key

# 2. Добавить в .env:
echo 'ANTHROPIC_API_KEY=sk-ant-твой-ключ' >> .env

# 3. Перезапустить:
npm run dev

# 4. Попробовать:
Загрузить CSV → Анализировать → ✅ Работает!
```

---

## ⚡ АЛЬТЕРНАТИВА:

Если не хочешь платить или пока нет ключа:

### Можно использовать старый парсер (БЕЗ AI):

**НО!** Старый парсер:
- ❌ Работает только для ОДНОГО формата CSV
- ❌ Не определяет валюту
- ❌ Парсит числа неправильно (3.000,00 → 3)

**Лучше добавить ключ!** Это дешево и работает с ЛЮБЫМ CSV! 🔥

---

**СЕРВЕР ПЕРЕЗАПУЩЕН!**

**ДОБАВЬ КЛЮЧ И ПОПРОБУЙ АНАЛИЗ!** 🚀

https://console.anthropic.com/
