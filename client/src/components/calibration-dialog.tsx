import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { CreditCard, Bitcoin, Banknote, AlertCircle } from "lucide-react";
import type { Wallet } from "@shared/schema";

interface CalibrationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CalibrationDialog({ open, onOpenChange }: CalibrationDialogProps) {
  const { toast } = useToast();
  const [walletBalances, setWalletBalances] = useState<Record<number, string>>({});
  
  const { data: wallets = [], isLoading } = useQuery<{ wallets: Wallet[] }, Error, Wallet[]>({
    queryKey: ["/api/wallets"],
    select: (data) => (data?.wallets || []).filter(w => w.isActive),
    enabled: open,
  });

  useEffect(() => {
    if (wallets.length > 0 && Object.keys(walletBalances).length === 0) {
      const initialBalances: Record<number, string> = {};
      wallets.forEach(wallet => {
        initialBalances[wallet.id] = wallet.balance;
      });
      setWalletBalances(initialBalances);
    }
  }, [wallets, walletBalances]);

  const calibrateMutation = useMutation({
    mutationFn: async (walletsToCalibrate: Array<{ walletId: number; actualBalance: string }>) => {
      const results = await Promise.all(
        walletsToCalibrate.map(({ walletId, actualBalance }) =>
          apiRequest("POST", "/api/calibrations", {
            walletId,
            actualBalance,
            date: new Date().toISOString().split('T')[0],
          })
        )
      );
      return results;
    },
    onSuccess: (results: any[]) => {
      const unaccountedCount = results.filter(r => r.unaccountedTransactionId).length;
      
      queryClient.invalidateQueries({ queryKey: ["/api/wallets"] });
      queryClient.invalidateQueries({ queryKey: ["/api/calibrations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/daily-transactions"] });
      
      toast({
        title: "Калибровка выполнена!",
        description: unaccountedCount > 0
          ? `Откалибровано ${results.length} кошельков. Создано ${unaccountedCount} транзакций с неучтёнными расходами.`
          : `Откалибровано ${results.length} кошельков.`,
      });
      
      onOpenChange(false);
      setWalletBalances({});
    },
    onError: (error: Error) => {
      toast({
        title: "Ошибка калибровки",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleCalibrate = () => {
    const walletsToCalibrate = wallets
      .filter(wallet => {
        const currentBalance = parseFloat(wallet.balance);
        const newBalance = parseFloat(walletBalances[wallet.id] || wallet.balance);
        return Math.abs(currentBalance - newBalance) > 0.01;
      })
      .map(wallet => ({
        walletId: wallet.id,
        actualBalance: walletBalances[wallet.id],
      }));

    if (walletsToCalibrate.length === 0) {
      toast({
        title: "Нет изменений",
        description: "Вы не изменили ни одного баланса",
        variant: "destructive",
      });
      return;
    }

    calibrateMutation.mutate(walletsToCalibrate);
  };

  const getWalletIcon = (type: string) => {
    switch (type) {
      case "crypto": return <Bitcoin className="w-4 h-4" />;
      case "cash": return <Banknote className="w-4 h-4" />;
      default: return <CreditCard className="w-4 h-4" />;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Калибровка кошельков</DialogTitle>
          <DialogDescription>
            Введите актуальные балансы ваших кошельков. Если баланс отличается от текущего, 
            разница будет учтена как неучтённые расходы.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="py-8 text-center text-muted-foreground">
            Загрузка кошельков...
          </div>
        ) : wallets.length === 0 ? (
          <div className="py-8 text-center">
            <AlertCircle className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-muted-foreground">У вас нет активных кошельков</p>
          </div>
        ) : (
          <div className="space-y-4 py-4">
            {wallets.map((wallet) => (
              <div key={wallet.id} className="p-4 border rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-full">
                      {getWalletIcon(wallet.type)}
                    </div>
                    <div>
                      <p className="font-medium">{wallet.name}</p>
                      <Badge variant="secondary" className="text-xs">
                        {wallet.currency}
                      </Badge>
                    </div>
                  </div>
                  <div className="text-right text-sm text-muted-foreground">
                    Текущий: {parseFloat(wallet.balance).toLocaleString()} {wallet.currency}
                  </div>
                </div>
                
                <div>
                  <Label htmlFor={`wallet-${wallet.id}`}>
                    Актуальный баланс ({wallet.currency})
                  </Label>
                  <Input
                    id={`wallet-${wallet.id}`}
                    type="number"
                    step="0.01"
                    value={walletBalances[wallet.id] || wallet.balance}
                    onChange={(e) => setWalletBalances(prev => ({
                      ...prev,
                      [wallet.id]: e.target.value
                    }))}
                    placeholder={`Введите баланс в ${wallet.currency}`}
                    data-testid={`input-calibrate-wallet-${wallet.id}`}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-calibration">
            Отмена
          </Button>
          <Button
            onClick={handleCalibrate}
            disabled={calibrateMutation.isPending || wallets.length === 0}
            data-testid="button-submit-calibration"
          >
            {calibrateMutation.isPending ? "Калибровка..." : "Откалибровать"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
