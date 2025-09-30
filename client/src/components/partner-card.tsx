import { UserPlus, Settings } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useMemo } from "react";
import type { Partner } from "@shared/schema";

interface PartnerCardProps {
  partner: Partner | null;
  partnerType: "A" | "B";
  onInvite?: () => void;
  onSettings?: () => void;
}

export default function PartnerCard({ partner, partnerType, onInvite, onSettings }: PartnerCardProps) {
  // 🚀 OPTIMIZATION: Memoize color scheme to prevent recalculation on every render
  const colorScheme = useMemo(() => partnerType === "A" 
    ? { 
        primary: "text-blue-700", 
        bg: "bg-blue-50", 
        border: "border-blue-200",
        gradient: "from-blue-600 to-blue-700"
      }
    : { 
        primary: "text-pink-700", 
        bg: "bg-pink-50", 
        border: "border-pink-200",
        gradient: "from-pink-600 to-pink-700"
      }, [partnerType]);

  if (!partner) {
    return (
      <Card className={`${colorScheme.bg} ${colorScheme.border} border-2 border-dashed`}>
        <CardContent className="p-6 text-center">
          <div className="flex flex-col items-center space-y-4">
            <div className={`w-16 h-16 ${colorScheme.bg} border-2 ${colorScheme.border} border-dashed rounded-full flex items-center justify-center`}>
              <UserPlus className={`w-8 h-8 ${colorScheme.primary}`} />
            </div>
            <div>
              <h3 className={`font-semibold text-lg ${colorScheme.primary}`}>
                {onInvite ? `Пригласить партнера ${partnerType}` : `Персональный бюджет (${partnerType})`}
              </h3>
              <p className="text-gray-600 text-sm mt-1">
                {onInvite 
                  ? "Отправьте приглашение для совместного планирования бюджета"
                  : "Базовый тариф - индивидуальное использование"}
              </p>
            </div>
            {onInvite && (
              <Button 
                onClick={onInvite}
                className={`bg-gradient-to-r ${colorScheme.gradient} hover:opacity-90 text-white`}
                data-testid="button-invite-partner"
              >
                <UserPlus className="w-4 h-4 mr-2" />
                Создать приглашение
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  // 🚀 OPTIMIZATION: Memoize financial calculations to prevent recalculation on every render
  const financialData = useMemo(() => {
    const totalIncome = Number(partner.activeIncome || 0) + 
                       Number(partner.passiveIncome || 0) + 
                       Number(partner.investmentReturns || 0);

    const totalExpenses = Number(partner.basicExpenses || 0) + 
                         Number(partner.personalExpenses || 0) + 
                         Number(partner.investments || 0);

    const freeCapital = totalIncome - totalExpenses;
    
    return { totalIncome, totalExpenses, freeCapital };
  }, [
    partner.activeIncome, 
    partner.passiveIncome, 
    partner.investmentReturns,
    partner.basicExpenses, 
    partner.personalExpenses, 
    partner.investments
  ]);

  const { totalIncome, totalExpenses, freeCapital } = financialData;

  return (
    <Card className="overflow-hidden">
      <div className={`bg-gradient-to-r ${colorScheme.gradient} px-6 py-4`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
              <span className="text-white font-bold text-lg">
                {partner.name[0].toUpperCase()}
              </span>
            </div>
            <div>
              <h2 className="text-white font-semibold text-lg">{partner.name}</h2>
              <div className="flex items-center space-x-2">
                <Badge 
                  variant="secondary" 
                  className="bg-white/20 text-white border-white/30"
                >
                  Partner {partnerType}
                </Badge>
              </div>
            </div>
          </div>
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-white/80 hover:text-white hover:bg-white/10"
            onClick={onSettings}
            data-testid={`partner-settings-${partnerType.toLowerCase()}`}
          >
            <Settings className="w-5 h-5" />
          </Button>
        </div>
      </div>

      <CardContent className="p-6">
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <p className="text-2xl font-bold text-green-600">
              ${totalIncome.toLocaleString()}
            </p>
            <p className="text-sm text-gray-500">Total Income</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-red-600">
              ${totalExpenses.toLocaleString()}
            </p>
            <p className="text-sm text-gray-500">Total Expenses</p>
          </div>
          <div>
            <p className={`text-2xl font-bold ${freeCapital >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
              ${freeCapital.toLocaleString()}
            </p>
            <p className="text-sm text-gray-500">Free Capital</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}