import { Home, Calendar, Target, MessageSquare, Settings, User, DollarSign, LogOut, Brain, TrendingUp, Tag, Menu, Mail, Upload } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { UserSettings, UpdateUserSettings } from "@shared/schema";

export default function HeaderNavigation() {
  const [location] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
      <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-8">
        <div className="flex items-center justify-between h-12 sm:h-16">
          {/* Logo */}
          <Link href="/">
            <div className="flex items-center space-x-2 cursor-pointer hover:opacity-80 transition-opacity">
              <div className="w-7 h-7 sm:w-8 sm:h-8 bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg flex items-center justify-center">
                <DollarSign className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </div>
              <div>
                <h1 className="text-base sm:text-xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  TogetherBudget
                </h1>
                <p className="text-xs text-gray-500 hidden lg:block">Couples Financial Planning</p>
              </div>
            </div>
          </Link>

          {/* Navigation */}
          <nav className="hidden md:flex items-center space-x-1 ml-8">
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
                <DropdownMenuItem asChild>
                  <Link href="/email-imports">
                    <Mail className="mr-2 h-4 w-4" />
                    <span>Импорт из почты</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/statement-uploads">
                    <Upload className="mr-2 h-4 w-4" />
                    <span>Загрузка выписок</span>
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
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="md:hidden"
                  data-testid="mobile-menu-button"
                >
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[300px]">
                <SheetHeader>
                  <SheetTitle>Меню</SheetTitle>
                  <SheetDescription>
                    Навигация и настройки
                  </SheetDescription>
                </SheetHeader>
                <div className="flex flex-col gap-2 mt-6">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link key={item.path} href={item.path}>
                        <Button
                          variant={item.active ? "secondary" : "ghost"}
                          className={`w-full justify-start min-h-[48px] ${
                            item.active 
                              ? "bg-blue-50 text-blue-700 border border-blue-200" 
                              : "text-gray-600 hover:text-gray-900"
                          }`}
                          onClick={() => setMobileMenuOpen(false)}
                          data-testid={`mobile-nav-${item.path.replace('/', '') || 'home'}`}
                        >
                          <Icon className="w-5 h-5 mr-3" />
                          <span>{item.label}</span>
                          {item.badge && (
                            <Badge variant="secondary" className="ml-auto">
                              {item.badge}
                            </Badge>
                          )}
                        </Button>
                      </Link>
                    );
                  })}
                  
                  <div className="border-t my-4" />
                  
                  <Link href="/settings">
                    <Button
                      variant="ghost"
                      className="w-full justify-start min-h-[48px]"
                      onClick={() => setMobileMenuOpen(false)}
                      data-testid="mobile-nav-settings"
                    >
                      <Settings className="w-5 h-5 mr-3" />
                      <span>Настройки</span>
                    </Button>
                  </Link>
                  
                  <Link href="/telegram-bot">
                    <Button
                      variant="ghost"
                      className="w-full justify-start min-h-[48px]"
                      onClick={() => setMobileMenuOpen(false)}
                      data-testid="mobile-nav-telegram"
                    >
                      <MessageSquare className="w-5 h-5 mr-3" />
                      <span>Telegram Bot</span>
                    </Button>
                  </Link>
                  
                  <Link href="/email-imports">
                    <Button
                      variant="ghost"
                      className="w-full justify-start min-h-[48px]"
                      onClick={() => setMobileMenuOpen(false)}
                      data-testid="mobile-nav-email-imports"
                    >
                      <Mail className="w-5 h-5 mr-3" />
                      <span>Импорт из почты</span>
                    </Button>
                  </Link>
                  
                  <Link href="/statement-uploads">
                    <Button
                      variant="ghost"
                      className="w-full justify-start min-h-[48px]"
                      onClick={() => setMobileMenuOpen(false)}
                      data-testid="mobile-nav-statement-uploads"
                    >
                      <Upload className="w-5 h-5 mr-3" />
                      <span>Загрузка выписок</span>
                    </Button>
                  </Link>
                  
                  <Button
                    variant="ghost"
                    className="w-full justify-start min-h-[48px] text-red-600 hover:text-red-700 hover:bg-red-50"
                    onClick={() => {
                      logoutMutation.mutate();
                      setMobileMenuOpen(false);
                    }}
                    disabled={logoutMutation.isPending}
                    data-testid="mobile-logout-button"
                  >
                    <LogOut className="w-5 h-5 mr-3" />
                    <span>Выйти</span>
                  </Button>
                  
                  <div className="mt-4 p-3 bg-gray-50 rounded-md">
                    <div className="text-xs text-gray-500 mb-1">Аккаунт</div>
                    <div className="text-sm font-medium text-gray-900 truncate">{user?.email}</div>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>

        {/* Mobile Navigation (показывается только на мобильных) */}
        <div className="md:hidden border-t border-gray-200 py-2 overflow-x-auto">
          <div className="flex gap-2 min-w-max px-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.path} href={item.path}>
                  <Button
                    variant={item.active ? "secondary" : "ghost"}
                    className={`flex items-center space-x-2 px-3 py-2 text-sm whitespace-nowrap min-h-[44px] ${
                      item.active 
                        ? "bg-blue-50 text-blue-700" 
                        : "text-gray-600"
                    }`}
                    data-testid={`bottom-nav-${item.path.replace('/', '') || 'home'}`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{item.label}</span>
                    {item.badge && (
                      <Badge variant="secondary" className="ml-1 text-xs">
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