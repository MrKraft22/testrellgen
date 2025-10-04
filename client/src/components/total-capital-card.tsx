import { useState } from "react";
import { Wallet as WalletIcon, CreditCard, Bitcoin, Banknote, Settings, Gauge } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { CalibrationDialog } from "@/components/calibration-dialog";
import type { Wallet } from "@shared/schema";

interface TotalCapitalCardProps {
  partnerId?: number;
}

export function TotalCapitalCard({ partnerId }: TotalCapitalCardProps) {
  const [isCalibrationOpen, setIsCalibrationOpen] = useState(false);
  const { data: wallets = [], isLoading, error } = useQuery<{ wallets: Wallet[] }, Error, Wallet[]>({
    queryKey: ["/api/wallets"],
    select: (data) => data?.wallets || [],
  });

  // Calculate total capital in USD
  const totalCapital = wallets.reduce((sum, wallet) => {
    return sum + (wallet.isActive ? Number(wallet.balanceUsd || 0) : 0);
  }, 0);

  // Count active wallets
  const activeWalletsCount = wallets.filter((w) => w.isActive).length;

  // Get icon based on wallet type
  const getWalletIcon = (type: string) => {
    switch (type) {
      case "crypto":
        return <Bitcoin className="w-4 h-4" />;
      case "cash":
        return <Banknote className="w-4 h-4" />;
      default:
        return <CreditCard className="w-4 h-4" />;
    }
  };

  return (
    <Card className="border-2 border-blue-300 bg-gradient-to-br from-blue-600 to-blue-700 text-white mb-3 sm:mb-6">
      <CardContent className="p-3 sm:p-4 lg:p-6">
        <div className="flex items-start justify-between mb-4 sm:mb-6">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="p-2 sm:p-3 bg-white/20 rounded-full">
              <WalletIcon className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <p className="text-xs sm:text-sm text-blue-100 mb-1">Общий капитал</p>
              <p className="text-xs text-blue-200">Сумма всех ваших кошельков в долларах США</p>
            </div>
          </div>
          <Link href="/wallets">
            <Button
              variant="ghost"
              size="sm"
              className="text-white/80 hover:text-white hover:bg-white/10 h-8 w-8 sm:h-9 sm:w-9 p-0"
              data-testid="button-manage-wallets"
            >
              <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
            </Button>
          </Link>
        </div>

        <div className="mb-4 sm:mb-6">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2">
            ${totalCapital.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </h2>
          <p className="text-sm text-blue-100">
            {activeWalletsCount} {activeWalletsCount === 1 ? "кошелёк" : activeWalletsCount < 5 ? "кошелька" : "кошельков"}
          </p>
        </div>

        <div className="space-y-2">
          {isLoading ? (
            <div className="text-center py-4 text-blue-100">Загрузка кошельков...</div>
          ) : error ? (
            <div className="text-center py-4">
              <p className="text-red-200 mb-3">Ошибка загрузки кошельков</p>
              <p className="text-xs text-blue-200">{error.message}</p>
            </div>
          ) : wallets.length === 0 ? (
            <div className="text-center py-4">
              <p className="text-blue-100 mb-3">У вас пока нет кошельков</p>
              <Link href="/wallets">
                <Button variant="secondary" size="sm" data-testid="button-create-first-wallet">
                  Создать кошелёк
                </Button>
              </Link>
            </div>
          ) : (
            <>
              {wallets.slice(0, 3).map((wallet) => (
                <div
                  key={wallet.id}
                  className="flex items-center justify-between p-3 bg-white/10 rounded-lg hover:bg-white/20 transition-colors"
                  data-testid={`wallet-item-${wallet.id}`}
                >
                  <div className="flex items-center gap-3 flex-1">
                    <div className="p-2 bg-white/20 rounded-full">
                      {getWalletIcon(wallet.type)}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-sm">{wallet.name}</p>
                      <Badge variant="secondary" className="text-xs bg-white/20 text-white border-white/30">
                        {wallet.currency}
                      </Badge>
                    </div>
                    <div className="text-right">
                      <p className="font-bold">
                        ${Number(wallet.balanceUsd || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                      {wallet.currency !== "USD" && (
                        <p className="text-xs text-blue-200">
                          {Number(wallet.balance).toLocaleString()} {wallet.currency}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              {wallets.length > 3 && (
                <Link href="/wallets">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full mt-2"
                    data-testid="button-view-all-wallets"
                  >
                    Показать все кошельки ({wallets.length})
                  </Button>
                </Link>
              )}
            </>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 mt-4">
          <Link href="/wallets">
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              data-testid="button-add-wallet"
            >
              <WalletIcon className="w-4 h-4 mr-2" />
              Кошельки
            </Button>
          </Link>
          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            onClick={() => setIsCalibrationOpen(true)}
            data-testid="button-calibrate-wallets"
          >
            <Gauge className="w-4 h-4 mr-2" />
            Калибровка
          </Button>
        </div>

        <CalibrationDialog 
          open={isCalibrationOpen}
          onOpenChange={setIsCalibrationOpen}
        />
      </CardContent>
    </Card>
  );
}
