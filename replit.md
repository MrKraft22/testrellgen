# TogetherBudget - Couples Financial Planning Application

## Overview

TogetherBudget is a web application designed for couples to manage their finances collaboratively. It enables partners to track individual budgets and plan shared financial goals using a split-screen interface. The application aims to provide a clear overview of both partners' financial data alongside a shared goals section for collaborative planning. The business vision is to empower couples with tools for transparent and cooperative financial management, fostering better financial health and goal achievement.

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
- **Currency Conversion**: Multi-currency support (USD, RUB, IDR) with real-time exchange rates, hourly caching, and fallback mechanisms. All amounts are displayed in USD.
- **Security**: Enterprise-grade security with comprehensive user/partner/couple/goal validation, `coupleId` foreign key for ownership tracking, multi-layer authorization, audit logging, enhanced rate limiting, and CSRF protection. Production deployment requires mandatory SESSION_SECRET environment variable. All error responses are sanitized to prevent information leakage (no stack traces or sensitive details exposed).
- **AI Analysis**: Robust AI analysis page with error handling, intelligent data completeness checks, and user guidance. Features AI-powered spending predictions and personalized money-saving tips.
- **Wallet Management System**: Multi-wallet tracking for real capital management across different accounts (bank cards, crypto, cash) with balance monitoring, automatic currency conversion, monthly calibration to detect unaccounted expenses, and historical tracking of capital changes.
- **Recurring Transactions**: Management of recurring income and expenses with partner scoping and tier tracking.
- **Future Purchases (Wishlist)**: Planning system for future purchases with optional target dates. Items without dates appear in "Wishlist" (not counted in calculations), while items with dates appear in "Planned Purchases" section with countdown and amount tracking.
- **Purchase Warning System**: Real-time warning system on Dashboard that alerts users when projected capital is insufficient for planned purchases.
- **Tier System**: Two-tier application model (Basic for individual, Advanced for couples) with UI-level access control and backend validation. Auto-creation of partner record for legacy users without partners to ensure settings API compatibility.
- **Telegram Bot Integration**: Full-featured Telegram bot with interactive UI (Reply Keyboard, inline buttons), OCR receipt recognition, voice recognition, multi-language support, budget management, and gamification.
- **Compact Calendar**: Features ultra-compact design, always-visible income/expense display, and month/week view switcher.
- **Health & Monitoring**: Enhanced /health endpoint with dbLatencyMs, version, queueMode metrics. Automated Telegram alerts for error rates >1% (5min intervals). /admin/metrics endpoint with system stats (uptime, request metrics, error rates, analytics events).
- **Queue System**: Abstracted queue interface with SyncAdapter for MVP (immediate processing). Handlers registered for OCR receipt processing, AI analysis, and notifications. Redis support ready for production.
- **Internationalization**: i18next integration with RU/EN translations. Language switcher in Settings page. Translation coverage for Dashboard, Transactions, and Settings.
- **Analytics**: analyticsEvents table for user action tracking. /admin/metrics endpoint provides 24h/7d/30d event counts alongside system metrics.
- **Progressive Web App (PWA)**: Full PWA support with manifest.json configuration and iOS-specific meta tags. InstallPWA component in Settings provides installation guidance for iPhone users with step-by-step Safari instructions. Dual standalone detection using both navigator.standalone (iOS) and matchMedia (other browsers) ensures proper installed state recognition. Shows success confirmation when installed, installation guide on iOS, and informational message on desktop directing users to iPhone.
- **Password Recovery**: Telegram-based password recovery system eliminates email integration dependency. Users trigger recovery via `/reset_password` bot command, receive secure single-use token (32-byte, 1-hour expiration), and complete password reset on dedicated `/reset-password` frontend page. All reset attempts are audit-logged (PASSWORD_RESET_REQUEST, PASSWORD_RESET events). Token validation ensures user association, expiration checks, and single-use enforcement via `used` flag in `passwordResetTokens` table.
- **Automated Bank Transaction Import**: Gmail-based transaction import system for Maybank Indonesia with period selection and smart caching. Features AI-powered email parsing (Anthropic Claude), automatic IDR→USD currency conversion, intelligent merchant categorization with machine learning, duplicate detection via email ID tracking, and background processing (15-minute intervals). Transactions marked with source="gmail" and needsReview flag for user verification. Merchant category learning remembers user's category assignments for future auto-categorization. **Period Selection**: Manual imports support flexible time ranges (unread only, last week/month/3 months/year, or custom date range) with Gmail API date filtering (after:/before: operators, inclusive end dates). **Smart Caching**: Import log deduplication by emailId prevents re-parsing successfully processed emails, automatically retries previously failed emails, and provides detailed statistics (total emails, cached, processed, failed, retried). ForceReparse option available to override cache for troubleshooting. **Gmail Integration**: Connection status check via `/api/gmail/status` endpoint; Email Imports page displays alert with "Connect Gmail" button when Gmail is not connected, linking to Replit integration setup.
- **Bank Statement File Upload**: Direct file upload system for bank statements with multi-format support (PDF, CSV, Excel). Features intelligent parsing with dual-mode processing: AI-powered analysis via Anthropic Claude for complex formats, and simple CSV parser fallback for standard CSV files when AI is unavailable. **File Processing**: Drag-and-drop or click-to-upload interface with 10MB size limit, real-time processing status updates (processing/processed/failed), and transaction count display. **CSV Parser**: Smart column detection by header names (date, description, amount, currency), automatic type inference (income vs expense based on sign), and immediate processing without API dependencies. **Upload Management**: Upload history table with status badges, auto-refresh every 3 seconds during processing, and detailed error messages for failed uploads. Transactions marked with source="statement_upload" for tracking. Accessible via user menu dropdown and mobile navigation.

### System Design Choices
- **Database Schema**: Thirteen main tables: `users`, `dailyTransactions`, `goals`, `goalItems`, `wallets`, `calibrations`, `recurringTransactions`, `futurePurchases`, `analyticsEvents`, `passwordResetTokens`, `merchantCategories`, `gmailImportLog`, `statementUploads`.
- **Data Flow**: User input for financial data, real-time calculations, collaborative goal creation, contribution tracking, progress monitoring, wallet calibration workflow, automated recurring transaction processing, future purchase planning with wishlist/planned categorization, and analytics event tracking.
- **Modularity**: Refactored Telegram bot parser into modular components for maintainability and testability. Queue system with handler registration pattern for extensibility.
- **System Categories**: Support for global system categories with CHECK constraints to prevent deletion/modification.
- **MVP Infrastructure**: Development-first approach with sync queue adapter, health monitoring, i18n foundation, and analytics framework. Production-ready interfaces for Redis queue, Grafana observability, and feature flags.

## External Dependencies

- **@neondatabase/serverless**: For serverless PostgreSQL database connection.
- **drizzle-orm**: Type-safe ORM for database interactions.
- **@tanstack/react-query**: For server state management in the frontend.
- **@radix-ui/***: Accessible UI component primitives.
- **tailwindcss**: Utility-first CSS framework.
- **ExchangeRate-API**: For real-time currency exchange rates.
- **Anthropic API**: For AI analysis functionality, OCR receipt recognition, and bank transaction email parsing.
- **OpenAI API**: For voice-to-text transcription using Whisper model.
- **Gmail API**: For automated Maybank transaction email import via Replit connector integration.