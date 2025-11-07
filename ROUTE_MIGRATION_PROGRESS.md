# 🔄 Route Migration Progress

## ✅ Goal: Migrate routes from storage.ts to repositories

### 📊 Progress: 1.5 / 10 routes (15%)

---

## Routes Status:

### ✅ 1. Settings Routes - COMPLETE! (100%)
**File:** `server/routes/settings.routes.ts`  
**Status:** ✅ Fully migrated  
**Changes:**
- `storage.getUserSettings()` → `repositories.settings.findByUser()`
- `storage.createUserSettings()` + `storage.updateUserSettings()` → `repositories.settings.upsert()` (cleaner!)
- `storage.updateUser()` → `repositories.users.update()`
- `storage.getUser()` → `repositories.users.findById()`
- `storage.getUserApiKeys()` → `repositories.apiKeys.findByUser()`
- `storage.createUserApiKey()` → `repositories.apiKeys.create()` (auto-encrypts! 🔐)
- `storage.updateUserApiKey()` → `repositories.apiKeys.update()`
- `storage.deleteUserApiKey()` → `repositories.apiKeys.delete()`

**Benefits:**
- ✅ API keys now auto-encrypted with AES-256-GCM
- ✅ Settings upsert pattern (simpler code)
- ✅ TypeScript type-safe
- ✅ Clean separation of concerns

---

### 🔄 2. Auth Routes - PARTIAL (50%)
**File:** `server/routes/auth.routes.ts`  
**Status:** 🔄 In progress  
**Migrated:**
- `storage.getUserByEmail()` → `repositories.users.findByEmail()` ✅
- `storage.createUser()` → `repositories.users.create()` ✅

**Remaining:**
- Password reset tokens (need PasswordResetRepository)
- Telegram auth methods
- Onboarding updates
- Account deletion

**Note:** Large file (513 lines), completing after simpler routes

---

### 🔄 3. Transactions Routes - STARTING
**File:** `server/routes/transactions.routes.ts`  
**Status:** 🔄 Starting migration  
**Target migrations:**
- `storage.getTransactionsByUserId()` → `repositories.transactions.findByUser()`
- `storage.getTransactionsByDateRange()` → `repositories.transactions.findByUser({ startDate, endDate })`
- `storage.getDailyTransaction()` → `repositories.transactions.findById()`
- `storage.createDailyTransaction()` → `repositories.transactions.create()`
- `storage.updateDailyTransaction()` → `repositories.transactions.update()`
- `storage.deleteDailyTransaction()` → `repositories.transactions.delete()`
- Bulk operations → repositories bulk methods

---

### ⏳ 4. Goals Routes - PENDING
**File:** `server/routes/goals.routes.ts`  
**Status:** ⏳ Not started  
**Expected:**
- Will use `repositories.goals` with automatic item loading (NO N+1!)

---

### ⏳ 5. Wallets Routes - PENDING
**File:** `server/routes/wallets.routes.ts`  
**Status:** ⏳ Not started  
**Expected:**
- Multi-currency support via `repositories.wallets`
- Calibrations management

---

### ⏳ 6. Categories Routes - PENDING
**File:** `server/routes/categories.routes.ts`  
**Status:** ⏳ Not started  
**Expected:**
- Smart auto-categorization with `repositories.categories.matchDescription()`

---

### ⏳ 7. Planning Routes - PENDING
**File:** `server/routes/planning.routes.ts`  
**Status:** ⏳ Not started  
**Expected:**
- Recurring transactions via `repositories.recurring`

---

### ⏳ 8. Statements Routes - PENDING
**File:** `server/routes/statements.routes.ts`  
**Status:** ⏳ Not started  
**Expected:**
- Statement processing with `repositories.statements`

---

### ⏳ 9. Partners Routes - PENDING
**File:** `server/routes/partners.routes.ts`  
**Status:** ⏳ Not started  
**Expected:**
- Couple management via `repositories.couples`

---

### ⏳ 10. Analytics Routes - PENDING
**File:** `server/routes/analytics.routes.ts`  
**Status:** ⏳ Not started  
**Expected:**
- Use aggregated repository methods (NO N+1!)

---

## 📈 Statistics

```
Total routes files:     10
Completed:              1  (Settings ✅)
In progress:            2  (Auth 50%, Transactions starting)
Pending:                7
Progress:               15%
```

---

## ⏱️ Time Estimate

- **Completed:** 1 hour (Settings ✅)
- **Remaining:** ~3 hours
  - Auth (finish): 30 min
  - Transactions: 30 min
  - Goals: 30 min
  - Wallets: 20 min
  - Categories: 20 min
  - Planning: 20 min
  - Statements: 15 min
  - Partners: 15 min
  - Analytics: 20 min

**Total:** ~4 hours as estimated ✅

---

## 🎯 Next Actions

1. ✅ **Complete Transactions routes** (30 min)
   - Simple CRUD migrations
   - Test bulk operations
   
2. **Complete Auth routes** (30 min)
   - Finish remaining storage references
   - Consider PasswordResetRepository

3. **Goals routes** (30 min)
   - Showcase N+1 solution
   - Goals + items in one query

4. **Remaining routes** (1.5h)
   - Wallets, Categories, Planning, Statements, Partners, Analytics

---

## 🚀 Benefits Already Seen

### From Settings migration:
1. **Auto-encryption** - API keys encrypted automatically 🔐
2. **Cleaner code** - Upsert pattern eliminates if/else
3. **Type-safe** - Full TypeScript coverage
4. **Modular** - Easy to find & modify

### Expected from full migration:
1. **N+1 solved** - Goals, transactions, categories
2. **Performance** - Optimized queries
3. **Maintainability** - 10 focused repositories vs 1 giant storage
4. **Testability** - Easy to mock repositories

---

## 📝 Notes

### Working well:
- Repository pattern is clean and intuitive ✅
- Factory pattern (`repositories.*`) is ergonomic ✅
- Auto-encryption works seamlessly ✅
- Type safety is maintained ✅

### Challenges:
- Auth routes is large (513 lines) - need password reset repository
- Some routes have complex business logic - need careful migration
- Testing after each route migration is important

### Decisions:
- Keep storage.ts for now (gradual migration)
- Add TODO comments for missing repositories (e.g., PasswordResetRepository)
- Focus on simpler routes first (proof of concept)
- Auth + largest routes last

---

**Status:** 🔄 Migration in progress  
**Current:** Completing Transactions routes  
**Next:** Finish Auth, then Goals  
**Timeline:** On track for 4h estimate ✅
