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
import { Eye, EyeOff, Heart, Users, CheckCircle, Shield, Loader2, Send } from "lucide-react";

const registerSchema = z.object({
  name: z.string().min(2, "Имя должно содержать минимум 2 символа"),
  email: z.string().email("Введите корректный email"),
  password: z.string().min(6, "Пароль должен содержать минимум 6 символов"),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Пароли не совпадают",
  path: ["confirmPassword"],
});

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const [, setLocation] = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const { toast } = useToast();
  const { isTelegramWebApp, initData, isInitialized } = useTelegram();
  const [isTelegramAuthenticating, setIsTelegramAuthenticating] = useState(false);

  const form = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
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
        description: error.message || "Не удалось зарегистрироваться через Telegram",
        variant: "destructive",
      });
    },
  });

  // Auto-authenticate with Telegram on mount if in Mini App
  useEffect(() => {
    console.log('Register page - Telegram check:', { 
      isTelegramWebApp, 
      initData, 
      hasInitData: !!initData,
      isInitialized,
    });
    
    if (isInitialized && isTelegramWebApp && initData && !isTelegramAuthenticating) {
      console.log('Starting Telegram auto-registration...');
      setIsTelegramAuthenticating(true);
      telegramAuthMutation.mutate(initData);
    }
  }, [isTelegramWebApp, initData, isInitialized]);

  const registerMutation = useMutation({
    mutationFn: async (data: RegisterForm) => {
      const { confirmPassword, ...registerData } = data;
      return apiRequest("POST", "/api/auth/register", registerData);
    },
    onSuccess: () => {
      toast({
        title: "Регистрация успешна!",
        description: "Добро пожаловать в TogetherBudget",
      });
      // После успешной регистрации сервер автоматически авторизует пользователя
      // Сбрасываем кэш авторизации чтобы загрузить информацию о новом пользователе
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      // Перенаправляем на главную страницу
      setLocation("/");
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка регистрации",
        description: error.message || "Такой email уже используется",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: RegisterForm) => {
    registerMutation.mutate(data);
  };

  // Manual Telegram registration handler
  const handleTelegramRegister = () => {
    console.log('Manual Telegram register clicked');
    
    if (!window.Telegram?.WebApp) {
      toast({
        title: "Telegram недоступен",
        description: "Откройте приложение через Telegram Mini App",
        variant: "destructive",
      });
      return;
    }

    const webApp = window.Telegram.WebApp;
    
    if (!webApp.initData) {
      toast({
        title: "Нет данных авторизации",
        description: "Откройте приложение через t.me/garri_aibot/TogetherBudget",
        variant: "destructive",
      });
      return;
    }

    telegramAuthMutation.mutate(webApp.initData);
  };

  // Show loading screen when Telegram is authenticating
  if (isTelegramAuthenticating) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="text-center py-8">
              <Loader2 className="w-12 h-12 mx-auto mb-4 text-blue-600 animate-spin" />
              <h3 className="text-lg font-semibold mb-2">Создаём ваш аккаунт...</h3>
              <p className="text-sm text-gray-600">
                Регистрация через Telegram
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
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
            <CardTitle className="text-2xl">Создать аккаунт</CardTitle>
            <CardDescription>
              {isTelegramWebApp 
                ? "Зарегистрируйтесь через Telegram или используйте email"
                : "Зарегистрируйтесь для начала работы"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* Telegram registration button (only show in Telegram Web App) */}
            {isTelegramWebApp && (
              <div className="mb-6">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full border-blue-500 text-blue-600 hover:bg-blue-50"
                  onClick={handleTelegramRegister}
                  disabled={telegramAuthMutation.isPending}
                  data-testid="button-telegram-register"
                >
                  {telegramAuthMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Регистрация через Telegram...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4 mr-2" />
                      Зарегистрироваться через Telegram
                    </>
                  )}
                </Button>
                <div className="relative my-6">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-white px-2 text-gray-500">или</span>
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Имя</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="Ваше имя"
                  data-testid="input-name"
                  {...form.register("name")}
                />
                {form.formState.errors.name && (
                  <p className="text-sm text-red-500">
                    {form.formState.errors.name.message}
                  </p>
                )}
              </div>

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
                    placeholder="Минимум 6 символов"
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

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Подтвердите пароль</Label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Повторите пароль"
                    data-testid="input-confirm-password"
                    {...form.register("confirmPassword")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    data-testid="button-toggle-confirm-password"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {form.formState.errors.confirmPassword && (
                  <p className="text-sm text-red-500">
                    {form.formState.errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={registerMutation.isPending}
                data-testid="button-register"
              >
                {registerMutation.isPending ? "Создаем аккаунт..." : "Зарегистрироваться"}
              </Button>
            </form>

            <div className="mt-6 text-center text-sm">
              <span className="text-gray-600">Уже есть аккаунт? </span>
              <Link href="/login">
                <span className="text-blue-600 hover:text-blue-800 font-medium cursor-pointer" data-testid="link-login">
                  Войти
                </span>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Feature highlights */}
        <div className="mt-8 space-y-4">
          <div className="text-center">
            <h3 className="font-medium text-gray-700 mb-3">Что вас ждет:</h3>
            <div className="space-y-2 text-sm text-gray-600">
              <div className="flex items-center justify-center space-x-2">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>Персональный кабинет для отслеживания доходов и расходов</span>
              </div>
              <div className="flex items-center justify-center space-x-2">
                <Heart className="w-4 h-4 text-pink-500" />
                <span>Возможность пригласить партнера для совместного планирования</span>
              </div>
              <div className="flex items-center justify-center space-x-2">
                <Shield className="w-4 h-4 text-blue-500" />
                <span>Интеграция с Telegram для автоматического учета расходов</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}