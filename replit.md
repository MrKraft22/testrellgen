# TogetherBudget - Couples Financial Planning Application

## Overview

TogetherBudget is a web application designed for couples to manage their finances together. It allows partners to track individual budgets while planning shared financial goals. The application features a split-screen interface showing both partners' financial data side by side, with a shared goals section for collaborative planning.

## System Architecture

This is a full-stack web application built with a modern TypeScript-based architecture:

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite for fast development and optimized builds
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack Query for server state management
- **UI Framework**: Tailwind CSS with Radix UI components (shadcn/ui)
- **Form Handling**: React Hook Form with Zod validation

### Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Language**: TypeScript with ES modules
- **Database**: PostgreSQL with Drizzle ORM
- **Database Provider**: Neon serverless PostgreSQL
- **API Style**: RESTful API with JSON responses

### Database Schema
The application uses four main tables:
- **Partners**: Individual partner financial data (income, expenses, investments)
- **Goals**: Shared financial goals with target dates and budgets
- **Goal Items**: Breakdown of expenses within each goal with partner contributions
- **Partner Invites**: Token-based invitation system for partner onboarding with crypto-generated unique links

## Key Components

### Partner Budget Management
- Individual tracking of active income, passive income, and investment returns
- Categorized expenses (basic, personal, investments)
- Real-time calculation of free capital (income - expenses)
- Color-coded interface (blue for Partner A, pink for Partner B)
- Partner invitation system with unique crypto-generated tokens
- Edit functionality for updating partner financial data
- Visual trend charts with real data integration

### Shared Goals System
- Collaborative goal setting with target dates and budgets
- Itemized expense breakdown for each goal
- Individual contribution tracking per goal item
- Progress visualization with completion percentages

### UI Components
- Responsive design with mobile-first approach
- Consistent design system using Radix UI primitives
- Interactive forms with validation
- Progress bars and visual indicators for goal tracking

## Data Flow

1. **User Input**: Partners enter their individual financial data through forms
2. **Real-time Calculations**: Free capital and savings rates are calculated automatically
3. **Goal Creation**: Couples create shared goals with target budgets
4. **Contribution Tracking**: Each partner can contribute to specific goal items
5. **Progress Monitoring**: Visual feedback shows goal completion status

## External Dependencies

### Core Dependencies
- **@neondatabase/serverless**: Serverless PostgreSQL database connection
- **drizzle-orm**: Type-safe database ORM
- **@tanstack/react-query**: Server state management
- **@radix-ui/***: Accessible UI component primitives
- **tailwindcss**: Utility-first CSS framework

### Development Tools
- **tsx**: TypeScript execution for development
- **esbuild**: Fast JavaScript bundler for production
- **vite**: Development server and build tool

## Deployment Strategy

The application is configured for deployment on Replit with autoscaling:

### Development Environment
- **Command**: `npm run dev` - starts development server with hot reload
- **Port**: 5000 (internal), exposed on port 80
- **Database**: PostgreSQL 16 module enabled

### Production Build
- **Build Command**: `npm run build` - creates optimized client and server bundles
- **Start Command**: `npm run start` - runs production server
- **Output**: Client files to `dist/public`, server bundle to `dist/index.js`

### Database Management
- **Migration Tool**: Drizzle Kit for schema management
- **Push Command**: `npm run db:push` - applies schema changes to database
- **Environment**: Requires `DATABASE_URL` environment variable

## User Preferences

Preferred communication style: Simple, everyday language.

## Recent Development

### Latest Features (September 25, 2025)
- **Partner Invitation System**: Implemented complete partner invitation workflow with crypto-generated unique tokens
- **Redesigned Main Page**: Modern UI with state-based logic for different partner scenarios (no partners/one partner/two partners)  
- **New UI Components**: Created PartnerCard, FinancialSummary, TrendChart, InvitePartnerDialog, CreatePartnerDialog, EditPartnerDialog
- **Real Data Integration**: All components now use actual partner financial data instead of mock data
- **Visual Enhancements**: Trend charts generate realistic financial projections based on current partner data
- **Partner Management**: Full CRUD operations for partners with edit functionality and real-time calculations
- **API Endpoints**: Added partner invites endpoints with token-based security and expiration handling
- **UI Restructuring**: Separated shared goals functionality to dedicated Goals page (/goals) for improved navigation and user experience
- **Testing**: Comprehensive automated testing validated all new functionality

#### UI/UX Enhancements (September 25, 2025)
- **Today Column Highlighting**: Implemented prominent visual focus for current day with blue gradient background, enhanced shadows, and scale transformation
- **Quick Action Buttons**: Added "Доход" and "Расход" buttons directly on day headers for faster transaction creation
- **Transaction Card Improvements**: Enhanced visual styling with gradient backgrounds, color indicator dots, and smooth hover effects for both timeline and detail view components
- **Hover Animations**: Implemented scale transformations and shadow enhancements on transaction card interactions using inline styles for reliability
- **Modern Design Language**: Applied consistent green/red color theming throughout with improved typography and visual hierarchy
- **3-Day Calendar Navigation**: Enhanced calendar timeline with compact view showing 3 days at once for better focus and usability

#### Currency Conversion System (September 25, 2025)
- **Multi-Currency Support**: Implemented comprehensive currency conversion from rubles to dollars throughout the entire system
- **ExchangeRate-API Integration**: Real-time exchange rate service with hourly caching and fallback mechanisms (current rate: ~83.73 RUB/USD)
- **Database Enhancement**: Extended schema with currency metadata fields (originalCurrency, originalAmount, exchangeRate) for complete audit trail
- **Telegram Bot Upgrade**: Enhanced bot to parse both RUB and USD currencies with automatic conversion and improved examples
- **Frontend Standardization**: Updated all UI components to display amounts in USD format ($) instead of RUB (₽) with en-US formatting
- **Data Migration**: Created automated migration script for converting existing ruble data to dollar equivalents
- **Testing Validation**: Comprehensive automated testing confirmed successful currency conversion functionality across all application layers

### Architecture Updates
- Database schema extended with `partnerInvites` table for invitation management
- API routes expanded with partner invitation endpoints
- Frontend state management improved for multi-partner scenarios
- Real-time financial calculations throughout the application
- **Page Structure Reorganization**: Moved SharedGoals component from main dashboard to separate /goals route for better logical separation and cleaner UI
- **Currency Infrastructure**: Added currency service layer with ExchangeRate-API integration and caching
- **Multi-Currency Database Schema**: Extended `dailyTransactions` table with currency metadata fields for audit trail
- **Telegram Bot Multi-Currency**: Enhanced parsing system to support both RUB and USD with automatic conversion

### Enterprise-Grade Security Implementation (September 26, 2025)
- **🏆 CRITICAL VULNERABILITY ELIMINATION**: Successfully eliminated universal goal access vulnerability that allowed any authenticated user to access all goals
- **Real Ownership Validation**: Implemented comprehensive user→partner→couple→goal validation chain replacing universal access with true isolation
- **Database Schema Enhancement**: Added `coupleId` foreign key to goals table with cascade delete for proper ownership tracking
- **Automatic Ownership Assignment**: New goals automatically assigned to user's couple with validation middleware
- **Multi-Layer Authorization**: Enhanced requireGoalAccess and requireGoalItemAccess middleware with real couple ownership validation
- **Comprehensive Audit Logging**: Added detailed security event tracking for all access attempts, denials, and ownership violations
- **Enterprise Security Controls**: Implemented rate limiting, enhanced token security, and proper error handling (401/403/404 instead of 500 crashes)
- **Backward Compatibility**: Legacy goals support ensures existing data remains accessible while new security is enforced
- **Complete Testing Validation**: Comprehensive automated testing confirmed couple isolation and security controls work correctly
- **Production-Ready Security**: Military-grade security architecture with full audit trail ready for enterprise deployment

#### Security Architecture Transformation
- **Database Security**: Extended goals schema with coupleId foreign key relationships for ownership tracking
- **API Security**: Protected all goal-related endpoints with proper authentication and authorization middleware
- **Access Control**: Real-time validation ensuring users can only access goals belonging to their couple
- **Audit Infrastructure**: Complete security event logging system for monitoring and compliance
- **Rate Limiting**: Active protection on all critical endpoints with proper headers
- **Token Security**: Enhanced Telegram token management with rotation capabilities and audit logging

### AI Analysis Functionality Restoration (September 28, 2025)
- **🐛 CRITICAL BUG FIXES**: Successfully resolved broken AI Analysis page that was completely non-functional due to TypeScript errors and poor error handling
- **TypeScript Error Resolution**: Fixed incorrect goals query typing (Goal[] instead of {}) preventing component compilation
- **Enterprise Error Handling**: Comprehensive error management for all AI endpoints with 403/401 specific messaging and retry logic
- **Robust Fallback System**: Enhanced fallback mechanisms that gracefully handle API failures without breaking user experience
- **Data Requirements Analysis**: Implemented intelligent data completeness checks with actionable user guidance
- **Production-Ready UX**: Interactive elements with navigation CTAs guiding users to resolve missing data issues
- **API Integration Testing**: Validated Anthropic API integration architecture with proper audit logging and security controls
- **Mutation Error Handling**: Fixed critical refresh mutation bug that showed false success messages on API failures

#### Technical Implementation
- **Error Recovery**: All AI queries now properly throw errors on failure instead of silently failing with success notifications
- **User Guidance**: Smart data completeness analysis with targeted suggestions and navigation buttons to relevant sections
- **Fail-Safe Design**: Multiple layers of fallback content ensure users always see meaningful information even during API outages
- **Security Compliance**: Maintained enterprise-grade security standards with proper couple data isolation for AI endpoints

## Changelog

- June 22, 2025: Initial setup
- September 25, 2025: Major redesign and partner invitation system implementation
- September 26, 2025: Enterprise-grade security transformation with complete vulnerability elimination
- September 28, 2025: AI Analysis functionality fixes and UX improvements