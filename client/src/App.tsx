import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ErrorBoundary } from "@/components/error-boundary";
import { useAuth } from "@/hooks/useAuth";
import { useTelegram } from "@/contexts/TelegramContext";
import { TelegramAuthScreen } from "@/components/telegram-auth-screen";
import { useState, useEffect } from "react";
import HeaderNavigation from "@/components/header-navigation";
import Dashboard from "@/pages/dashboard";
import PersonalBudgetPage from "@/pages/personal-budget";
import GoalsPage from "@/pages/goals";
import PlanningPage from "@/pages/planning";
import RecurringTransactionsPage from "@/pages/recurring-transactions";
import WalletsPage from "@/pages/wallets";
import AIAnalysisPage from "@/pages/ai-analysis";
import InvitePage from "@/pages/invite";
import LoginPage from "@/pages/login";
import RegisterPage from "@/pages/register";
import ResetPasswordPage from "@/pages/reset-password";
import TelegramBotPage from "@/pages/telegram-bot";
import SettingsPage from "@/pages/settings";
import CategoriesPage from "@/pages/categories";
import EmailImportsPage from "@/pages/email-imports";
import StatementUploadsPage from "@/pages/statement-uploads";
import NotFound from "@/pages/not-found";

function AuthenticatedRouter() {
  return (
    <div className="min-h-screen bg-gray-50">
      <HeaderNavigation />
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/personal-budget" component={PersonalBudgetPage} />
        <Route path="/wallets" component={WalletsPage} />
        <Route path="/goals" component={GoalsPage} />
        <Route path="/planning" component={PlanningPage} />
        <Route path="/planning/recurring" component={RecurringTransactionsPage} />
        <Route path="/ai-analysis" component={AIAnalysisPage} />
        <Route path="/telegram-bot" component={TelegramBotPage} />
        <Route path="/categories" component={CategoriesPage} />
        <Route path="/email-imports" component={EmailImportsPage} />
        <Route path="/statement-uploads" component={StatementUploadsPage} />
        <Route path="/settings" component={SettingsPage} />
        <Route path="/invite/:token" component={InvitePage} />
        <Route component={NotFound} />
      </Switch>
    </div>
  );
}

function UnauthenticatedRouter() {
  return (
    <Switch>
      <Route path="/login" component={LoginPage} />
      <Route path="/register" component={RegisterPage} />
      <Route path="/reset-password" component={ResetPasswordPage} />
      <Route path="/invite/:token" component={InvitePage} />
      <Route>
        <LoginPage />
      </Route>
    </Switch>
  );
}

function Router() {
  const { isAuthenticated, isLoading } = useAuth();
  const { isTelegramWebApp, initData, isInitialized } = useTelegram();
  const [location, setLocation] = useLocation();
  const [loadingTimeout, setLoadingTimeout] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoadingTimeout(true);
    }, 3000);
    return () => clearTimeout(timer);
  }, []);

  // Priority 1: Show loading spinner while checking auth OR initializing Telegram (max 3 seconds)
  if ((isLoading || !isInitialized) && !loadingTimeout) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  // Priority 2: Telegram Mini App seamless authentication (ONLY if we have initData)
  // If user opened via Telegram Mini App WITH initData but is NOT authenticated
  // → Show seamless auth screen (NO login form!)
  if (isTelegramWebApp && initData && !isAuthenticated) {
    console.log('🚀 Telegram Mini App detected with initData - starting seamless auth');
    return <TelegramAuthScreen initData={initData} />;
  }

  // Priority 3: If user is authenticated but on auth pages, redirect to dashboard
  if (isAuthenticated && (location === "/login" || location === "/register")) {
    setLocation("/");
    return null;
  }

  // Priority 4: Normal routing
  // NOTE: If Telegram WebApp opened without initData (via bot menu), user must login normally
  return isAuthenticated ? <AuthenticatedRouter /> : <UnauthenticatedRouter />;
}

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
