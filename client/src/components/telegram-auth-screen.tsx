import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Send, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface TelegramAuthScreenProps {
  initData: string;
}

export function TelegramAuthScreen({ initData }: TelegramAuthScreenProps) {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [authAttempted, setAuthAttempted] = useState(false);

  const telegramAuthMutation = useMutation({
    mutationFn: async (initData: string) => {
      return apiRequest("POST", "/api/auth/telegram", { initData });
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      setLocation("/");
    },
    onError: (error: any) => {
      console.error('Telegram auth error:', error);
      toast({
        title: "Ошибка авторизации",
        description: error.message || "Не удалось войти через Telegram",
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    if (initData && !authAttempted) {
      setAuthAttempted(true);
      telegramAuthMutation.mutate(initData);
    }
  }, [initData, authAttempted]);

  if (telegramAuthMutation.isError) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-red-100 dark:bg-red-950 rounded-full mb-4 mx-auto">
              <AlertCircle className="w-8 h-8 text-red-600 dark:text-red-400" />
            </div>
            <CardTitle className="text-2xl">Ошибка авторизации</CardTitle>
            <CardDescription>
              Не удалось авторизоваться через Telegram
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-gray-600 dark:text-gray-400 text-center">
              {telegramAuthMutation.error?.message || "Попробуйте перезапустить Mini App"}
            </p>
            <Button
              onClick={() => {
                setAuthAttempted(false);
                telegramAuthMutation.reset();
              }}
              className="w-full"
              data-testid="button-retry-auth"
            >
              <Send className="w-4 h-4 mr-2" />
              Попробовать снова
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 flex items-center justify-center p-4">
      <div className="text-center">
        <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full mb-6 shadow-lg">
          <Loader2 className="w-10 h-10 text-white animate-spin" />
        </div>
        <h2 className="text-3xl font-bold text-gray-800 dark:text-gray-100 mb-3">
          Вход через Telegram
        </h2>
        <p className="text-gray-600 dark:text-gray-400 text-lg">
          Авторизация...
        </p>
        <div className="mt-6 flex items-center justify-center space-x-1">
          <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" style={{ animationDelay: '0ms' }}></div>
          <div className="w-2 h-2 bg-purple-500 rounded-full animate-pulse" style={{ animationDelay: '150ms' }}></div>
          <div className="w-2 h-2 bg-pink-500 rounded-full animate-pulse" style={{ animationDelay: '300ms' }}></div>
        </div>
      </div>
    </div>
  );
}
