# TogetherBudget - Couples Financial Planning Application

## Overview

TogetherBudget is a web application designed for couples to manage their finances collaboratively. It enables partners to track individual budgets and plan shared financial goals using a split-screen interface. The application aims to provide a clear overview of both partners' financial data alongside a shared goals section for collaborative planning. The business vision is to empower couples with tools for transparent and cooperative financial management, fostering better financial health and goal achievement.

## Recent Changes

### 2025-10-06: Compact Calendar with Month/Week View Switcher
- **Ultra-Compact Calendar Design**: Dramatically reduced font sizes for denser information display
  - Transaction amounts: `text-[10px]` with `leading-3` (previously `text-xs`)
  - Dollar signs: `text-[8px]` (previously `text-[10px]`)
  - Balance badges: `text-[10px]` with tighter padding
  - Reduced cell padding from `p-2` to `p-1.5` for more compact layout
- **Always-Visible Income/Expense Display**: Eliminated conditional rendering
  - Both income and expense values always shown in every cell, even when 0
  - Zero values displayed in gray (`text-gray-400`) instead of hiding
  - Removed "Нет операций" message - replaced with consistent "0$" display
  - Added `truncate` class to prevent text overflow
- **Removed "Сегодня" Badge**: Today's date now only indicated by ring border
  - Blue ring (`ring-2 ring-blue-500`) provides sufficient visual indicator
  - Removed redundant "Сегодня" badge to save space
- **Planned Transactions Removed from Calendar**: Simplified calendar to show only real transactions
  - Filtered out all planned/recurring transactions from day cells
  - Eliminated duplicate transaction counts caused by mixing real and planned
  - Removed "План" badge and all planned transaction styling
  - Transaction counter now accurately reflects only real transactions
- **Month/Week View Switcher**: Added flexible calendar viewing modes
  - Tabs component with "Месяц" and "Неделя" options
  - **Month View**: Traditional full month grid (4-6 weeks)
  - **Week View**: Single week display (Mon-Sun, 7 days)
  - Independent navigation for each mode (prev/next month vs prev/next week)
  - "Сегодня" button adapts to current mode (return to current month/week)
  - Week header shows date range format: "1 дек - 7 дек 2024"
- **Technical Implementation**:
  - Created `getWeekDates()` to generate week date arrays from any date
  - Created `formatWeekRange()` for Russian-localized week range display
  - Added `viewMode` state to CalendarGridView ('month' | 'week')
  - Conditional rendering based on viewMode with shared CalendarDayCell component
  - Mobile-responsive tabs and navigation controls

### 2025-10-06: Currency Selection with Preference Persistence
- **Multi-Currency Transaction Input**: Users can now create transactions in USD, RUB, or IDR
  - Added currency selector to transaction form with flags and currency symbols (💵 USD, ₽ RUB, 💴 IDR)
  - Currency preference automatically persists to user settings
  - Next transaction form open pre-fills with last selected currency for faster input
- **Automatic Currency Conversion**: Backend seamlessly handles currency conversion
  - Non-USD amounts automatically convert to USD using live exchange rates
  - Stores originalCurrency, originalAmount, and exchangeRate for audit trail
  - Leverages existing currency-service.ts for RUB/IDR conversion
- **User Settings Integration**: Added preferredCurrency field to user_settings table
  - Default: USD
  - API: PUT /api/settings saves preference, GET /api/settings retrieves it
  - Updates via handleCurrencyChange immediately save to backend
- **Mobile-Optimized UI**: Currency Select has 44px touch target (h-11 sm:h-12) for accessibility
- **Technical Implementation**:
  - Extended TransactionFormData interface with currency field
  - Modified POST /api/partners/:partnerId/transactions to handle originalCurrency
  - Updated insertUserSettingsSchema with preferredCurrency validation

### 2025-10-05: Enhanced Telegram Bot with Budget Management, AI Analysis & Gamification
- **Budget Management System**: Full budget limit management via Telegram commands
  - `/budget <category> <limit>`: Set monthly spending limits per category
  - `/budgets`: View all budget limits with current spending and percentages
  - Automatic 80%/100% threshold notifications with month-based deduplication
  - Real-time currentSpent and percentageUsed tracking via direct database updates
  - Telegram notification toggles per budget limit
- **AI-Powered Analysis**: Integrated Anthropic Claude for intelligent financial insights
  - `/analyze`: Comprehensive AI analysis with insights, recommendations, and expense optimization suggestions
  - `/predict`: AI-powered spending predictions and personalized money-saving tips
  - Uses last 3-6 months of transaction history for deep pattern analysis
  - Redacted sensitive data before AI processing for privacy
- **Auto-Achievement System**: Gamification integrated into transaction flow
  - Automatic achievement checking after every expense creation
  - Real-time Telegram notifications when achievements are unlocked
  - Integration with GamificationService for progress tracking
- **Updated Bot Commands**: Enhanced /help with all new features
  - Analytics suite: /stats, /week, /month, /year, /compare, /trends, /categories
  - AI Analysis: /analyze, /predict
  - Budget Management: /budget, /budgets
  - Gamification: /achievements, /challenges, /streaks
- **Technical Implementation**:
  - Created checkBudgetLimitsAndNotify helper with proper month-based notification logic
  - All amounts normalized to USD at storage level (transactions and budgets)
  - Direct db.update() for budget tracking fields to maintain state accuracy
  - Non-blocking achievement checks to maintain transaction performance

### 2025-10-04: Comprehensive Mobile Optimization for Telegram WebApp
- **Complete mobile adaptation**: All pages and components optimized for mobile Telegram WebApp experience
- **Responsive design pattern**: Applied consistent mobile-first approach with Tailwind breakpoints (sm:, lg:)
  - Base mobile: minimal padding (p-2, py-3), smaller text (text-xl), compact icons (w-4 h-4)
  - Small screens (sm:): moderate padding (p-4, py-6), medium text (text-2xl), standard icons (w-5 h-5)
  - Large screens (lg:): full desktop padding (p-6, py-8), large text (text-3xl), full icons (w-6 h-6)
- **Optimized components**:
  - Header Navigation: Reduced height, horizontal scroll for nav items, responsive sizing
  - Period Selector: Vertical stacking on mobile, compact button sizes, responsive date picker
  - Dashboard Cards: DailySummaryCard, CapitalForecastCard, TotalCapitalCard with responsive padding/text
  - All page headers: Flexible column layout, adaptive spacing, mobile-friendly buttons
- **Adapted pages**: Dashboard (both Basic/Advanced tiers), Personal Budget, Goals, Planning, Wallets, AI Analysis, Settings
- **Tab navigation**: Shortened labels on mobile with hidden text (e.g., "Кал." vs "Календарь")
- **Touch targets**: Increased button sizes on mobile for better touch interaction
- **Spacing optimization**: Reduced gaps and margins (gap-3 sm:gap-4 lg:gap-6) for compact mobile layout

### 2025-10-04: Seamless Telegram Mini App Authentication
- **Zero-friction login**: Telegram Mini App users now authenticate automatically at Router level in App.tsx
- **Created TelegramAuthScreen**: Loading component shown during automatic authentication
- **Simplified login/register pages**: Removed Telegram auth logic - these pages now handle only email/password authentication
- **Architecture improvement**: Telegram authentication interceptor added BEFORE routing to provide seamless UX
- **User experience**: Telegram users see "Authenticating..." then directly enter dashboard with no form interaction
- **Fixed calendar UI**: Removed `align="start"` from calendar popovers in recurring transaction and future purchase forms to prevent jumping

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
- **Partner Budget Management**: Tracking of individual income and expenses, real-time free capital calculation, and a partner invitation system.
- **Dashboard with Period Filtering**: Transaction-based metrics calculation with flexible period filters (Today, Month, All time, Custom range) and month navigation.
- **Shared Goals System**: Collaborative goal setting with target dates, budgets, itemized expense breakdowns, and individual contribution tracking.
- **Currency Conversion**: Multi-currency support (Rubles to Dollars) with real-time exchange rates, hourly caching, and fallback mechanisms. All amounts are displayed in USD.
- **Security**: Enterprise-grade security with comprehensive user/partner/couple/goal validation, `coupleId` foreign key for ownership tracking, multi-layer authorization, audit logging, rate limiting, and enhanced token security.
- **AI Analysis**: Robust AI analysis page with error handling, intelligent data completeness checks, and user guidance.
- **Wallet Management System**: Multi-wallet tracking for real capital management across different accounts (bank cards, crypto, cash) with balance monitoring, automatic currency conversion, monthly calibration to detect unaccounted expenses, and historical tracking of capital changes.
- **Recurring Transactions**: Management of recurring income and expenses with partner scoping and tier tracking.
- **Future Purchases (Wishlist)**: Planning system for future purchases with optional target dates. Items without dates appear in "Wishlist" (not counted in calculations), while items with dates appear in "Planned Purchases" section with countdown and amount tracking. Supports create, edit, and delete operations with full audit logging.
- **Purchase Warning System**: Real-time warning system on Dashboard that alerts users when projected capital is insufficient for planned purchases. Uses incremental projection logic based on current capital and recurring transactions. Groups warnings by date (one alert per date with list of purchases), displays projected capital vs. required amount, and calculates shortage. Features calendar-day normalization for accurate date handling and prevents double-counting in capital projections.
- **Tier System**: Two-tier application model (Basic for individual, Advanced for couples) with UI-level access control and backend validation.
- **Telegram Bot Integration**: Full-featured Telegram bot with interactive UI (Reply Keyboard, inline buttons), OCR receipt recognition (Anthropic Claude Vision API), voice recognition (OpenAI Whisper API), and multi-language support (Russian, English).

### System Design Choices
- **Database Schema**: Eight main tables: `Partners`, `Goals`, `Goal Items`, `Partner Invites`, `Wallets`, `Calibrations`, `Recurring Transactions`, and `Future Purchases`.
- **Data Flow**: User input for financial data, real-time calculations, collaborative goal creation, contribution tracking, progress monitoring, wallet calibration workflow, automated recurring transaction processing, and future purchase planning with wishlist/planned categorization.
- **Modularity**: Refactored Telegram bot parser into modular components for maintainability and testability.
- **System Categories**: Support for global system categories with CHECK constraints to prevent deletion/modification.

## External Dependencies

- **@neondatabase/serverless**: For serverless PostgreSQL database connection.
- **drizzle-orm**: Type-safe ORM for database interactions.
- **@tanstack/react-query**: For server state management in the frontend.
- **@radix-ui/***: Accessible UI component primitives.
- **tailwindcss**: Utility-first CSS framework.
- **ExchangeRate-API**: For real-time currency exchange rates.
- **Anthropic API**: For AI analysis functionality and OCR receipt recognition.
- **OpenAI API**: For voice-to-text transcription using Whisper model.