/**
 * Settings Routes
 * Handles: user settings, API keys (BYOK), profile updates
 */

import { Router, Request, Response } from 'express';
import { repositories } from '../repositories/index.js';
import bcrypt from 'bcrypt';
import { requireAuth } from '../middleware/auth.middleware.js';
import { 
  updateUserSettingsSchema,
  updateUserProfileSchema,
  addApiKeySchema,
  updateApiKeySchema,
  changePasswordSchema 
} from '../validators/settings.validators.js';
import { resolveApiKey, hasApiKey } from '../utils/api-key-resolver.js';
import { logger } from '../logger.js';

const router = Router();

function asyncHandler(fn: (req: Request, res: Response) => Promise<any>) {
  return (req: Request, res: Response, next: any) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

/**
 * GET /api/settings
 * Get user settings
 */
router.get('/', requireAuth, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  
  const settings = await repositories.settings.findByUser(userId);
  
  res.json(settings || {
    tier: 'basic',
    preferredCurrency: 'USD'
  });
}));

/**
 * PATCH /api/settings
 * Update user settings
 */
router.patch('/', requireAuth, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  
  const validated = updateUserSettingsSchema.parse(req.body);
  
  const updated = await repositories.settings.upsert(userId, validated);

  logger.info('Settings updated', { userId });

  res.json(updated);
}));

/**
 * PATCH /api/settings/profile
 * Update user profile
 */
router.patch('/profile', requireAuth, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  
  const validated = updateUserProfileSchema.parse(req.body);
  
  const updated = await repositories.users.update(userId, validated as any);

  logger.info('Profile updated', { userId });

  res.json({
    user: {
      id: updated.id,
      email: updated.email,
      name: updated.name
    }
  });
}));

/**
 * POST /api/settings/change-password
 * Change password
 */
router.post('/change-password', requireAuth, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  
  const validated = changePasswordSchema.parse(req.body);
  
  const user = await repositories.users.findById(userId);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  // Verify current password
  const isValid = await bcrypt.compare(validated.currentPassword, user.passwordHash);
  if (!isValid) {
    return res.status(401).json({
      error: 'Invalid password',
      message: 'Текущий пароль неверен'
    });
  }

  // Hash new password
  const newPasswordHash = await bcrypt.hash(validated.newPassword, 12);
  
  await repositories.users.update(userId, {
    passwordHash: newPasswordHash
  });

  logger.info('Password changed', { userId });

  res.json({
    message: 'Пароль успешно изменён'
  });
}));

/**
 * GET /api/settings/api-keys
 * Get user's API keys (BYOK)
 */
router.get('/api-keys', requireAuth, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  
  const keys = await repositories.apiKeys.findByUser(userId);
  
  // Don't send actual keys, only metadata (masked)
  const safeKeys = keys.map(key => {
    const fullKey = key.apiKey || '';
    let masked = '';
    
    if (fullKey.length > 12) {
      // Show first 10 chars + ••• + last 4 chars
      masked = `${fullKey.substring(0, 10)}${'•'.repeat(20)}${fullKey.substring(fullKey.length - 4)}`;
    } else {
      // Short key - just show first few chars
      masked = `${fullKey.substring(0, 4)}${'•'.repeat(15)}`;
    }
    
    return {
      id: key.id,
      service: key.service,
      isActive: key.isActive,
      createdAt: key.createdAt,
      apiKey: masked
    };
  });

  res.json(safeKeys);
}));

/**
 * POST /api/settings/api-keys
 * Add new API key (BYOK)
 */
router.post('/api-keys', requireAuth, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  
  const validated = addApiKeySchema.parse(req.body);

  // API key is automatically encrypted by repository!
  const key = await repositories.apiKeys.create({
    userId,
    service: validated.service,
    apiKey: validated.apiKey, // Automatically encrypted
    isActive: validated.isActive ?? true
  });

  logger.info('API key added', {
    userId,
    service: validated.service
  });

  res.status(201).json({
    id: key.id,
    service: key.service,
    isActive: key.isActive,
    message: 'API ключ добавлен'
  });
}));

/**
 * PUT /api/settings/api-keys/:id
 * Update API key
 */
router.put('/api-keys/:id', requireAuth, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const id = parseInt(req.params.id);
  
  // Verify ownership
  const existing = await repositories.apiKeys.findByUser(userId);
  const key = existing.find((k: any) => k.id === id);
  
  if (!key) {
    return res.status(404).json({
      error: 'API key not found'
    });
  }

  const validated = updateApiKeySchema.parse(req.body);
  
  const updated = await repositories.apiKeys.update(id, validated);

  res.json({
    id: updated.id,
    service: updated.service,
    isActive: updated.isActive,
    message: 'API ключ обновлён'
  });
}));

/**
 * DELETE /api/settings/api-keys/:id
 * Delete API key
 */
router.delete('/api-keys/:id', requireAuth, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  const id = parseInt(req.params.id);
  
  // Verify ownership
  const existing = await repositories.apiKeys.findByUser(userId);
  const key = existing.find(k => k.id === id);
  
  if (!key) {
    return res.status(404).json({
      error: 'API key not found'
    });
  }

  await repositories.apiKeys.delete(id);

  logger.info('API key deleted', {
    userId,
    service: key.service
  });

  res.json({
    message: 'API ключ удалён'
  });
}));

/**
 * POST /api/settings/api-keys/validate
 * Validate API key without saving (test before save)
 */
router.post('/api-keys/validate', requireAuth, asyncHandler(async (req, res) => {
  const { service, apiKey } = req.body;

  if (!service || !apiKey) {
    return res.status(400).json({
      valid: false,
      error: 'Service and apiKey are required'
    });
  }

  try {
    if (service === 'anthropic') {
      // Test Anthropic API key
      const Anthropic = (await import('@anthropic-ai/sdk')).default;
      const client = new Anthropic({ apiKey });
      
      try {
        // Use same model as main AI service for consistency
        // New format: "claude-sonnet-4-5" (no dates)
        const model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5';
        
        await client.messages.create({
          model,
          max_tokens: 10,
          messages: [{ role: 'user', content: 'test' }]
        });

        return res.json({ valid: true });
      } catch (apiError: any) {
        logger.error('Anthropic API validation error', apiError);
        return res.json({
          valid: false,
          error: apiError.message || 'Неверный Anthropic API ключ'
        });
      }
    } 
    
    if (service === 'openai') {
      // Test OpenAI API key
      const response = await fetch('https://api.openai.com/v1/models', {
        headers: {
          'Authorization': `Bearer ${apiKey}`
        }
      });

      if (!response.ok) {
        return res.json({
          valid: false,
          error: 'Invalid OpenAI API key'
        });
      }

      return res.json({ valid: true });
    }

    if (service === 'telegram') {
      // Test Telegram Bot Token
      const response = await fetch(`https://api.telegram.org/bot${apiKey}/getMe`);
      const data = await response.json();

      if (!data.ok) {
        return res.json({
          valid: false,
          error: 'Invalid Telegram Bot Token'
        });
      }

      return res.json({ valid: true });
    }

    return res.status(400).json({
      valid: false,
      error: 'Unknown service'
    });

  } catch (error: any) {
    logger.error('API key validation failed', error, {
      service
    });

    return res.json({
      valid: false,
      error: error.message || 'Validation failed'
    });
  }
}));

/**
 * GET /api/settings/api-keys/status
 * Check BYOK status for all services
 */
router.get('/api-keys/status', requireAuth, asyncHandler(async (req, res) => {
  const userId = req.session.userId!;
  
  const anthropicAvailable = await hasApiKey(userId, 'anthropic');
  const openaiAvailable = await hasApiKey(userId, 'openai');

  res.json({
    anthropic: {
      available: anthropicAvailable,
      source: anthropicAvailable ? 'configured' : 'none'
    },
    openai: {
      available: openaiAvailable,
      source: openaiAvailable ? 'configured' : 'none'
    }
  });
}));

export default router;
