# TogetherBudget - Couples Financial Planning Application

## Overview

TogetherBudget is a web application designed for couples to manage their finances collaboratively. It enables partners to track individual budgets and plan shared financial goals using a split-screen interface. The application aims to provide a clear overview of both partners' financial data alongside a shared goals section for collaborative planning. The business vision is to empower couples with tools for transparent and cooperative financial management, fostering better financial health and goal achievement.

## Recent Changes

### October 1, 2025 - Transactions List UI Redesign (Complete)
- ✅ Redesigned RecentTransactionsList with two-column layout separating Income and Expenses
- ✅ Limited display to 5 most recent transactions per column for better readability
- ✅ Added "Show All" button that opens full-screen dialog with complete transaction history
- ✅ Dialog displays all transactions in two columns: Income (left) and Expenses (right)
- ✅ Applied consistent structure to both Actual and Planned transaction tabs
- ✅ Maintained all CRUD operations (confirm, edit, delete) in the compact and expanded views
- ✅ Improved visual hierarchy with color-coded columns (green for income, red for expenses)
- ✅ Enhanced mobile responsiveness with adaptive grid layout

### October 1, 2025 - Enhanced Period Selector with 4 Modes (Complete)
- ✅ Implemented flexible period filtering system with 4 modes: "Сегодня" (Today), "Месяц" (Month), "Всё время" (All time), and "Выбрать период" (Custom range)
- ✅ Created reusable PeriodSelector component with visual button states and calendar dialog for custom date selection
- ✅ Integrated date-fns for consistent date formatting across all period labels
- ✅ Added month navigation (left/right arrows) for Month mode
- ✅ Implemented custom date range picker using shadcn Calendar component with start/end date selection
- ✅ Updated dateRange logic to handle all 4 period types with proper filtering
- ✅ Enhanced DailySummaryCard to display appropriate period labels for all modes
- ✅ Integrated PeriodSelector into both Basic and Advanced tier dashboard layouts
- ✅ Added comprehensive data-testid attributes for all period selector buttons
- ✅ All components responsive with dark mode support

### October 1, 2025 - Dashboard Redesign: Screen 1 with 4 Blocks (Complete)
- ✅ Created 4 new dashboard components for comprehensive financial overview
- ✅ **Block 1: DailySummaryCard** - Shows today's income/expense with quick-add buttons (+ Доход, + Расход)
- ✅ **Block 2: RecentTransactionsList** - Dual-tab interface for actual vs planned transactions with confirm/edit/delete actions
- ✅ **Block 3: CapitalForecastCard** - Growth/decline forecast with percentage indicators and motivational messaging
- ✅ **Block 4: TotalCapitalCard** - Large blue card displaying total capital from active wallets with management access
- ✅ Implemented proper TanStack Query cache invalidation with segmented keys format
- ✅ Added dedicated /wallets route and page for wallet management UI
- ✅ Fixed query key mismatches and recurring transaction type handling
- ✅ Added comprehensive data-testid attributes for all interactive elements
- ✅ Integrated transaction creation dialogs with form validation
- ✅ Implemented planned transaction confirmation workflow
- ✅ All components responsive with dark mode support

### October 1, 2025 - Tier Switcher UX Improvement (Complete)
- ✅ Moved tier switcher from header navigation to Settings page for better discoverability
- ✅ Created dedicated "Тарифный план" section at top of Settings page with visual tier descriptions
- ✅ Added color-coded tier cards: Blue for Basic tier, Purple for Advanced tier
- ✅ Implemented interactive switcher with badge showing active tier
- ✅ Cleaned up header navigation by removing tier switcher (was hidden on mobile, hard to find on desktop)
- ✅ Fixed LSP errors in settings.tsx API response handling
- ✅ Maintained all tier switching functionality with proper cache invalidation and toast notifications

### September 30, 2025 - Capital Growth Chart with Interpolation (Complete)
- ✅ Created capital-growth-chart component with Recharts LineChart integration
- ✅ Implemented calibration data aggregation by date with total balance summation
- ✅ Added linear interpolation between calibration points for smooth daily progression
- ✅ Differentiated calibration points (larger markers) from interpolated points (smaller markers)
- ✅ Implemented trend indicators with percentage and absolute value changes
- ✅ Added responsive tooltip with calibration vs calculated value labels
- ✅ Integrated chart into dashboard after TrendCharts section
- ✅ Conditional rendering based on partner existence

### September 30, 2025 - Tier System & Recurring Transactions (Complete)
- ✅ Implemented tiered application model: Basic (individual) and Advanced (couples) tiers
- ✅ Added tier field to user_settings with CHECK constraint validation
- ✅ Created tier switcher UI with blue (Basic) / purple (Advanced) states
- ✅ Implemented proper cache invalidation and toast feedback for tier changes
- ✅ Hidden all partner functionality (invites, shared goals, partner management) in Basic tier
- ✅ Added tier-specific welcome cards on dashboard with upgrade prompts
- ✅ Created recurring_transactions database table with partner scoping and tier tracking
- ✅ Implemented full CRUD API endpoints (/api/recurring-transactions) with authentication
- ✅ Built comprehensive recurring transactions management page at /planning/recurring
- ✅ Added partner-aware transaction filtering and grouping by partner
- ✅ Implemented transaction type filtering (income/expense/investment)
- ✅ Added complete data-testid instrumentation for testing
- ✅ Fixed partner context handling: creation uses first partner, editing uses correct transaction partner
- ✅ Enhanced security review: proper ownership validation and mutation handling
- ✅ Updated tier switcher location: moved from header to Settings page for better UX (Oct 1, 2025)

### September 30, 2025 - Wallet Management System (Complete)
- ✅ Created database schema for wallets and calibrations tables with coupleId for couple-scoped access
- ✅ Added system category "Неучтённые расходы" for unaccounted expenses tracking
- ✅ Implemented full CRUD API endpoints for wallets (/api/wallets) with authentication and validation
- ✅ Integrated automatic currency conversion (RUB→USD) for wallet balances
- ✅ Added WalletCreatePayload type for type-safe data flow
- ✅ Enhanced audit logging for wallet operations with coupleId tracking
- ✅ Implemented couple-scoped wallet visibility: both partners can view all wallets, but only manage their own
- ✅ Added partner-specific wallet panels in Personal Budget with color-coded headers (blue/pink)
- ✅ Implemented view-only mode: non-owned wallets show without edit/delete buttons
- ✅ Frontend filtering: API returns all couple wallets, component filters by partnerId for display
- ✅ Security model: UI hides affordances based on ownership, backend enforces partner authentication

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

TogetherBudget is a full-stack web application built with a modern TypeScript-based architecture.

### UI/UX Decisions
- **Design Philosophy**: Responsive and mobile-first approach.
- **UI Framework**: Tailwind CSS for utility-first styling combined with Radix UI components (shadcn/ui) for accessible and customizable UI primitives.
- **Color Scheme**: Color-coded interface (blue for Partner A, pink for Partner B) for visual differentiation.
- **Visualizations**: Integration of visual trend charts, progress bars, and indicators for goal tracking and financial projections.
- **Interaction**: Interactive forms with validation, smooth hover effects, and quick action buttons.

### Technical Implementations
- **Frontend**: React 18 with TypeScript, Vite for bundling, Wouter for routing, and TanStack Query for server state management. Form handling is managed by React Hook Form with Zod validation.
- **Backend**: Node.js with Express.js framework, written in TypeScript with ES modules.
- **Database**: PostgreSQL with Drizzle ORM, utilizing Neon serverless PostgreSQL.
- **API Style**: RESTful API with JSON responses.

### Feature Specifications
- **Partner Budget Management**: Tracking of individual income (active, passive, investments), categorized expenses (basic, personal, investments), real-time free capital calculation, and a partner invitation system with crypto-generated tokens. Includes full CRUD operations for partners.
- **Dashboard with Period Filtering**: Transaction-based metrics calculation with period filters (current month, all time) and month navigation. Real-time calculation of income, expenses, and free capital from actual transactions instead of static partner fields.
- **Shared Goals System**: Collaborative goal setting with target dates, budgets, itemized expense breakdowns, and individual contribution tracking per goal item.
- **Currency Conversion**: Multi-currency support (Rubles to Dollars) with real-time exchange rates from ExchangeRate-API, hourly caching, and fallback mechanisms. All amounts are displayed in USD.
- **Security**: Enterprise-grade security with comprehensive user→partner→couple→goal validation, `coupleId` foreign key for ownership tracking, multi-layer authorization, audit logging, rate limiting, and enhanced token security.
- **AI Analysis**: Robust AI analysis page with error handling, intelligent data completeness checks, and user guidance.
- **Wallet Management System**: Multi-wallet tracking system for real capital management across different accounts:
  - **Wallet Types**: Support for bank cards, crypto wallets, and cash holdings
  - **Balance Tracking**: Real-time balance monitoring with automatic currency conversion to USD
  - **Calibration System**: Monthly calibration workflow to detect unaccounted expenses by comparing actual balances with calculated projections
  - **Unaccounted Expenses**: Automatic transaction creation for discrepancies using system category "Неучтённые расходы"
  - **Financial Trends**: Historical tracking of actual capital changes over time through calibration snapshots
  - **API Security**: Full CRUD operations with enterprise-grade auth, ownership validation, and audit logging
- **Telegram Bot Integration**: Full-featured Telegram bot with:
  - **Interactive UI**: Reply Keyboard with quick action buttons (💰 Доход, 💸 Расход, 📊 Статистика, ❓ Помощь)
  - **Transaction Management**: Inline buttons for editing categories and deleting transactions
  - **OCR Receipt Recognition**: Photo recognition using Anthropic Claude Vision API for automatic expense extraction from receipts
  - **Voice Recognition**: OpenAI Whisper API integration for speech-to-text transaction parsing
  - **Multi-language Support**: Full support for Russian and English input, written numbers, and automatic currency conversion
  - **Modular Architecture**: Refactored into telegram-config.ts, telegram-parser.ts, and telegram-bot.ts with comprehensive JSDoc documentation
  - **Testing**: 100% test success rate (14/14 parser tests passing)

### System Design Choices
- **Database Schema**: Seven main tables: `Partners`, `Goals`, `Goal Items`, `Partner Invites`, `Wallets`, `Calibrations`, and `Recurring Transactions`.
- **Data Flow**: User input for financial data, real-time calculations (free capital, savings), collaborative goal creation, contribution tracking, progress monitoring, wallet calibration workflow, and automated recurring transaction processing.
- **Modularity**: Refactored Telegram bot parser into modular components (config, parser, bot integration) for maintainability and testability.
- **System Categories**: Support for global system categories (partner_id is null) with CHECK constraints to prevent deletion/modification.
- **Tier System**: Two-tier model (Basic/Advanced) with UI-level access control, backend validation, and tier-specific features.

## External Dependencies

- **@neondatabase/serverless**: For serverless PostgreSQL database connection.
- **drizzle-orm**: Type-safe ORM for database interactions.
- **@tanstack/react-query**: For server state management in the frontend.
- **@radix-ui/***: Accessible UI component primitives.
- **tailwindcss**: Utility-first CSS framework.
- **ExchangeRate-API**: For real-time currency exchange rates.
- **Anthropic API**: For AI analysis functionality and OCR receipt recognition.
- **OpenAI API**: For voice-to-text transcription using Whisper model.