-- 🧹 БЫСТРАЯ ОЧИСТКА СТАРЫХ ИМПОРТОВ
-- Дата: Nov 3, 2025
-- Цель: Сбросить старые автоматические импорты на статус "uploaded"

-- ============================================
-- ШАГИ ОЧИСТКИ
-- ============================================

-- ШАГ 1: Проверить что нужно очистить
SELECT 
  id,
  file_name,
  status,
  created_transactions_count,
  created_at,
  updated_at
FROM statement_uploads 
WHERE status = 'completed'
ORDER BY created_at DESC;

-- ШАГ 2: Удалить транзакции связанные со старыми импортами
-- ⚠️ ВНИМАНИЕ: Это удалит все транзакции из этих выписок!
DELETE FROM transactions 
WHERE statement_upload_id IN (
  SELECT id FROM statement_uploads 
  WHERE status = 'completed'
);

-- ШАГ 3: Сбросить статус выписок на "uploaded"
UPDATE statement_uploads 
SET 
  status = 'uploaded',
  parsed_data = NULL,
  processed_data = NULL,
  created_transactions_count = NULL,
  skipped_transactions_count = NULL,
  error_message = NULL,
  updated_at = NOW()
WHERE status = 'completed';

-- ШАГ 4: Проверить результат
SELECT 
  id,
  file_name,
  status,
  created_at
FROM statement_uploads 
ORDER BY created_at DESC;

-- ============================================
-- АЛЬТЕРНАТИВА: Удалить полностью
-- ============================================

-- Если хочешь полностью удалить старые выписки:

-- DELETE FROM transactions 
-- WHERE statement_upload_id IN (
--   SELECT id FROM statement_uploads 
--   WHERE status = 'completed'
-- );

-- DELETE FROM statement_uploads 
-- WHERE status = 'completed';

-- ============================================
-- РЕЗУЛЬТАТ
-- ============================================

-- После выполнения:
-- 1. Транзакции удалены
-- 2. Выписки со статусом "uploaded"
-- 3. Можно заново: Анализировать → Категоризовать → Импортировать
