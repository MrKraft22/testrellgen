import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useTelegram } from "@/contexts/TelegramContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "wouter";
import { Eye, EyeOff, Heart, Users, Loader2, Send } from "lucide-react";

const loginSchema = z.object({
  email: z.string().email("Введите корректный email"),
  password: z.string().min(6, "Пароль должен содержать минимум 6 символов"),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const [, setLocation] = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const { toast } = useToast();
  const { isTelegramWebApp, initData, isInitialized } = useTelegram();
  const [isTelegramAuthenticating, setIsTelegramAuthenticating] = useState(false);

  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  // Telegram authentication mutation
  const telegramAuthMutation = useMutation({
    mutationFn: async (initData: string) => {
      return apiRequest("POST", "/api/auth/telegram", { initData });
    },
    onSuccess: (data: any) => {
      toast({
        title: data.isNewUser ? "Добро пожаловать!" : "С возвращением!",
        description: data.isNewUser 
          ? "Ваш аккаунт успешно создан через Telegram" 
          : "Вы авторизовались через Telegram",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      setLocation("/");
    },
    onError: (error: any) => {
      setIsTelegramAuthenticating(false);
      toast({
        title: "Ошибка Telegram авторизации",
        description: error.message || "Не удалось войти через Telegram",
        variant: "destructive",
      });
    },
  });

  // Auto-authenticate with Telegram on mount if in Mini App
  useEffect(() => {
    console.log('Login page - Telegram check:', { 
      isTelegramWebApp, 
      initData, 
      hasInitData: !!initData,
      isInitialized,
    });
    
    if (isInitialized && isTelegramWebApp && initData && !isTelegramAuthenticating) {
      console.log('Starting Telegram authentication...');
      setIsTelegramAuthenticating(true);
      telegramAuthMutation.mutate(initData);
    }
  }, [isTelegramWebApp, initData, isInitialized]);

  const loginMutation = useMutation({
    mutationFn: async (data: LoginForm) => {
      return apiRequest("POST", "/api/auth/login", data);
    },
    onSuccess: () => {
      toast({
        title: "Успешно!",
        description: "Вы авторизовались в системе",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      setLocation("/");
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка входа",
        description: error.message || "Неверный email или пароль",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: LoginForm) => {
    loginMutation.mutate(data);
  };

  // Manual Telegram login handler
  const handleTelegramLogin = () => {
    console.log('Manual Telegram login clicked');
    console.log('window.Telegram:', window.Telegram);
    
    if (!window.Telegram?.WebApp) {
      toast({
        title: "Telegram недоступен",
        description: "Откройте приложение через Telegram Mini App",
        variant: "destructive",
      });
      return;
    }

    const webApp = window.Telegram.WebApp;
    console.log('WebApp initData:', webApp.initData);
    
    if (!webApp.initData) {
      toast({
        title: "Нет данных авторизации",
        description: "Откройте приложение через t.me/garri_aibot/TogetherBudget",
        variant: "destructive",
      });
      return;
    }

    setIsTelegramAuthenticating(true);
    telegramAuthMutation.mutate(webApp.initData);
  };

  // Show loading state while Telegram is initializing or authenticating
  if (!isInitialized || (isTelegramWebApp && isTelegramAuthenticating)) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center p-4">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full mb-4">
            <Loader2 className="w-8 h-8 text-white animate-spin" />
          </div>
          <h2 className="text-2xl font-bold text-gray-800 mb-2">
            {!isInitialized ? 'Инициализация...' : 'Авторизация через Telegram'}
          </h2>
          <p className="text-gray-600">
            Пожалуйста, подождите...
          </p>
        </div>
      </div>
    );
  }

  // Show manual login button in Telegram Mini App if auto-auth didn't work
  if (isTelegramWebApp && !initData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full mb-4 mx-auto">
              <Send className="w-8 h-8 text-white" />
            </div>
            <CardTitle className="text-2xl">Telegram Mini App</CardTitle>
            <CardDescription>
              Для авторизации откройте приложение через Telegram
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
              <h3 className="font-semibold text-sm mb-2 text-blue-900 dark:text-blue-100">
                Как открыть Mini App:
              </h3>
              <ol className="text-sm space-y-2 text-blue-800 dark:text-blue-200">
                <li>1. Откройте Telegram</li>
                <li>2. Найдите бота <code className="bg-blue-100 dark:bg-blue-900 px-2 py-0.5 rounded">@garri_aibot</code></li>
                <li>3. Нажмите кнопку "Menu" или отправьте команду <code className="bg-blue-100 dark:bg-blue-900 px-2 py-0.5 rounded">/start</code></li>
                <li>4. Выберите "TogetherBudget" из меню</li>
              </ol>
            </div>
            
            <div className="text-center text-sm text-muted-foreground">
              <p>Или перейдите по прямой ссылке:</p>
              <a 
                href="https://t.me/garri_aibot/TogetherBudget" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
              >
                t.me/garri_aibot/TogetherBudget
              </a>
            </div>

            <Button 
              variant="outline" 
              className="w-full"
              onClick={() => window.location.reload()}
              data-testid="button-reload"
            >
              Обновить страницу
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }
  
  // Hide email/password form in Telegram Mini App (should never be visible after auto-auth)
  if (isTelegramWebApp) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo and Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full mb-4">
            <Users className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            TogetherBudget
          </h1>
          <p className="text-gray-600 mt-2">
            Планируйте финансы вместе
          </p>
        </div>

        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Вход в аккаунт</CardTitle>
            <CardDescription>
              Войдите в свой личный кабинет
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="your@email.com"
                  data-testid="input-email"
                  {...form.register("email")}
                />
                {form.formState.errors.email && (
                  <p className="text-sm text-red-500">
                    {form.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Пароль</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Введите пароль"
                    data-testid="input-password"
                    {...form.register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    data-testid="button-toggle-password"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {form.formState.errors.password && (
                  <p className="text-sm text-red-500">
                    {form.formState.errors.password.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={loginMutation.isPending}
                data-testid="button-login"
              >
                {loginMutation.isPending ? "Входим..." : "Войти"}
              </Button>
            </form>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-300"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-gray-500">или</span>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={handleTelegramLogin}
              disabled={telegramAuthMutation.isPending}
              data-testid="button-telegram-login"
            >
              <Send className="w-4 h-4 mr-2" />
              {telegramAuthMutation.isPending ? "Авторизация..." : "Войти через Telegram"}
            </Button>

            <div className="mt-6 text-center text-sm">
              <span className="text-gray-600">Нет аккаунта? </span>
              <Link href="/register">
                <span className="text-blue-600 hover:text-blue-800 font-medium cursor-pointer" data-testid="link-register">
                  Зарегистрироваться
                </span>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Feature highlights */}
        <div className="mt-8 text-center">
          <div className="flex items-center justify-center space-x-6 text-sm text-gray-500">
            <div className="flex items-center space-x-1">
              <Heart className="w-4 h-4 text-pink-500" />
              <span>Для пар</span>
            </div>
            <div className="flex items-center space-x-1">
              <Users className="w-4 h-4 text-blue-500" />
              <span>Совместное планирование</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}