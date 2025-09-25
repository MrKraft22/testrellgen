import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import HeaderNavigation from "@/components/header-navigation";
import Dashboard from "@/pages/dashboard";
import PersonalBudgetPage from "@/pages/personal-budget";
import GoalsPage from "@/pages/goals";
import InvitePage from "@/pages/invite";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <div className="min-h-screen bg-gray-50">
      <HeaderNavigation />
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/personal-budget" component={PersonalBudgetPage} />
        <Route path="/goals" component={GoalsPage} />
        <Route path="/invite/:token" component={InvitePage} />
        <Route component={NotFound} />
      </Switch>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
