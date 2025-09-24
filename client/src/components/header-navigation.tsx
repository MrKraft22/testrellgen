import { Home, Calendar, Target, MessageSquare, Settings, User, DollarSign } from "lucide-react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function HeaderNavigation() {
  const [location] = useLocation();

  const navItems = [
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
      path: "/goals",
      icon: Target, 
      label: "Общие цели",
      description: "Совместные планы",
      active: location === "/goals"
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

          {/* Profile/User Area */}
          <div className="flex items-center space-x-3">
            <Button variant="ghost" size="sm" className="hidden sm:flex items-center space-x-2">
              <User className="w-4 h-4" />
              <span className="text-sm font-medium">Профиль</span>
            </Button>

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