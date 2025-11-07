import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Copy, CheckCircle, MessageSquare, Smartphone, Send, Shield, Clock } from "lucide-react";

export default function TelegramBotPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  
  // Fetch authToken from API
  const { data: tokenData, isLoading } = useQuery({
    queryKey: ['/api/auth/telegram-token'],
    queryFn: async () => {
      const res = await apiRequest('GET', '/api/auth/telegram-token');
      return res.json();
    },
    enabled: !!user,
    retry: false
  });
  
  const authToken = tokenData?.authToken;

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast({
        title: "Скопировано!",
        description: "Токен скопирован в буфер обмена",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast({
        title: "Ошибка",
        description: "Не удалось скопировать токен",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full mb-4">
          <MessageSquare className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Telegram Bot</h1>
        <p className="text-gray-600 max-w-2xl mx-auto">
          Автоматически отслеживайте свои расходы через Telegram. 
          Просто отправляйте сообщения боту и он добавит их в ваш бюджет.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Authorization Token Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-green-500" />
              Токен авторизации
            </CardTitle>
            <CardDescription>
              Используйте этот токен для авторизации в Telegram боте
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {authToken ? (
              <>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">
                    Ваш персональный токен:
                  </label>
                  <div className="flex space-x-2">
                    <Input
                      value={authToken}
                      readOnly
                      className="font-mono text-sm"
                      data-testid="auth-token-input"
                    />
                    <Button
                      onClick={() => copyToClipboard(authToken!)}
                      variant="outline"
                      size="icon"
                      data-testid="copy-token-button"
                    >
                      {copied ? (
                        <CheckCircle className="w-4 h-4 text-green-500" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                </div>
                
                <div className="p-3 bg-blue-50 rounded-lg">
                  <p className="text-sm text-blue-800">
                    <strong>Безопасность:</strong> Никому не передавайте этот токен. 
                    Он дает доступ к вашему аккаунту в TogetherBudget.
                  </p>
                </div>
              </>
            ) : (
              <div className="p-3 bg-yellow-50 rounded-lg">
                <p className="text-sm text-yellow-800">
                  <strong>Токен недоступен:</strong> Войдите в аккаунт чтобы получить токен для авторизации в боте.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Setup Instructions Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-blue-500" />
              Как настроить
            </CardTitle>
            <CardDescription>
              Пошаговая инструкция для подключения бота
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-start space-x-3">
                <div className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-sm font-medium">
                  1
                </div>
                <div>
                  <p className="font-medium text-gray-900">Найдите бота</p>
                  <p className="text-sm text-gray-600">
                    Найдите @TogetherBudgetBot в Telegram или перейдите по ссылке
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <div className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-sm font-medium">
                  2
                </div>
                <div>
                  <p className="font-medium text-gray-900">Запустите бота</p>
                  <p className="text-sm text-gray-600">
                    Нажмите "Начать" или отправьте команду /start
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <div className="flex-shrink-0 w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-sm font-medium">
                  3
                </div>
                <div>
                  <p className="font-medium text-gray-900">Авторизуйтесь</p>
                  <p className="text-sm text-gray-600">
                    Используйте команду: <code className="px-1 py-0.5 bg-gray-100 rounded text-xs">/auth {authToken || 'YOUR_TOKEN'}</code>
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <div className="flex-shrink-0 w-6 h-6 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-sm font-medium">
                  ✓
                </div>
                <div>
                  <p className="font-medium text-gray-900">Готово!</p>
                  <p className="text-sm text-gray-600">
                    Теперь вы можете отправлять расходы боту
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Usage Examples Card */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Send className="w-5 h-5 text-purple-500" />
              Примеры использования
            </CardTitle>
            <CardDescription>
              Как отправлять расходы боту
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-3">
                <h4 className="font-medium text-gray-900">Текстовые сообщения:</h4>
                <div className="space-y-2 text-sm">
                  <div className="p-2 bg-gray-50 rounded">
                    <code>"кофе 200₽" или "coffee $5"</code>
                    <p className="text-gray-600 mt-1">→ автоматическая конвертация валют</p>
                  </div>
                  <div className="p-2 bg-gray-50 rounded">
                    <code>"потратил 1500₽ на продукты"</code>
                    <p className="text-gray-600 mt-1">→ автоматический перевод в доллары</p>
                  </div>
                  <div className="p-2 bg-gray-50 rounded">
                    <code>"spent $20 on taxi"</code>
                    <p className="text-gray-600 mt-1">→ поддержка английского языка</p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium text-gray-900">Голосовые сообщения:</h4>
                <div className="space-y-2 text-sm">
                  <div className="p-2 bg-gray-50 rounded">
                    <p className="font-mono text-blue-600">🎙️ "Потратил 200₽ на кофе" или "Spent $5 on coffee"</p>
                    <p className="text-gray-600 mt-1">→ автоматически распознается</p>
                  </div>
                  <div className="p-2 bg-blue-50 rounded">
                    <p className="text-blue-800 text-xs">
                      <strong>Совет:</strong> Говорите четко и упоминайте сумму и товар
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Status Card */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-orange-500" />
              Статус подключения
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg">
              <div className="flex items-center space-x-3">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <div>
                  <p className="font-medium text-green-900">Токен активен</p>
                  <p className="text-sm text-green-700">
                    Ваш аккаунт: {user?.email || "Не авторизован"}
                  </p>
                </div>
              </div>
              <Badge variant="secondary" className="bg-green-100 text-green-800">
                Готов к использованию
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}