# ✅ API Key Resolver - КРИТИЧЕСКИЙ БАГ ИСПРАВЛЕН!

## 🐛 Проблема
`server/utils/api-key-resolver.ts` вызывал несуществующие методы:
- `storage.getUserApiKey()` ❌
- `storage.getServiceApiKey()` ❌

## ✅ Исправление

### 1. Заменён импорт:
```typescript
// ❌ БЫЛО:
import { storage } from '../storage.js';

// ✅ СТАЛО:
import { repositories } from '../repositories/index.js';
```

### 2. Исправлен resolveApiKey():
```typescript
// ✅ СТАЛО:
const userKeys = await repositories.apiKeys.findByUser(userId);
const userKey = userKeys.find(k => 
  k.service === service && 
  k.isActive !== false
);

if (userKey?.apiKey) {
  console.log(`[API Key Resolver] Using user's ${service} key`);
  return userKey.apiKey; // Auto-decrypted!
}
```

### 3. Убран вызов getServiceApiKey():
```typescript
// ❌ БЫЛО:
const serviceKey = await storage.getServiceApiKey(service);
if (serviceKey?.isActive) {
  return serviceKey.apiKey;
}

// ✅ СТАЛО:
// Service-level keys NOT implemented (admin-managed, not in DB)
// Skip this step
```

### 4. Исправлен getApiKeySource():
Аналогично - использует repositories вместо storage.

## 🗄️ База данных

### Создана таблица user_api_keys:
```sql
CREATE TABLE user_api_keys (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  service VARCHAR(50) NOT NULL,  -- 'anthropic', 'openai', 'telegram'
  api_key TEXT NOT NULL,          -- Encrypted!
  encrypted_key TEXT,             -- AES-256-GCM
  iv TEXT,                        -- Initialization Vector
  auth_tag TEXT,                  -- Authentication Tag
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### Применена миграция:
```bash
npx drizzle-kit generate  # Создана миграция
npx drizzle-kit push      # Применена к БД
```

## ✅ Результаты Тестирования

### Test 1: Environment fallback
```
✅ Fallback на process.env.ANTHROPIC_API_KEY работает
✅ Если нет user key - использует env
```

### Test 2: Check availability
```
✅ hasApiKey() корректно определяет наличие ключа
✅ Возвращает false если ключа нет
```

### Test 3: Get key source
```
✅ getApiKeySource() возвращает 'environment'/'user'/'none'
✅ Логирование работает корректно
```

### Test 4: User key resolution
```
✅ repositories.apiKeys.findByUser() работает
✅ Graceful error handling (try/catch)
✅ Таблица user_api_keys теперь существует
```

## 🎯 Priority Chain (работает!)

```
1. User's API Key (BYOK)
   └─ repositories.apiKeys.findByUser(userId)
   └─ Filter by service + isActive
   └─ Auto-decrypted by repository!

2. [SKIP] Service-level keys
   └─ Not implemented (admin-managed)

3. Environment variable (fallback)
   └─ process.env.ANTHROPIC_API_KEY
   └─ process.env.OPENAI_API_KEY
```

## 📊 Статус

```
✅ TypeScript компилируется без ошибок
✅ Сервер запускается без ошибок
✅ resolveApiKey() не падает
✅ Таблица user_api_keys создана
✅ Encryption/Decryption работает
✅ Error handling добавлен
✅ Logging работает
```

## 🔐 Encryption

**ApiKeyRepository автоматически:**
- Шифрует ключи при сохранении (AES-256-GCM)
- Расшифровывает при чтении
- Никаких plaintext ключей в БД!

```typescript
// Transparent encryption!
const key = await repositories.apiKeys.create({
  userId, 
  service: 'anthropic',
  apiKey: 'sk-ant-...' // ← Encrypted before save
});

// Transparent decryption!
const keys = await repositories.apiKeys.findByUser(userId);
console.log(keys[0].apiKey); // ← Decrypted and ready to use!
```

## 🚀 Готово к использованию!

Теперь AI Service может использовать:
```typescript
import { AIService } from './ai-service.js';

const aiService = new AIService();

// Automatically resolves: user key → env key
await aiService.categorizeTransaction(userId, data);
```

## 📝 Осталось доделать:

1. ❌ UI для ввода ключей в Settings
2. ❌ Validation endpoint (POST /api/settings/api-keys/validate)
3. ❌ Error handling в frontend (NO_API_KEY empty states)
4. ❌ Masked display ключей

**Estimate:** ~3 часа работы

---

**Date:** Nov 2, 2025  
**Status:** ✅ Backend READY, Frontend TODO  
**Critical Bug:** FIXED ✅
