import { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Lock, Crown } from "lucide-react";
import { useLocation } from "wouter";
import type { UserSettings } from "../../../shared/schema";

interface PremiumFeatureGateProps {
  children: ReactNode;
  featureName: string;
  description?: string;
}

export function PremiumFeatureGate({ children, featureName, description }: PremiumFeatureGateProps) {
  const { data: settings, isLoading, error } = useQuery<UserSettings>({
    queryKey: ["/api/settings"],
  });
  const [, setLocation] = useLocation();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-muted-foreground">Загрузка...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center p-8">
        <Card className="border-2 border-red-500/20 bg-red-50/50 dark:bg-red-950/20">
          <CardContent className="p-6 text-center">
            <p className="text-red-600 dark:text-red-400">
              Не удалось загрузить настройки. Пожалуйста, обновите страницу.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isAdvanced = settings?.tier === "advanced";

  if (!isAdvanced) {
    return (
      <Card className="border-2 border-purple-500/20 bg-gradient-to-br from-purple-50/50 to-indigo-50/50 dark:from-purple-950/20 dark:to-indigo-950/20">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-purple-500/10">
            <Crown className="h-8 w-8 text-purple-600 dark:text-purple-500" />
          </div>
          <CardTitle className="flex items-center justify-center gap-2">
            <Lock className="h-5 w-5" />
            {featureName} - Продвинутая функция
          </CardTitle>
          <CardDescription className="text-base">
            {description || `Переключитесь на Продвинутый тариф, чтобы разблокировать ${featureName} и другие расширенные функции.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Button
            onClick={() => setLocation('/settings')}
            className="w-full bg-gradient-to-r from-purple-500 to-indigo-600 text-white hover:from-purple-600 hover:to-indigo-700"
            data-testid="upgrade-to-advanced-button"
          >
            <Crown className="mr-2 h-4 w-4" />
            Перейти на Продвинутый тариф
          </Button>
          <div className="text-center text-sm text-muted-foreground">
            Продвинутый тариф включает: AI Анализ, Общие цели, Совместный бюджет и многое другое!
          </div>
        </CardContent>
      </Card>
    );
  }

  return <>{children}</>;
}

export function PremiumBadge() {
  const { data: settings, isLoading, error } = useQuery<UserSettings>({
    queryKey: ["/api/settings"],
  });

  if (isLoading || error || settings?.tier !== "advanced") return null;

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-purple-500 to-indigo-600 px-2.5 py-0.5 text-xs font-semibold text-white">
      <Crown className="h-3 w-3" />
      Продвинутый
    </span>
  );
}
