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

## Rollback Procedure

1. **Database Rollback**: Use Neon Point-in-Time Recovery (PITR)
   - Go to Neon Console → Branches → Production
   - Click "Restore" and select timestamp

2. **Code Rollback**: Revert deployment in Replit
   - Go to Deployments tab
   - Select previous successful deployment
   - Click "Promote to Production"
