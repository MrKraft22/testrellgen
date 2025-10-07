# Production Deployment Guide

## Required Environment Variables

### 🔴 Critical (Required for Production)

| Variable | Description | How to Get | Example |
|----------|-------------|------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | Neon.tech → Project → Connection String | `postgresql://user:pass@ep-xxx.neon.tech/db` |
| `SESSION_SECRET` | Session encryption key (min 32 chars) | Generate: `openssl rand -base64 32` | `your-secure-random-string-here` |
| `NODE_ENV` | Environment identifier | Set to `production` | `production` |
| `ANTHROPIC_API_KEY` | Claude AI API key for analysis & OCR | console.anthropic.com → API Keys | `sk-ant-api03-...` |
| `TELEGRAM_BOT_TOKEN` | Telegram Bot API token | @BotFather → /newbot | `123456:ABC-DEF...` |

### 🟡 Optional (Enhanced Features)

| Variable | Description | How to Get |
|----------|-------------|------------|
| `OPENAI_API_KEY` | OpenAI API for voice transcription | platform.openai.com → API Keys |
| `TELEGRAM_ADMIN_CHAT_ID` | Admin chat ID for error alerts | Message @userinfobot |
| `PAYMENT_PROVIDER` | Payment provider (telegram/crypto) | Set to `telegram` or `crypto` |
| `REDIS_URL` | Redis for queue (post-MVP) | Upstash.com → Redis → Connection |

### Platform-Specific Setup

#### **Vercel** (Frontend + API)
```bash
# Set in: Project Settings → Environment Variables
DATABASE_URL=<production-connection-string>
SESSION_SECRET=<32-char-random-string>
NODE_ENV=production
ANTHROPIC_API_KEY=<your-key>
TELEGRAM_BOT_TOKEN=<your-token>
OPENAI_API_KEY=<your-key>
```

#### **Railway** (Telegram Bot/Workers)
```bash
# Set in: Project → Variables
DATABASE_URL=${{Neon.DATABASE_URL}}  # Link Neon integration
SESSION_SECRET=<same-as-vercel>
NODE_ENV=production
ANTHROPIC_API_KEY=<same-as-vercel>
TELEGRAM_BOT_TOKEN=<same-as-vercel>
OPENAI_API_KEY=<same-as-vercel>
```

#### **Replit Deployment**
```bash
# Set in: Secrets tab (Tools → Secrets)
DATABASE_URL=<production-connection-string>
SESSION_SECRET=<32-char-random-string>
NODE_ENV=production
ANTHROPIC_API_KEY=<your-key>
TELEGRAM_BOT_TOKEN=<your-token>
```

### ⚠️ Security Notes

1. **Never commit secrets** to git
2. **SESSION_SECRET** must be ≥32 characters in production
3. **Use same SESSION_SECRET** across Vercel/Railway for session compatibility
4. **Rotate keys** regularly (quarterly recommended)
5. **DATABASE_URL** should point to production Neon branch only

## Deployment Options

### Option A: Railway (Recommended - Full Stack)
✅ **Best for**: Complete deployment with minimal setup

1. **Create Railway Project**: Visit railway.app
2. **Deploy from GitHub**:
   - Connect your repository
   - Railway auto-detects `Dockerfile` and `railway.json`
3. **Configure Environment Variables** (see Required Env Vars above)
4. **Connect Neon Database**:
   - Add Neon integration in Railway
   - Or set `DATABASE_URL` manually
5. **Deploy**: Railway builds and deploys automatically

**Deployment Files**:
- `Dockerfile` - Multi-stage build for production
- `railway.json` - Railway configuration with healthcheck

### Option B: Vercel (Frontend) + Railway (Backend)
✅ **Best for**: Separation of concerns, CDN-optimized frontend

**Frontend (Vercel)**:
1. Import project from GitHub
2. Build command: `vite build`
3. Output directory: `dist/public`
4. Update `vercel.json` rewrite to point to Railway API URL

**Backend (Railway)**:
- Same as Option A above

### Option C: Replit Deployment
✅ **Best for**: Quick deployment with one-click setup

See "Replit Deployment Setup" section below.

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

## Monitoring & Alerting

### UptimeRobot Setup (Health Monitoring)

**Recommended**: Set up UptimeRobot to monitor your `/health` endpoint for uptime and alerting.

#### 1. Create Monitor

1. **Sign up**: Visit [uptimerobot.com](https://uptimerobot.com) (Free tier works)
2. **Add New Monitor**:
   - Monitor Type: `HTTP(s)`
   - Friendly Name: `TogetherBudget Production`
   - URL: `https://your-railway-app.up.railway.app/health`
   - Monitoring Interval: `5 minutes` (free tier)
   - Monitor Timeout: `30 seconds`

#### 2. Configure Alerts

**Alert Contacts**:
- Email: Your email address
- Telegram: Your Telegram chat (optional, via Telegram bot integration)
- Slack/Discord: Webhook URL (optional)

**Alert Settings**:
- Send alert when: `Monitor goes DOWN`
- Re-alert if down for: `10 minutes`
- Send alert when: `Monitor goes UP` (recovery notification)

#### 3. Expected /health Response

Healthy response (200 OK):
```json
{
  "status": "healthy",
  "version": "1.0.0",
  "dbLatencyMs": 45,
  "queueMode": "sync",
  "checks": {
    "database": "healthy",
    "api": "healthy"
  }
}
```

Unhealthy response (500 Error):
```json
{
  "status": "unhealthy",
  "version": "1.0.0",
  "checks": {
    "database": "unhealthy",
    "error": "Connection timeout"
  }
}
```

#### 4. Advanced: Multi-Region Monitoring

For global availability, create multiple monitors from different regions:
- US East (UptimeRobot default)
- Europe (if available in paid tier)
- Asia-Pacific (if available in paid tier)

#### 5. Telegram Alert Integration

Our app has built-in error alerting via Telegram (see `alert-service.ts`):
- Error rate >1% triggers alert every 5 minutes
- Sent to `TELEGRAM_ADMIN_CHAT_ID`
- Includes error details and request metrics

This complements UptimeRobot for comprehensive monitoring.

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

## Pre-Deployment Checklist

### 1. Code Quality
- [ ] All tests passing locally (`npm run check`)
- [ ] No console errors in browser dev tools
- [ ] LSP/TypeScript errors resolved
- [ ] Security headers tested
- [ ] CSRF protection working

### 2. Database
- [ ] Schema changes tested on development branch
- [ ] Database migrations prepared (if any)
- [ ] Production branch created in Neon
- [ ] CONNECTION_STRING obtained

### 3. Environment Variables
- [ ] All required secrets set (see Required Env Vars section)
- [ ] `SESSION_SECRET` generated (min 32 chars)
- [ ] `NODE_ENV=production` configured
- [ ] API keys validated and working

### 4. Security
- [ ] Cookie flags set (secure, httpOnly, sameSite)
- [ ] Rate limiting configured
- [ ] Input validation on all endpoints
- [ ] SQL injection protection (using Drizzle ORM)
- [ ] XSS protection enabled

### 5. Monitoring
- [ ] UptimeRobot monitor created for /health
- [ ] `TELEGRAM_ADMIN_CHAT_ID` set for error alerts
- [ ] Alert thresholds configured (>1% error rate)
- [ ] Logs accessible (Railway/Vercel dashboard)

## Deployment Steps

### Initial Deployment

1. **Prepare Database**:
   ```bash
   # Create production branch in Neon
   # Copy connection string
   ```

2. **Configure Secrets**:
   ```bash
   # Set all required environment variables
   # See "Required Environment Variables" section
   ```

3. **Deploy Application**:
   
   **Railway**:
   ```bash
   # Push to main branch
   git push origin main
   # Railway auto-deploys from Dockerfile
   ```
   
   **Replit**:
   ```bash
   # Click "Deploy" button
   # Select deployment type
   # Confirm settings
   ```

4. **Run Database Migrations**:
   ```bash
   npm run db:push
   ```

5. **Verify Deployment**:
   - [ ] Visit `/health` → should return 200 OK
   - [ ] Visit `/whoami` → check environment is `production`
   - [ ] Test user registration/login
   - [ ] Check Telegram bot responds
   - [ ] Verify AI analysis works

### Hotfix Deployment

1. **Create hotfix branch**:
   ```bash
   git checkout -b hotfix/issue-name
   ```

2. **Make minimal changes** (single issue only)

3. **Test thoroughly**

4. **Deploy**:
   ```bash
   git push origin hotfix/issue-name
   # Railway deploys from PR automatically
   # Or merge to main for production
   ```

## Rollback Procedures

### Quick Rollback (Code Only)

**Railway**:
1. Go to Railway Dashboard → Deployments
2. Find last working deployment
3. Click "Redeploy" on that version
4. Verify with `/health` and `/whoami`

**Replit**:
1. Go to Deployments tab
2. Select previous successful deployment
3. Click "Promote to Production"
4. Confirm rollback

**Vercel** (if using):
1. Go to Deployments
2. Click "..." on last working deployment
3. Select "Promote to Production"

### Full Rollback (Code + Database)

⚠️ **Use only when database changes caused issues**

1. **Rollback Code** (see Quick Rollback above)

2. **Rollback Database** (Neon Point-in-Time Recovery):
   ```bash
   # Step 1: Identify rollback timestamp
   # Check deployment logs for exact time
   
   # Step 2: Neon Console
   # → Branches → Production
   # → Click "Restore"
   # → Select timestamp (before issue)
   # → Confirm restoration
   
   # Step 3: Verify data
   # Check critical tables
   # Verify user data intact
   ```

3. **Re-run Migrations** (if needed):
   ```bash
   npm run db:push
   ```

4. **Verify Everything**:
   - [ ] `/health` returns healthy
   - [ ] Login/Registration works
   - [ ] User data correct
   - [ ] Telegram bot functional

### Emergency Rollback Script

```bash
#!/bin/bash
# emergency-rollback.sh

echo "🚨 EMERGENCY ROLLBACK INITIATED"

# 1. Rollback to previous git commit
git revert HEAD --no-edit
git push origin main

# 2. Notify team
curl -X POST "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/sendMessage" \
  -d chat_id="$TELEGRAM_ADMIN_CHAT_ID" \
  -d text="🚨 EMERGENCY ROLLBACK executed. Check /health immediately"

# 3. Check health
sleep 30
curl https://your-app.railway.app/health

echo "✅ Rollback complete. Manual verification required."
```

## Post-Deployment Checklist

- [ ] Health check passing (`/health` returns 200)
- [ ] Environment verified (`/whoami` shows production)
- [ ] User flows tested (registration, login, transactions)
- [ ] Telegram bot responding
- [ ] AI features working
- [ ] UptimeRobot monitoring active
- [ ] Error rate <1% (check `/admin/metrics`)
- [ ] No critical errors in logs
- [ ] Team notified of deployment

## Troubleshooting

### Common Issues

**Issue**: `SESSION_SECRET` error on startup
- **Fix**: Ensure `SESSION_SECRET` is set and ≥32 characters

**Issue**: Database connection timeout
- **Fix**: Check `DATABASE_URL` is correct production connection string

**Issue**: CSRF token errors
- **Fix**: Clear cookies, ensure `secure: true` in production

**Issue**: Telegram bot not responding
- **Fix**: Verify `TELEGRAM_BOT_TOKEN` is correct, check bot polling logs

**Issue**: High error rate alerts
- **Fix**: Check `/admin/metrics` for specific errors, review recent code changes

## Testing Error Alerts

### Prerequisites
Set `TELEGRAM_ADMIN_CHAT_ID` environment variable:
1. Message [@userinfobot](https://t.me/userinfobot) in Telegram to get your chat ID
2. Set environment variable: `TELEGRAM_ADMIN_CHAT_ID=your_chat_id`
3. Restart application

### Test Procedure

1. **Verify Alert System Active**:
   ```bash
   # Check logs for: "Starting alert monitoring service"
   # If you see "TELEGRAM_ADMIN_CHAT_ID not configured", set the env var first
   ```

2. **Generate Test Errors**:
   ```bash
   # Call test error endpoint multiple times
   curl http://localhost:5000/admin/test-error
   curl http://localhost:5000/admin/test-error
   curl http://localhost:5000/admin/test-error
   # Repeat 10+ times to exceed 1% error threshold
   ```

3. **Check Metrics**:
   ```bash
   curl http://localhost:5000/admin/metrics
   # Verify errorRate > 1%
   ```

4. **Wait for Alert**:
   - Alert check runs every 5 minutes
   - First check runs 1 minute after startup
   - Check Telegram for admin notification

5. **Expected Alert Message**:
   ```
   🚨 High Error Rate Alert
   
   ⚠️ Error rate: 33.33% (threshold: 1%)
   📊 Total requests: 15
   ❌ Errors: 5
   
   Environment: development
   Timestamp: 2024-10-07T10:30:00.000Z
   ```

### Production Alert Configuration

For production deployment:
- Set `TELEGRAM_ADMIN_CHAT_ID` in deployment environment
- Alerts trigger at >1% error rate
- Minimum 10 requests required before alerting
- Maximum 1 alert per 5 minutes (anti-spam)

### Disable Alerts (Not Recommended)

If you need to temporarily disable alerts:
1. Remove `TELEGRAM_ADMIN_CHAT_ID` from environment
2. Restart application
3. Logs will show: "alert monitoring disabled"
