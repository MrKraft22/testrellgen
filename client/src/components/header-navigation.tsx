import { Home, Calendar, Target, MessageSquare, Settings, User, DollarSign, LogOut, Brain, TrendingUp, Tag } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { UserSettings, UpdateUserSettings } from "@shared/schema";

export default function HeaderNavigation() {
  const [location] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();

  // Получаем настройки пользователя для определения tier
  const { data: settings } = useQuery<UserSettings>({
    queryKey: ["/api/settings"],
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/auth/logout");
    },
    onSuccess: () => {
      // Очищаем весь кэш чтобы убрать все аутентифицированные данные
      queryClient.clear();
      toast({
        title: "До свидания!",
        description: "Вы вышли из системы",
      });
    },
  });

  // Мутация для изменения tier
  const updateTierMutation = useMutation({
    mutationFn: async (tier: "basic" | "advanced") => {
      const response = await apiRequest("PUT", "/api/settings", { tier } as UpdateUserSettings);
      return await response.json() as UserSettings;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      const tierName = data.tier === "basic" ? "Базовый" : "Продвинутый";
      toast({
        title: `Тариф изменён на ${tierName}`,
        description: data.tier === "basic" 
          ? "Показаны только основные функции"
          : "Доступен весь функционал приложения",
      });
    },
  });

  const allNavItems = [
    {
      path: "/",
      icon: Home,
      label: "Главная",
      description: "Общий бюджет",
      active: location === "/"
    },
    {
      path: "/personal-budget", 
      icon: Calendar,
      label: "Персональные бюджеты",
      description: "Календарь расходов",
      active: location === "/personal-budget"
    },
    {
      path: "/categories",
      icon: Tag,
      label: "Категории",
      description: "Управление категориями",
      active: location === "/categories"
    },
    {
      path: "/goals",
      icon: Target, 
      label: "Общие цели",
      description: "Совместные планы",
      active: location === "/goals",
      requiresAdvanced: true  // Only show in Advanced tier
    },
    {
      path: "/planning",
      icon: TrendingUp,
      label: "Планирование",
      description: "Прогнозы и планы",
      active: location === "/planning"
    },
    {
      path: "/ai-analysis",
      icon: Brain,
      label: "AI Анализ",
      description: "Умные рекомендации",
      active: location === "/ai-analysis",
      badge: "AI"
    },
    {
      path: "/telegram-bot",
      icon: MessageSquare,
      label: "Telegram Bot",
      description: "Учет расходов",
      active: location === "/telegram-bot",
      badge: "Новый"
    },
    {
      path: "/settings",
      icon: Settings,
      label: "Настройки", 
      description: "Конфигурация",
      active: location === "/settings"
    }
  ];

  // Filter navigation items based on tier
  const navItems = allNavItems.filter(item => {
    if (item.requiresAdvanced) {
      return settings?.tier === "advanced";
    }
    return true;
  });

  return (
    <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/">
            <div className="flex items-center space-x-3 cursor-pointer hover:opacity-80 transition-opacity">
              <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  TogetherBudget
                </h1>
                <p className="text-xs text-gray-500 hidden sm:block">Couples Financial Planning</p>
              </div>
            </div>
          </Link>

          {/* Navigation */}
          <nav className="hidden md:flex items-center space-x-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.path} href={item.path}>
                  <Button
                    variant={item.active ? "secondary" : "ghost"}
                    size="sm"
                    className={`flex items-center space-x-2 px-3 py-2 text-sm font-medium transition-colors ${
                      item.active 
                        ? "bg-blue-50 text-blue-700 border border-blue-200" 
                        : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                    }`}
                    data-testid={`nav-${item.path.replace('/', '') || 'home'}`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="hidden lg:inline">{item.label}</span>
                    {item.badge && (
                      <Badge variant="secondary" className="ml-1 text-xs">
                        {item.badge}
                      </Badge>
                    )}
                  </Button>
                </Link>
              );
            })}
          </nav>

          {/* Tier Switcher */}
          <div className="hidden lg:flex items-center space-x-2 px-4 py-2 bg-gray-50 rounded-lg border border-gray-200">
            <Label 
              htmlFor="tier-switch" 
              className={`text-sm font-medium cursor-pointer transition-colors ${
                settings?.tier === "basic" ? "text-blue-600" : "text-gray-500"
              }`}
            >
              Базовый
            </Label>
            <Switch
              id="tier-switch"
              checked={settings?.tier === "advanced"}
              onCheckedChange={(checked) => updateTierMutation.mutate(checked ? "advanced" : "basic")}
              disabled={updateTierMutation.isPending}
              data-testid="tier-switch"
            />
            <Label 
              htmlFor="tier-switch" 
              className={`text-sm font-medium cursor-pointer transition-colors ${
                settings?.tier === "advanced" ? "text-purple-600" : "text-gray-500"
              }`}
            >
              Продвинутый
            </Label>
          </div>

          {/* Profile/User Area */}
          <div className="flex items-center space-x-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="hidden sm:flex items-center space-x-2" data-testid="user-menu">
                  <User className="w-4 h-4" />
                  <span className="text-sm font-medium">{user?.email}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem asChild>
                  <Link href="/settings">
                    <Settings className="mr-2 h-4 w-4" />
                    <span>Настройки</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/telegram-bot">
                    <MessageSquare className="mr-2 h-4 w-4" />
                    <span>Telegram Bot</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => logoutMutation.mutate()}
                  disabled={logoutMutation.isPending}
                  className="text-red-600 focus:text-red-600"
                  data-testid="logout-button"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Выйти</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Mobile Menu Button */}
            <Button 
              variant="ghost" 
              size="sm" 
              className="md:hidden"
              data-testid="mobile-menu-button"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </Button>
          </div>
        </div>

        {/* Mobile Navigation (показывается только на мобильных) */}
        <div className="md:hidden border-t border-gray-200 py-2">
          <div className="flex flex-wrap gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.path} href={item.path}>
                  <Button
                    variant={item.active ? "secondary" : "ghost"}
                    size="sm"
                    className={`flex items-center space-x-1 px-2 py-1 text-xs ${
                      item.active 
                        ? "bg-blue-50 text-blue-700" 
                        : "text-gray-600"
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{item.label}</span>
                    {item.badge && (
                      <Badge variant="secondary" className="ml-1 text-xs scale-75">
                        {item.badge}
                      </Badge>
                    )}
                  </Button>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
}