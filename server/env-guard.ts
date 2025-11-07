import { logger } from './logger.js';

interface EnvConfig {
  required: string[];
  optional: string[];
}

const envConfigs: Record<string, EnvConfig> = {
  development: {
    required: ['DATABASE_URL', 'NODE_ENV'],
    optional: ['SESSION_SECRET', 'ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_ADMIN_CHAT_ID'],
  },
  production: {
    required: [
      'DATABASE_URL',
      'SESSION_SECRET',
      'ENCRYPTION_KEY', // Required for API key encryption
      'NODE_ENV',
      'ANTHROPIC_API_KEY',
      'TELEGRAM_BOT_TOKEN',
    ],
    optional: ['OPENAI_API_KEY', 'TELEGRAM_ADMIN_CHAT_ID', 'PAYMENT_PROVIDER'],
  },
  test: {
    required: ['DATABASE_URL', 'NODE_ENV'],
    optional: [],
  },
};

/**
 * Validates environment variables at application startup
 * Exits process if critical variables are missing
 */
export function validateEnv(): void {
  const env = process.env.NODE_ENV || 'development';
  const config = envConfigs[env] || envConfigs.development;

  logger.info(`🔍 Validating environment variables for: ${env}`);

  const missing: string[] = [];
  const present: string[] = [];

  // Check required variables
  for (const varName of config.required) {
    if (!process.env[varName]) {
      missing.push(varName);
    } else {
      present.push(varName);
    }
  }

  // Log present variables (without values for security)
  if (present.length > 0) {
    logger.info(`✅ Required variables present: ${present.join(', ')}`);
  }

  // Check optional variables
  const optionalPresent: string[] = [];
  const optionalMissing: string[] = [];
  
  for (const varName of config.optional) {
    if (process.env[varName]) {
      optionalPresent.push(varName);
    } else {
      optionalMissing.push(varName);
    }
  }

  if (optionalPresent.length > 0) {
    logger.info(`ℹ️  Optional variables present: ${optionalPresent.join(', ')}`);
  }

  if (optionalMissing.length > 0) {
    logger.warn(`⚠️  Optional variables missing: ${optionalMissing.join(', ')}`);
  }

  // Validate SESSION_SECRET length in production
  if (env === 'production' && process.env.SESSION_SECRET) {
    if (process.env.SESSION_SECRET.length < 32) {
      logger.error('❌ SESSION_SECRET must be at least 32 characters in production');
      missing.push('SESSION_SECRET (min 32 chars)');
    }
  }

  // Validate ENCRYPTION_KEY length (must be 64 hex characters = 32 bytes)
  if (process.env.ENCRYPTION_KEY) {
    const encryptionKey = process.env.ENCRYPTION_KEY;
    if (encryptionKey.length !== 64) {
      logger.error('❌ ENCRYPTION_KEY must be exactly 64 hex characters (32 bytes)');
      logger.error('   Generate with: openssl rand -hex 32');
      missing.push('ENCRYPTION_KEY (invalid length)');
    } else if (!/^[0-9a-f]+$/i.test(encryptionKey)) {
      logger.error('❌ ENCRYPTION_KEY must be a valid hex string');
      logger.error('   Generate with: openssl rand -hex 32');
      missing.push('ENCRYPTION_KEY (invalid format)');
    }
  }

  // Fail if required variables are missing
  if (missing.length > 0) {
    logger.error(`❌ Missing required environment variables for ${env}:`);
    missing.forEach((varName) => {
      logger.error(`   - ${varName}`);
    });
    
    logger.error('\n📝 To fix this:');
    logger.error('   1. Set the missing environment variables');
    logger.error('   2. For production deployment:');
    logger.error('      - Vercel: Set in project settings > Environment Variables');
    logger.error('      - Railway: Set in project settings > Variables');
    
    process.exit(1);
  }

  logger.info(`✅ Environment validation passed for ${env}`);
}

/**
 * Get environment information for debugging
 */
export function getEnvironmentInfo() {
  const databaseUrl = process.env.DATABASE_URL || '';
  
  // Extract database branch from Neon connection string
  // Format: postgres://user:pass@host/dbname?options
  let dbBranch = 'unknown';
  try {
    const url = new URL(databaseUrl);
    const endpoint = url.hostname.split('.')[0]; // Extract endpoint name
    // Neon format: ep-xxxxx-pooler.region.aws.neon.tech
    // The endpoint name often contains branch info
    if (endpoint.includes('pooler')) {
      dbBranch = endpoint.replace('-pooler', '');
    } else {
      dbBranch = endpoint;
    }
  } catch {
    dbBranch = 'parse-error';
  }

  return {
    environment: process.env.NODE_ENV || 'development',
    database_branch: dbBranch,
    git_sha: process.env.REPL_SLUG || process.env.GIT_SHA || 'unknown',
    version: process.env.npm_package_version || '1.0.0',
    replit_deployment: process.env.REPLIT_DEPLOYMENT === '1',
  };
}
