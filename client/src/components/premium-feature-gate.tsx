import { ReactNode } from "react";
import { useSubscription } from "@/hooks/useSubscription";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Lock, Crown } from "lucide-react";
import { useLocation } from "wouter";

interface PremiumFeatureGateProps {
  children: ReactNode;
  featureName: string;
  description?: string;
}

export function PremiumFeatureGate({ children, featureName, description }: PremiumFeatureGateProps) {
  const { isPremium, isLoading } = useSubscription();
  const [, setLocation] = useLocation();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-muted-foreground">Загрузка...</div>
      </div>
    );
  }

  if (!isPremium) {
    return (
      <Card className="border-2 border-yellow-500/20 bg-gradient-to-br from-yellow-50/50 to-amber-50/50 dark:from-yellow-950/20 dark:to-amber-950/20">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-yellow-500/10">
            <Crown className="h-8 w-8 text-yellow-600 dark:text-yellow-500" />
          </div>
          <CardTitle className="flex items-center justify-center gap-2">
            <Lock className="h-5 w-5" />
            {featureName} - Premium Feature
          </CardTitle>
          <CardDescription className="text-base">
            {description || `Upgrade to Premium to unlock ${featureName} and other advanced features.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Button
            onClick={() => setLocation('/settings?tab=subscription')}
            className="w-full bg-gradient-to-r from-yellow-500 to-amber-600 text-white hover:from-yellow-600 hover:to-amber-700"
            data-testid="upgrade-to-premium-button"
          >
            <Crown className="mr-2 h-4 w-4" />
            Upgrade to Premium - $2.99/month
          </Button>
          <div className="text-center text-sm text-muted-foreground">
            Premium includes: AI Analysis, Advanced Reports, Telegram Bot, and more!
          </div>
        </CardContent>
      </Card>
    );
  }

  return <>{children}</>;
}

export function PremiumBadge() {
  const { isPremium } = useSubscription();

  if (!isPremium) return null;

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-yellow-500 to-amber-600 px-2.5 py-0.5 text-xs font-semibold text-white">
      <Crown className="h-3 w-3" />
      Premium
    </span>
  );
}
