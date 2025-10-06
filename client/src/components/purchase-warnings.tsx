import { useQuery } from "@tanstack/react-query";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, DollarSign } from "lucide-react";
import { format, differenceInCalendarDays, parseISO, startOfDay } from "date-fns";
import { ru } from "date-fns/locale";

interface PurchaseWarningsProps {
  partnerId: number;
}

interface Warning {
  date: string;
  purchases: any[];
  totalAmount: number;
  projectedCapital: number;
  shortage: number;
  daysUntil: number;
}

export function PurchaseWarnings({ partnerId }: PurchaseWarningsProps) {
  // Fetch future purchases
  const { data: futurePurchases = [] } = useQuery<any[]>({
    queryKey: ["/api/planning/future-purchases"],
  });

  // Fetch recurring transactions
  const { data: recurringTransactions = [] } = useQuery<any[]>({
    queryKey: ["/api/planning/recurring-transactions"],
  });

  // Fetch initial capital
  const { data: initialCapitalData } = useQuery<{ initialCapital: number }>({
    queryKey: [`/api/partners/${partnerId}/initial-capital`],
  });

  // Fetch transactions to calculate current capital
  const today = format(new Date(), "yyyy-MM-dd");
  const { data: transactions = [] } = useQuery<any[]>({
    queryKey: [`/api/partners/${partnerId}/transactions?startDate=2020-01-01&endDate=${today}`],
  });

  // Calculate warnings
  const warnings: Warning[] = [];

  if (!initialCapitalData) return null;

  // Calculate current actual capital from transactions
  let currentCapital = initialCapitalData.initialCapital || 0;
  transactions.forEach((tx) => {
    if (tx.partnerId === partnerId) {
      if (tx.type === "income") {
        currentCapital += Number(tx.amount || 0);
      } else if (tx.type === "expense") {
        currentCapital -= Number(tx.amount || 0);
      }
    }
  });

  // Calculate daily average from recurring transactions
  let dailyIncome = 0;
  let dailyExpenses = 0;
  recurringTransactions.forEach((rt: any) => {
    if (rt.partnerId === partnerId && rt.isActive) {
      const monthlyAmount = Number(rt.amount || 0);
      // Normalize to daily amount based on frequency
      // Default to monthly if frequency not specified
      const dailyAmount = monthlyAmount / 30; // Simplified: assuming monthly
      if (rt.type === "income") {
        dailyIncome += dailyAmount;
      } else if (rt.type === "expense") {
        dailyExpenses += dailyAmount;
      }
    }
  });

  const dailyDelta = dailyIncome - dailyExpenses;

  // Normalize today to start of day for accurate calendar day comparisons
  const todayDate = startOfDay(new Date());

  // Check each future purchase with calendar-day filtering
  const activePurchases = futurePurchases.filter(
    (p) => {
      if (!p.targetDate || p.partnerId !== partnerId || !p.isActive || p.isPurchased) {
        return false;
      }
      const purchaseDate = startOfDay(parseISO(p.targetDate));
      return purchaseDate >= todayDate;
    }
  );

  // Sort by target date
  activePurchases.sort((a, b) => a.targetDate.localeCompare(b.targetDate));
  
  // Track cumulative capital incrementally
  let runningCapital = currentCapital;
  let lastDate = todayDate; // Start from today at midnight
  const purchasesByDate = new Map<string, any[]>();

  // Group purchases by normalized calendar date (yyyy-MM-dd)
  activePurchases.forEach((purchase) => {
    const normalizedDate = format(parseISO(purchase.targetDate), "yyyy-MM-dd");
    const existing = purchasesByDate.get(normalizedDate) || [];
    existing.push(purchase);
    purchasesByDate.set(normalizedDate, existing);
  });

  // Check each date
  Array.from(purchasesByDate.entries())
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .forEach(([date, purchases]) => {
      const currentDate = startOfDay(parseISO(date));
      
      // Calculate incremental calendar days since last date
      const deltaDays = Math.max(0, differenceInCalendarDays(currentDate, lastDate));
      
      // Project capital incrementally to this date
      runningCapital = runningCapital + dailyDelta * deltaDays;
      
      // Calculate total purchase amount for this date
      const totalAmount = purchases.reduce((sum, p) => sum + Number(p.amount || 0), 0);
      
      // Calendar days until from today (for display)
      const daysUntilFromToday = differenceInCalendarDays(currentDate, todayDate);
      
      // Check if there's a shortage for the entire date
      if (runningCapital < totalAmount) {
        const displayedProjection = Math.max(0, runningCapital);
        warnings.push({
          date,
          purchases,
          totalAmount,
          projectedCapital: displayedProjection,
          shortage: totalAmount - displayedProjection,
          daysUntil: daysUntilFromToday,
        });
      }
      
      // Update running capital after purchases
      runningCapital = runningCapital - totalAmount;
      
      // Update last date for next iteration
      lastDate = currentDate;
    });

  if (warnings.length === 0) {
    return null;
  }

  return (
    <Card className="border-orange-300 bg-gradient-to-br from-orange-50 to-white dark:from-orange-950 dark:to-gray-900">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-orange-700 dark:text-orange-400">
          <AlertTriangle className="w-5 h-5" />
          Предупреждения о покупках
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {warnings.map((warning, idx) => (
          <Alert key={idx} variant="destructive" className="border-orange-400 bg-orange-50 dark:bg-orange-900/20">
            <AlertTriangle className="h-4 w-4 !text-orange-600" />
            <AlertTitle className="text-orange-800 dark:text-orange-300">
              Недостаточно средств на {format(parseISO(warning.date), "d MMMM yyyy", { locale: ru })}
              {warning.daysUntil > 0 && ` (через ${warning.daysUntil} дн.)`}
            </AlertTitle>
            <AlertDescription className="text-orange-700 dark:text-orange-400 space-y-2">
              <div className="text-sm">
                <span className="font-semibold">Покупки:</span>
                <ul className="list-disc list-inside ml-2 mt-1">
                  {warning.purchases.map((p, i) => (
                    <li key={i}>
                      {p.title} — ${Number(p.amount).toLocaleString()}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 text-xs sm:text-sm font-medium">
                <DollarSign className="w-3 h-3 hidden sm:inline" />
                <span className="break-words">
                  Требуется: ${warning.totalAmount.toLocaleString()} | 
                  Прогноз: ${Number(warning.projectedCapital.toFixed(0)).toLocaleString()} | 
                  Нехватка: ${Number(warning.shortage.toFixed(0)).toLocaleString()}
                </span>
              </div>
            </AlertDescription>
          </Alert>
        ))}
        <p className="text-xs text-gray-600 dark:text-gray-400 mt-2">
          Прогноз основан на текущем капитале и повторяющихся транзакциях.
          Увеличьте доходы или перенесите покупки на более поздние даты.
        </p>
      </CardContent>
    </Card>
  );
}
