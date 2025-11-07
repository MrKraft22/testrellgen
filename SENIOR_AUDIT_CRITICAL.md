# 🚨 КРИТИЧЕСКИЕ ПРОБЛЕМЫ - Немедленное исправление

## Приоритет: CRITICAL ⚠️

---

## 1. 🔐 SECURITY: Plain Text API Keys

### Проблема
```typescript
// server/routes/settings.routes.ts:169
const key = await storage.createUserApiKey({
  apiKey: validated.apiKey, // ⚠️ ХРАНИТСЯ В ОТКРЫТОМ ВИДЕ!
});
```

### Риски
- ❌ Database breach = все API ключи скомпрометированы
- ❌ GDPR нарушение
- ❌ Потенциальные юридические проблемы
- ❌ Репутационный ущерб

### Решение: AES-256-GCM Encryption

```typescript
// 1. Создать encryption utility
// server/utils/encryption.ts
import crypto from 'crypto';

export class Encryption {
  private static algorithm = 'aes-256-gcm';
  
  // Генерируем ключ: openssl rand -hex 32
  private static getKey(): Buffer {
    const key = process.env.ENCRYPTION_KEY;
    if (!key || key.length !== 64) {
      throw new Error('ENCRYPTION_KEY must be 64 hex characters (32 bytes)');
    }
    return Buffer.from(key, 'hex');
  }

  static encrypt(text: string): {
    encrypted: string;
    iv: string;
    tag: string;
  } {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(this.algorithm, this.getKey(), iv);
    
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const tag = cipher.getAuthTag();
    
    return {
      encrypted,
      iv: iv.toString('hex'),
      tag: tag.toString('hex')
    };
  }

  static decrypt(encrypted: string, iv: string, tag: string): string {
    const decipher = crypto.createDecipheriv(
      this.algorithm,
      this.getKey(),
      Buffer.from(iv, 'hex')
    );
    
    decipher.setAuthTag(Buffer.from(tag, 'hex'));
    
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }
}

// 2. Обновить Schema
// shared/schema.ts
export const userApiKeys = pgTable('user_api_keys', {
  // ... existing fields
  apiKey: text('api_key').notNull(), // теперь encrypted
  encryptionIv: text('encryption_iv').notNull(), // NEW
  encryptionTag: text('encryption_tag').notNull(), // NEW
});

// 3. Обновить Storage methods
// server/storage.ts
async createUserApiKey(data: InsertUserApiKey) {
  const { encrypted, iv, tag } = Encryption.encrypt(data.apiKey);
  
  const [key] = await db.insert(userApiKeys).values({
    ...data,
    apiKey: encrypted,
    encryptionIv: iv,
    encryptionTag: tag
  }).returning();
  
  return key;
}

async getUserApiKey(userId: number, service: string) {
  const key = await db.query.userApiKeys.findFirst({
    where: and(
      eq(userApiKeys.userId, userId),
      eq(userApiKeys.service, service),
      eq(userApiKeys.isActive, true)
    )
  });
  
  if (!key) return null;
  
  // Decrypt before returning
  const decryptedApiKey = Encryption.decrypt(
    key.apiKey,
    key.encryptionIv,
    key.encryptionTag
  );
  
  return {
    ...key,
    apiKey: decryptedApiKey
  };
}

// 4. Database Migration
```

### Migration SQL
```sql
-- migrations/001_encrypt_api_keys.sql

-- Add new columns
ALTER TABLE user_api_keys 
  ADD COLUMN encryption_iv TEXT,
  ADD COLUMN encryption_tag TEXT;

-- Encrypt existing keys (run Node.js script)
-- DO NOT run in production without backup!

-- Make columns required
ALTER TABLE user_api_keys
  ALTER COLUMN encryption_iv SET NOT NULL,
  ALTER COLUMN encryption_tag SET NOT NULL;
```

### Environment Setup
```bash
# .env
ENCRYPTION_KEY=<generate with: openssl rand -hex 32>

# IMPORTANT: Rotate keys periodically!
# Store old keys for decryption of historical data
```

### Время на исправление: 4-6 часов
### Impact: HIGH - требует DB migration

---

## 2. 🗄️ ARCHITECTURE: Monolithic Storage.ts (2647 lines)

### Проблема
```
server/storage.ts = 2647 строк!
```

### Проблемы
- ❌ Тяжело навигировать
- ❌ Merge conflicts
- ❌ Медленный IntelliSense
- ❌ Нарушает SRP
- ❌ Невозможно нормально тестировать

### Решение: Repository Pattern

```
server/repositories/
├── base.repository.ts           # Abstract base
├── user.repository.ts           # ~200 lines
├── transaction.repository.ts    # ~300 lines
├── goal.repository.ts           # ~200 lines
├── wallet.repository.ts         # ~150 lines
├── category.repository.ts       # ~200 lines
├── settings.repository.ts       # ~150 lines
└── index.ts                     # Factory
```

#### Пример реализации

```typescript
// server/repositories/base.repository.ts
export abstract class BaseRepository<T> {
  constructor(protected db: typeof db) {}
  
  abstract getTable(): any;
  
  async findById(id: number): Promise<T | null> {
    return this.db.query[this.getTable()].findFirst({
      where: eq(this.getTable().id, id)
    });
  }
  
  async create(data: any): Promise<T> {
    const [result] = await this.db
      .insert(this.getTable())
      .values(data)
      .returning();
    return result;
  }
  
  async update(id: number, data: any): Promise<T> {
    const [result] = await this.db
      .update(this.getTable())
      .set(data)
      .where(eq(this.getTable().id, id))
      .returning();
    return result;
  }
  
  async delete(id: number): Promise<void> {
    await this.db
      .delete(this.getTable())
      .where(eq(this.getTable().id, id));
  }
}

// server/repositories/transaction.repository.ts
export class TransactionRepository extends BaseRepository<DailyTransaction> {
  getTable() {
    return dailyTransactions;
  }
  
  async findByCouple(
    coupleId: number,
    filters?: {
      startDate?: string;
      endDate?: string;
      category?: string;
      limit?: number;
    }
  ) {
    let query = this.db.query.dailyTransactions.findMany({
      where: eq(dailyTransactions.coupleId, coupleId),
      orderBy: desc(dailyTransactions.date),
      limit: filters?.limit || 100
    });
    
    // Apply filters...
    
    return query;
  }
  
  async createBulk(transactions: InsertDailyTransaction[]) {
    return this.db.transaction(async (tx) => {
      return tx.insert(dailyTransactions)
        .values(transactions)
        .returning();
    });
  }
  
  async getStatsByCategory(coupleId: number, period: string) {
    // Complex aggregation query
    return this.db
      .select({
        category: dailyTransactions.category,
        total: sum(dailyTransactions.amount),
        count: count(),
      })
      .from(dailyTransactions)
      .where(eq(dailyTransactions.coupleId, coupleId))
      .groupBy(dailyTransactions.category);
  }
}

// server/repositories/index.ts
export class Repositories {
  public users: UserRepository;
  public transactions: TransactionRepository;
  public goals: GoalRepository;
  public wallets: WalletRepository;
  public categories: CategoryRepository;
  public settings: SettingsRepository;
  
  constructor(private db: typeof db) {
    this.users = new UserRepository(db);
    this.transactions = new TransactionRepository(db);
    this.goals = new GoalRepository(db);
    this.wallets = new WalletRepository(db);
    this.categories = new CategoryRepository(db);
    this.settings = new SettingsRepository(db);
  }
}

export const repositories = new Repositories(db);

// Usage in routes
import { repositories } from '../repositories/index.js';

router.get('/transactions', requireAuthWithCouple, async (req, res) => {
  const transactions = await repositories.transactions.findByCouple(
    req.coupleId!,
    {
      startDate: req.query.startDate as string,
      limit: 50
    }
  );
  
  res.json(transactions);
});
```

### Migration Plan
1. Создать base repository (2 часа)
2. Мигрировать User methods (3 часа)
3. Мигрировать Transaction methods (4 часа)
4. Мигрировать остальное (8 часов)
5. Обновить все routes (4 часа)
6. Тестирование (4 часа)

**Total: 25 часов (~3-4 дня)**

---

## 3. ⚡ PERFORMANCE: N+1 Query Problem

### Обнаруженные проблемы

```typescript
// ❌ BAD: N+1 queries
router.get('/goals', async (req, res) => {
  const goals = await storage.getGoals(coupleId); // 1 query
  
  for (const goal of goals) {
    goal.items = await storage.getGoalItems(goal.id); // N queries!
  }
  
  res.json(goals);
});

// ✅ GOOD: 1 query with JOIN
router.get('/goals', async (req, res) => {
  const goals = await repositories.goals.findByCoupleWithItems(coupleId);
  res.json(goals);
});
```

### Решение: Eager Loading

```typescript
// В repository
async findByCoupleWithItems(coupleId: number) {
  return db.query.goals.findMany({
    where: eq(goals.coupleId, coupleId),
    with: {
      items: true, // Drizzle автоматически делает JOIN
    }
  });
}

// Или raw SQL для сложных случаев
async getGoalsWithStats(coupleId: number) {
  return db.execute(sql`
    SELECT 
      g.*,
      COUNT(gi.id) as items_count,
      SUM(gi.current_amount) as total_current,
      SUM(gi.target_amount) as total_target
    FROM goals g
    LEFT JOIN goal_items gi ON g.id = gi.goal_id
    WHERE g.couple_id = ${coupleId}
    GROUP BY g.id
  `);
}
```

### Query Monitoring

```typescript
// server/utils/query-monitor.ts
import { performance } from 'perf_hooks';

export function monitorQuery<T>(
  name: string,
  fn: () => Promise<T>
): Promise<T> {
  const start = performance.now();
  
  return fn().then(result => {
    const duration = performance.now() - start;
    
    if (duration > 1000) { // Slow query threshold
      logger.warn('Slow query detected', {
        query: name,
        duration: `${duration.toFixed(2)}ms`
      });
    }
    
    return result;
  });
}

// Usage
const goals = await monitorQuery(
  'getGoalsWithItems',
  () => repositories.goals.findByCoupleWithItems(coupleId)
);
```

---

## 📋 Action Plan

### Week 1: Security
- [ ] Day 1-2: Implement encryption utility
- [ ] Day 3: Create migration script
- [ ] Day 4: Test encryption/decryption
- [ ] Day 5: Deploy migration

### Week 2: Architecture
- [ ] Day 1-2: Create base repository + user repository
- [ ] Day 3-4: Create transaction + goal repositories
- [ ] Day 5: Create remaining repositories

### Week 3: Integration
- [ ] Day 1-3: Update all routes to use repositories
- [ ] Day 4: Fix N+1 queries
- [ ] Day 5: Performance testing

### Week 4: Testing & Monitoring
- [ ] Day 1-2: Add unit tests
- [ ] Day 3: Add integration tests
- [ ] Day 4: Setup monitoring
- [ ] Day 5: Deploy to production

---

## ⏱️ Estimated Time

- **Encryption**: 6 hours
- **Repository Pattern**: 25 hours  
- **Query Optimization**: 8 hours
- **Testing**: 12 hours

**Total**: ~51 hours (~7 рабочих дней)

---

## 💰 Business Impact

### Risks if NOT fixed:
- **Security breach**: Potentially millions in damages
- **Performance**: User churn due to slow app
- **Development**: 2x slower feature development

### Benefits when fixed:
- ✅ **Security**: Industry-standard encryption
- ✅ **Performance**: 3-5x faster queries
- ✅ **Development**: 50% faster new features
- ✅ **Maintainability**: Easy to onboard new devs
