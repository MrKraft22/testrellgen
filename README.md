# 💰 BudgetBuddy

AI-powered expense tracking and budgeting app with automatic CSV analysis for any bank statement format.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)
![React](https://img.shields.io/badge/React-18-61dafb)
![Node.js](https://img.shields.io/badge/Node.js-20-green)

## ✨ Features

### 🤖 AI-Powered CSV Analysis
- **Universal Bank Support** - Works with ANY bank CSV format (Maybank, Sberbank, BCA, etc.)
- **Smart Column Detection** - AI automatically identifies date, description, amount columns
- **Multi-Currency Support** - USD, IDR, RUB, EUR with real-time exchange rates
- **Number Format Recognition** - Handles both US (1,000.00) and EU (1.000,00) formats

### 💱 Currency Conversion
- Real-time exchange rates from exchangerate-api.com
- 24-hour caching for performance
- Displays both original and converted amounts
- Preserves original currency information

### 📊 Transaction Management
- Automatic categorization with AI suggestions
- Manual category assignment and learning
- Merchant name extraction
- Income/expense classification
- Transaction history and analytics

### 🔐 Security & Privacy
- **BYOK** (Bring Your Own Key) - Use your own AI API keys
- End-to-end encryption for sensitive data
- Secure session management
- PostgreSQL with Neon for data storage

### 🤝 Couple Budgeting
- Share budgets with partner
- Joint transaction tracking
- Individual and combined analytics
- Privacy settings per user

### 📱 Telegram Bot Integration
- Upload statements via Telegram
- Quick transaction queries
- Budget notifications
- Mobile-first experience

## 🚀 Tech Stack

### Frontend
- **React 18** with TypeScript
- **TailwindCSS** for styling
- **shadcn/ui** component library
- **TanStack Query** for data fetching
- **Vite** for fast builds

### Backend
- **Node.js 20** with Express
- **TypeScript** for type safety
- **PostgreSQL** (Neon) for database
- **Drizzle ORM** for type-safe queries
- **Anthropic Claude** for AI analysis

### Infrastructure
- Repository pattern for clean architecture
- Middleware-based authentication
- RESTful API design
- File upload handling with Multer

## 📦 Installation

### Prerequisites
- Node.js 20+
- PostgreSQL database (or Neon account)
- Anthropic API key (for AI features)

### Setup

1. **Clone the repository**
```bash
git clone https://github.com/MrKraft22/testrellgen.git
cd testrellgen
```

2. **Install dependencies**
```bash
npm install
```

3. **Configure environment**
```bash
cp .env.example .env
```

Edit `.env` with your credentials:
```env
# Database
DATABASE_URL=postgresql://user:pass@host/db

# Security
SESSION_SECRET=your-secret-key-min-32-chars
ENCRYPTION_KEY=64-char-hex-key

# AI (Optional - for CSV analysis)
ANTHROPIC_API_KEY=sk-ant-api03-...
ANTHROPIC_MODEL=claude-sonnet-4-5

# Telegram (Optional)
TELEGRAM_BOT_TOKEN=your-bot-token
```

4. **Generate encryption key**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

5. **Run database migrations**
```bash
npm run db:push
```

6. **Start development server**
```bash
npm run dev
```

Visit http://localhost:3000

## 🎯 Usage

### Upload Bank Statement

1. Navigate to **Statement Uploads** page
2. Drag & drop or select CSV file
3. Click **Analyze** - AI will detect structure
4. Review and categorize transactions
5. Import to your budget

### Supported CSV Formats

BudgetBuddy works with **any** CSV format thanks to AI column detection:

#### Example 1: Maybank (Malaysia)
```csv
date,description,debit,credit,balance
01/09/2025,GOPAY,"-3.000,00","0,00","13.115.182,27"
```

#### Example 2: Sberbank (Russia)
```csv
Дата,Описание,Сумма,Валюта
01.09.2025,Покупка в магазине,-1500.50,RUB
```

#### Example 3: US Bank
```csv
Date,Merchant,Amount,Type
09/01/2025,Starbucks,-5.75,Debit
```

**All formats work automatically!** 🎉

### API Keys (BYOK System)

#### Option 1: User Settings
1. Go to **Settings** → **AI API Keys**
2. Enter your Anthropic API key
3. Save

#### Option 2: Environment Variable
Add to `.env`:
```env
ANTHROPIC_API_KEY=sk-ant-api03-your-key
```

### Free API Credits
Anthropic provides **$5 free credits** = ~3,300 CSV files analyzed! 💵

## 🏗️ Project Structure

```
BudgetBuddy/
├── client/               # React frontend
│   ├── src/
│   │   ├── components/  # UI components
│   │   ├── pages/       # Page components
│   │   └── lib/         # Utils & config
├── server/              # Express backend
│   ├── routes/          # API endpoints
│   ├── repositories/    # Data access layer
│   ├── services/        # Business logic
│   │   ├── csv-column-mapper.ts  # AI CSV analysis
│   │   ├── ai-insights.ts        # Financial insights
│   │   └── financial-analyzer.ts # Math analytics
│   ├── utils/           # Utilities
│   │   ├── number-parser.ts      # EU/US number parsing
│   │   ├── exchange-rates.ts     # Currency conversion
│   │   ├── encryption.ts         # Data encryption
│   │   └── api-key-resolver.ts   # BYOK system
│   └── middleware/      # Express middleware
├── shared/              # Shared types & schema
└── migrations/          # Database migrations
```

## 🔧 Development

### Run Tests
```bash
# Number parser tests
tsx server/utils/number-parser.ts

# Full test suite (coming soon)
npm test
```

### Build for Production
```bash
npm run build
```

### Database Management
```bash
# Push schema changes
npm run db:push

# Generate migrations
npm run db:generate

# Studio (GUI)
npm run db:studio
```

## 🌐 API Endpoints

### Statements
- `POST /api/statements` - Upload CSV file
- `POST /api/statements/:id/process` - Analyze with AI
- `GET /api/statements` - List user statements
- `DELETE /api/statements/:id` - Delete statement

### Transactions
- `GET /api/transactions` - List transactions
- `POST /api/transactions` - Create transaction
- `PUT /api/transactions/:id` - Update transaction
- `DELETE /api/transactions/:id` - Delete transaction

### AI Analysis
- `POST /api/ai/insights` - Get AI financial insights
- `GET /api/ai/status` - Check AI availability

### Settings
- `GET /api/settings` - Get user settings
- `PUT /api/settings` - Update settings
- `POST /api/settings/api-keys` - Add API key (BYOK)

## 📊 Features in Detail

### AI Column Mapping

The AI analyzes CSV structure and detects:
- Date column & format (DD/MM/YYYY, MM/DD/YYYY, etc.)
- Description/Merchant column
- Amount columns (single or debit/credit split)
- Currency (USD, IDR, RUB, EUR)
- Number format (US: 1,000.00 vs EU: 1.000,00)

**Example AI Response:**
```json
{
  "dateColumn": "date",
  "descriptionColumn": "description",
  "debitColumn": "debit",
  "creditColumn": "credit",
  "currency": "IDR",
  "numberFormat": "EU",
  "dateFormat": "DD/MM/YYYY"
}
```

### Smart Number Parser

Handles regional number formats:
- **EU:** `"3.000,00"` → 3000
- **US:** `"3,000.00"` → 3000
- **No decimals:** `"3.000"` → 3000
- **Negative:** `"-1.500,50"` → -1500.5

### Currency Conversion

Real-time rates with caching:
```typescript
3,000 IDR × (1 / 16,640) = $0.18 USD
```

Display shows:
```
-3,000 IDR  ($0.18)
@ 16,640 IDR/USD
```

## 🤝 Contributing

Contributions are welcome! Please:

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing`)
5. Open Pull Request

## 📝 License

MIT License - see [LICENSE](LICENSE) file

## 👏 Acknowledgments

- [Anthropic Claude](https://anthropic.com) for AI capabilities
- [Neon](https://neon.tech) for serverless PostgreSQL
- [shadcn/ui](https://ui.shadcn.com) for beautiful components
- [exchangerate-api.com](https://exchangerate-api.com) for currency rates

## 📧 Contact

- GitHub: [@MrKraft22](https://github.com/MrKraft22)
- Project: [BudgetBuddy](https://github.com/MrKraft22/testrellgen)

---

**Made with ❤️ and AI**

*BudgetBuddy - Your intelligent money companion*
