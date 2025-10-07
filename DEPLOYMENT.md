# Production Deployment Guide

## Neon Database Setup

### 1. Create Production Branch

```bash
# In Neon Console:
# 1. Go to your project
# 2. Click "Branches" → "New Branch"
# 3. Name: "production"
# 4. Copy the connection string
```

### 2. Environment Variables

#### **Development** (current)
```
DATABASE_URL=<development-branch-connection-string>
NODE_ENV=development
```

#### **Production**
```
DATABASE_URL=<production-branch-connection-string>
NODE_ENV=production
SESSION_SECRET=<generate-secure-random-32-char-string>
```

#### **Preview/Staging** (optional)
```
DATABASE_URL=<preview-branch-connection-string>
NODE_ENV=staging
```

### 3. Database Isolation Strategy

- **Development**: Uses `main` branch (or `dev` branch)
- **Preview/Staging**: Uses `preview` branch (created per PR)
- **Production**: Uses `production` branch (protected)

**Important**: Each environment MUST have its own DATABASE_URL pointing to the respective Neon branch.

### 4. Migration Strategy

```bash
# Development: Push schema changes freely
npm run db:push

# Production: Use Neon branching
# 1. Test migration on preview branch first
# 2. Apply to production branch via Neon Console or CI/CD
# 3. Run migration: npm run db:push (in production env)
```

### 5. Replit Deployment Setup

1. **Set Secrets in Replit**:
   - `DATABASE_URL` (production connection string)
   - `SESSION_SECRET` (min 32 chars)
   - `ANTHROPIC_API_KEY` (if using AI features)
   - `OPENAI_API_KEY` (if using voice features)
   - `TELEGRAM_BOT_TOKEN` (if using Telegram bot)

2. **Deploy**:
   - Click "Deploy" button in Replit
   - Select deployment type (Reserved VM or Autoscale)
   - Confirm environment variables are set

3. **Verify**:
   - Check `/whoami` endpoint (see below)
   - Check `/health` endpoint
   - Verify database connection

## Monitoring Endpoints

### `/whoami` - Environment Info
Returns current environment configuration:
```json
{
  "environment": "production",
  "database_branch": "production",
  "git_sha": "abc123...",
  "version": "1.0.0"
}
```

### `/health` - Health Check
Returns system health status:
```json
{
  "status": "healthy",
  "version": "1.0.0",
  "dbLatencyMs": 45,
  "queueMode": "sync",
  "checks": { ... }
}
```

## Security Checklist

- [ ] `SESSION_SECRET` is set and unique per environment
- [ ] `NODE_ENV=production` in production
- [ ] Database branches are isolated
- [ ] API keys are stored in secrets (not committed to git)
- [ ] HTTPS enabled (automatic on Replit Deployments)

## Rollback Procedure

1. **Database Rollback**: Use Neon Point-in-Time Recovery (PITR)
   - Go to Neon Console → Branches → Production
   - Click "Restore" and select timestamp

2. **Code Rollback**: Revert deployment in Replit
   - Go to Deployments tab
   - Select previous successful deployment
   - Click "Promote to Production"
