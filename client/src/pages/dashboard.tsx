import { useQuery } from "@tanstack/react-query";
import { useState, useMemo, useCallback } from "react";
import { Plus, Users, Target, TrendingUp, Calendar, ChevronLeft, ChevronRight, Settings, Repeat, Edit2, Trash2 } from "lucide-react";
import PartnerCard from "@/components/partner-card";
import FinancialSummary from "@/components/financial-summary";
import TrendChart from "@/components/trend-chart";
import { CapitalGrowthChart } from "@/components/capital-growth-chart";
import { CapitalTrendIndicator } from "@/components/capital-trend-indicator";
import InvitePartnerDialog from "@/components/invite-partner-dialog";
import CreatePartnerDialog from "@/components/create-partner-dialog";
import EditPartnerDialog from "@/components/edit-partner-dialog";
import { WelcomeTour } from "@/components/welcome-tour";
import { DashboardSkeleton } from "@/components/skeletons";
import { useOnboarding } from "@/hooks/useOnboarding";
import { useAuth } from "@/hooks/useAuth";
import { DailySummaryCard } from "@/components/daily-summary-card";
import { RecentTransactionsList } from "@/components/recent-transactions-list";
import { CapitalForecastCard } from "@/components/capital-forecast-card";
import { TotalCapitalCard } from "@/components/total-capital-card";
import { PurchaseWarnings } from "@/components/purchase-warnings";
import { PeriodSelector } from "@/components/period-selector";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTrigger, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RecurringTransactionForm } from "@/components/recurring-transaction-form";
import CalendarGridView from "@/components/calendar-grid-view";
import type { Partner, UserSettings, RecurringTransaction, DailyTransaction } from "@shared/schema";

export default function Dashboard() {
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [invitingPartner, setInvitingPartner] = useState<{ id: number; name: string; color: "blue" | "pink" } | null>(null);
  const [createPartnerDialogOpen, setCreatePartnerDialogOpen] = useState(false);
  const [creatingPartnerType, setCreatingPartnerType] = useState<"A" | "B">("A");
  const [editPartnerDialogOpen, setEditPartnerDialogOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<Partner | null>(null);

  // State для фильтра периодов
  const [periodType, setPeriodType] = useState<'today' | 'month' | 'custom' | 'all'>('today');
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  });
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });
  
  // State для режима отображения (фактические/запланированные)
  const [viewMode, setViewMode] = useState<'actual' | 'planned'>('actual');
  
  // State для повторяющихся транзакций
  const [recurringDialogOpen, setRecurringDialogOpen] = useState(false);
  const [editingRecurring, setEditingRecurring] = useState<RecurringTransaction | undefined>(undefined);
  const [recurringTabValue, setRecurringTabValue] = useState<"expense" | "income">("expense");

  // State для периода графика (Экран 2)
  const [chartPeriodType, setChartPeriodType] = useState<'today' | 'month' | 'custom' | 'all'>('month');
  const [chartSelectedMonth, setChartSelectedMonth] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  });
  const [chartCustomStartDate, setChartCustomStartDate] = useState('');
  const [chartCustomEndDate, setChartCustomEndDate] = useState('');
  const [chartSelectedDate, setChartSelectedDate] = useState(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });

  // Onboarding hooks
  const { user } = useAuth();
  const {
    shouldShowTour,
    setShouldShowTour,
    markWelcomeTourCompleted,
    getNextStep,
    getOnboardingProgress
  } = useOnboarding();

  const { data: partners = [], isLoading: partnersLoading } = useQuery<Partner[]>({
    queryKey: ["/api/partners"],
  });

  // Получаем настройки для проверки tier
  const { data: settings, isLoading: settingsLoading } = useQuery<UserSettings>({
    queryKey: ["/api/settings"],
  });
  
  // Загрузка повторяющихся транзакций
  const { data: recurringTransactions = [] } = useQuery<RecurringTransaction[]>({
    queryKey: ["/api/planning/recurring-transactions"],
  });

  // Загрузка планируемых покупок
  const { data: futurePurchases = [] } = useQuery<any[]>({
    queryKey: ["/api/planning/future-purchases"],
  });
  
  // Для календаря - месяц выбранный в selectedMonth
  const calendarDateRange = useMemo(() => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const firstDay = new Date(year, month - 1, 1);
    const lastDay = new Date(year, month, 0);
    const formatDate = (date: Date) => {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, '0');
      const d = String(date.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    };
    return {
      startDate: formatDate(firstDay),
      endDate: formatDate(lastDay)
    };
  }, [selectedMonth]);

  // Вычисляем диапазон дат на основе выбранного периода (timezone-safe)
  const dateRange = useMemo(() => {
    const formatDate = (date: Date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    if (periodType === 'today') {
      return { startDate: selectedDate, endDate: selectedDate };
    } else if (periodType === 'all') {
      return { startDate: '2020-01-01', endDate: formatDate(new Date()) };
    } else if (periodType === 'custom') {
      return { startDate: customStartDate, endDate: customEndDate };
    } else {
      // month
      const [year, month] = selectedMonth.split('-').map(Number);
      const firstDay = new Date(year, month - 1, 1);
      const lastDay = new Date(year, month, 0);
      return {
        startDate: formatDate(firstDay),
        endDate: formatDate(lastDay)
      };
    }
  }, [periodType, selectedMonth, customStartDate, customEndDate, selectedDate]);

  // Вычисляем диапазон дат для графика (Экран 2)
  const chartDateRange = useMemo(() => {
    const formatDate = (date: Date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    const addDays = (date: Date, days: number) => {
      const result = new Date(date);
      result.setDate(result.getDate() + days);
      return result;
    };

    if (chartPeriodType === 'today') {
      // For today mode, show ±7 days around selected date
      const selectedDateObj = new Date(chartSelectedDate);
      return { 
        start: formatDate(addDays(selectedDateObj, -7)), 
        end: formatDate(addDays(selectedDateObj, 7)) 
      };
    } else if (chartPeriodType === 'all') {
      // For all time, show 3 months back to 1 month forward
      const today = new Date();
      return { 
        start: formatDate(addDays(today, -90)), 
        end: formatDate(addDays(today, 30)) 
      };
    } else if (chartPeriodType === 'custom') {
      return { start: chartCustomStartDate, end: chartCustomEndDate };
    } else {
      // For month mode, show selected month ±15 days
      const [year, month] = chartSelectedMonth.split('-').map(Number);
      const firstDay = new Date(year, month - 1, 1);
      const lastDay = new Date(year, month, 0);
      return {
        start: formatDate(addDays(firstDay, -15)),
        end: formatDate(addDays(lastDay, 15))
      };
    }
  }, [chartPeriodType, chartSelectedMonth, chartCustomStartDate, chartCustomEndDate, chartSelectedDate]);

  // 🚀 OPTIMIZATION: Memoize partner finding to prevent searching on every render
  // For Basic tier: use first partner (single user mode)
  // For Advanced tier: use color-based matching (couple mode)
  const { partnerA, partnerB, personalPartner } = useMemo(() => {
    if (settings?.tier === "basic") {
      // Basic tier: always use first partner regardless of color
      const firstPartner = partners[0];
      return {
        partnerA: firstPartner,
        partnerB: undefined,
        personalPartner: firstPartner
      };
    } else {
      // Advanced tier: use color-based matching
      const pA = partners.find(p => p.color === "blue");
      const pB = partners.find(p => p.color === "pink");
      return {
        partnerA: pA,
        partnerB: pB,
        personalPartner: pA || pB
      };
    }
  }, [partners, settings?.tier]);

  // Загружаем транзакции для Partner A
  const { data: transactionsA = [] } = useQuery<any[]>({
    queryKey: partnerA ? [`/api/partners/${partnerA.id}/transactions?startDate=${dateRange.startDate}&endDate=${dateRange.endDate}`] : ['no-partner-a'],
    enabled: !!partnerA && !!dateRange.startDate && !!dateRange.endDate
  });

  // Загружаем транзакции для Partner B
  const { data: transactionsB = [] } = useQuery<any[]>({
    queryKey: partnerB ? [`/api/partners/${partnerB.id}/transactions?startDate=${dateRange.startDate}&endDate=${dateRange.endDate}`] : ['no-partner-b'],
    enabled: !!partnerB && !!dateRange.startDate && !!dateRange.endDate
  });
  
  // Загружаем транзакции для календаря (для personalPartner за выбранный месяц)
  const { data: calendarTransactions = [] } = useQuery<DailyTransaction[]>({
    queryKey: personalPartner ? [`/api/partners/${personalPartner.id}/transactions?startDate=${calendarDateRange.startDate}&endDate=${calendarDateRange.endDate}`] : ['no-calendar-transactions'],
    enabled: !!personalPartner && !!calendarDateRange.startDate && !!calendarDateRange.endDate
  });

  // Вычисляем метрики из транзакций
  const metricsFromTransactions = useMemo(() => {
    const calculateMetrics = (transactions: any[], partnerId?: number) => {
      const income = transactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);
      
      const expenses = transactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);

      // Добавляем планируемые покупки к расходам (для прогноза)
      const plannedPurchasesAmount = partnerId 
        ? futurePurchases
            .filter((p: any) => 
              p.partnerId === partnerId &&
              p.isActive &&
              !p.isPurchased &&
              p.targetDate &&
              p.targetDate >= dateRange.startDate &&
              p.targetDate <= dateRange.endDate
            )
            .reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0)
        : 0;
      
      return { 
        income, 
        expenses, 
        plannedPurchases: plannedPurchasesAmount,
        totalPlannedExpenses: expenses + plannedPurchasesAmount,
        freeCapital: income - expenses 
      };
    };

    const metricsA = partnerA ? calculateMetrics(transactionsA, partnerA.id) : { income: 0, expenses: 0, plannedPurchases: 0, totalPlannedExpenses: 0, freeCapital: 0 };
    const metricsB = partnerB ? calculateMetrics(transactionsB, partnerB.id) : { income: 0, expenses: 0, plannedPurchases: 0, totalPlannedExpenses: 0, freeCapital: 0 };

    return {
      partnerA: metricsA,
      partnerB: metricsB,
      combined: {
        income: metricsA.income + metricsB.income,
        expenses: metricsA.expenses + metricsB.expenses,
        plannedPurchases: metricsA.plannedPurchases + metricsB.plannedPurchases,
        totalPlannedExpenses: metricsA.totalPlannedExpenses + metricsB.totalPlannedExpenses,
        freeCapital: metricsA.freeCapital + metricsB.freeCapital
      }
    };
  }, [transactionsA, transactionsB, partnerA, partnerB, futurePurchases, dateRange]);

  // 🚀 OPTIMIZATION: Memoize calculateFreeCapital function 
  const calculateFreeCapital = useCallback((partner: Partner) => {
    const totalIncome = Number(partner.activeIncome || 0) + 
                       Number(partner.passiveIncome || 0) + 
                       Number(partner.investmentReturns || 0);
    const totalExpenses = Number(partner.basicExpenses || 0) + 
                         Number(partner.personalExpenses || 0) + 
                         Number(partner.investments || 0);
    return totalIncome - totalExpenses;
  }, []);

  // 🚀 OPTIMIZATION: Memoize all financial calculations
  const financialMetrics = useMemo(() => {
    const freeCapitalA = partnerA ? calculateFreeCapital(partnerA) : 0;
    const freeCapitalB = partnerB ? calculateFreeCapital(partnerB) : 0;
    const combinedFreeCapital = freeCapitalA + freeCapitalB;

    const totalIncome = (partnerA ? Number(partnerA.activeIncome || 0) + Number(partnerA.passiveIncome || 0) + Number(partnerA.investmentReturns || 0) : 0) +
                       (partnerB ? Number(partnerB.activeIncome || 0) + Number(partnerB.passiveIncome || 0) + Number(partnerB.investmentReturns || 0) : 0);

    const savingsRate = totalIncome > 0 ? ((combinedFreeCapital / totalIncome) * 100).toFixed(1) : "0.0";
    
    return { freeCapitalA, freeCapitalB, combinedFreeCapital, totalIncome, savingsRate };
  }, [partnerA, partnerB, calculateFreeCapital]);

  const { freeCapitalA, freeCapitalB, combinedFreeCapital, totalIncome, savingsRate } = financialMetrics;

  // ✅ ИСПРАВЛЕНО: Логика приглашения только для ОТСУТСТВУЮЩИХ партнеров
  const handleInvitePartner = (partnerType: "A" | "B") => {
    const existingPartner = partnerType === "A" ? partnerA : partnerB;
    
    // 🔍 ПРАВИЛЬНАЯ ЛОГИКА: Приглашать только если партнер ОТСУТСТВУЕТ
    if (!existingPartner) {
      // Case: Partner missing, create invite with current user as inviter
      const currentUserPartner = partnerType === "A" ? partnerB : partnerA; // Get the OTHER partner
      if (currentUserPartner) {
        setInvitingPartner({
          id: currentUserPartner.id,
          name: currentUserPartner.name, 
          color: partnerType === "A" ? "blue" : "pink" // Target color for missing partner
        });
        setInviteDialogOpen(true);
      } else {
        // No existing partner to create invite from - should not happen in normal flow
        console.warn('Cannot create invite: no existing partner found');
      }
    } else {
      // ✅ ИСПРАВЛЕНО: Существующий партнер НЕ может быть приглашен снова
      console.log('Partner already exists, no invitation needed');
    }
  };

  const handleCreatePartner = (partnerType: "A" | "B") => {
    setCreatingPartnerType(partnerType);
    setCreatePartnerDialogOpen(true);
  };

  const handleEditPartner = (partner: Partner) => {
    setEditingPartner(partner);
    setEditPartnerDialogOpen(true);
  };

  // Определяем текущее состояние системы
  const hasNoPartners = !partnerA && !partnerB;
  const hasOnePartner = (partnerA && !partnerB) || (!partnerA && partnerB);
  const hasBothPartners = partnerA && partnerB;

  if (partnersLoading || settingsLoading) {
    return <DashboardSkeleton />;
  }

  // BASIC TIER LAYOUT
  if (settings?.tier === "basic") {
    return (
      <div className="font-sans bg-gray-50 min-h-screen">
        {/* Header */}
        <header className="bg-white border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-8 py-2 sm:py-4">
            {/* Period Filter */}
            <PeriodSelector
              periodType={periodType}
              setPeriodType={setPeriodType}
              selectedMonth={selectedMonth}
              setSelectedMonth={setSelectedMonth}
              selectedDate={selectedDate}
              setSelectedDate={setSelectedDate}
              customStartDate={customStartDate}
              customEndDate={customEndDate}
              setCustomStartDate={setCustomStartDate}
              setCustomEndDate={setCustomEndDate}
            />
          </div>
        </header>

        {/* Main Content */}
        <main className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-8 py-3 sm:py-6 lg:py-8">
          
          {/* Basic Tier Welcome Message */}
          {hasNoPartners && (
            <Card className="mb-4 sm:mb-8 bg-gradient-to-r from-blue-50 to-blue-100 border-blue-200">
              <CardContent className="p-4 sm:p-6 lg:p-8 text-center">
                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-blue-600 rounded-full flex items-center justify-center mx-auto mb-3 sm:mb-4">
                  <Users className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
                </div>
                <h2 className="text-lg sm:text-2xl font-bold text-gray-900 mb-2">Добро пожаловать в Базовый тариф!</h2>
                <p className="text-sm sm:text-base text-gray-600 mb-3 sm:mb-4 max-w-2xl mx-auto">
                  Начните отслеживать свои финансы в индивидуальном режиме. 
                  Используйте Telegram бот для учёта расходов, управляйте кошельками и анализируйте рост капитала.
                </p>
                <Button 
                  onClick={() => handleCreatePartner("A")}
                  className="bg-blue-600 hover:bg-blue-700 text-white h-11 sm:h-10 px-6 mb-3 sm:mb-4"
                  data-testid="button-start-tracking"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Начать отслеживание финансов
                </Button>
                <p className="text-xs sm:text-sm text-gray-500">
                  Для совместного планирования с партнёром переключитесь на Продвинутый тариф
                </p>
              </CardContent>
            </Card>
          )}

          {/* ======================== */}
          {/* ЭКРАН 1: 4 БЛОКА */}
          {/* ======================== */}
          
          {/* Блок 1: Суммарные показатели (доход/расход) */}
          {personalPartner && (
            <DailySummaryCard
              income={personalPartner === partnerA ? metricsFromTransactions.partnerA.income : metricsFromTransactions.partnerB.income}
              expenses={personalPartner === partnerA ? metricsFromTransactions.partnerA.expenses : metricsFromTransactions.partnerB.expenses}
              period={
                periodType === 'today' ? 'Сегодня' :
                periodType === 'month' ? new Date(selectedMonth + '-01').toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' }) :
                periodType === 'custom' && customStartDate && customEndDate ? 
                  `${new Date(customStartDate).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })} - ${new Date(customEndDate).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })}` :
                'За всё время'
              }
              userId={personalPartner.userId || personalPartner.id}
              operationCount={(personalPartner === partnerA ? transactionsA : transactionsB).length}
            />
          )}

          {/* Блок 2: Список последних транзакций */}
          {personalPartner && (
            <RecentTransactionsList
              userId={personalPartner.userId || personalPartner.id}
              startDate={dateRange.startDate}
              endDate={dateRange.endDate}
            />
          )}

          {/* Блок 3: Прогноз динамики капитала */}
          {personalPartner && (
            <CapitalForecastCard
              income={personalPartner === partnerA ? metricsFromTransactions.partnerA.income : metricsFromTransactions.partnerB.income}
              expenses={personalPartner === partnerA ? metricsFromTransactions.partnerA.expenses : metricsFromTransactions.partnerB.expenses}
              plannedPurchases={personalPartner === partnerA ? metricsFromTransactions.partnerA.plannedPurchases : metricsFromTransactions.partnerB.plannedPurchases}
              currentCapital={personalPartner === partnerA ? metricsFromTransactions.partnerA.freeCapital : metricsFromTransactions.partnerB.freeCapital}
            />
          )}

          {/* Блок 3.5: Предупреждения о покупках */}
          {personalPartner && (
            <PurchaseWarnings userId={personalPartner.userId || personalPartner.id} />
          )}

          {/* Блок 4: Общий капитал с кошельками */}
          {personalPartner && (
            <TotalCapitalCard userId={personalPartner.userId || personalPartner.id} />
          )}

          {/* ======================== */}
          {/* ЭКРАН 2: ГРАФИК */}
          {/* ======================== */}
          
          {/* Financial Trend Chart */}
          {personalPartner && (
            <div className="mb-8 space-y-4">
              <PeriodSelector
                periodType={chartPeriodType}
                selectedMonth={chartSelectedMonth}
                customStartDate={chartCustomStartDate}
                customEndDate={chartCustomEndDate}
                selectedDate={chartSelectedDate}
                setPeriodType={setChartPeriodType}
                setSelectedMonth={setChartSelectedMonth}
                setCustomStartDate={setChartCustomStartDate}
                setCustomEndDate={setChartCustomEndDate}
                setSelectedDate={setChartSelectedDate}
              />
              <TrendChart
                userId={personalPartner.userId || personalPartner.id}
                partnerName={personalPartner.name}
                partnerColor={personalPartner.color as "blue" | "pink"}
                dateRange={chartDateRange}
                className="h-full"
              />
            </div>
          )}

          {/* ======================== */}
          {/* ЭКРАН 3: ПЛАНИРОВАНИЕ БЮДЖЕТА */}
          {/* ======================== */}
          
          {/* Секция "Планирование бюджета" */}
          {personalPartner && (
            <Card className="mb-4 sm:mb-8">
              <CardHeader className="p-3 sm:p-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                      <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
                      Планирование бюджета
                    </CardTitle>
                    <p className="text-xs sm:text-sm text-gray-600 mt-1">
                      Управляйте повторяющимися доходами, расходами и планируемыми покупками
                    </p>
                  </div>
                  <Button
                    onClick={() => {
                      setEditingRecurring(undefined);
                      setRecurringDialogOpen(true);
                    }}
                    size="sm"
                    className="bg-gradient-to-r from-blue-600 to-purple-600 w-full sm:w-auto"
                    data-testid="button-add-recurring"
                  >
                    <Plus className="w-3 h-3 sm:w-4 sm:h-4 mr-2" />
                    Добавить
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <Tabs value={recurringTabValue} onValueChange={(v) => setRecurringTabValue(v as "expense" | "income")}>
                  <TabsList className="grid w-full grid-cols-2 mb-4">
                    <TabsTrigger value="expense" data-testid="tab-recurring-expense" className="text-xs sm:text-sm">
                      <span className="hidden sm:inline">Повторяющиеся </span>Расходы
                    </TabsTrigger>
                    <TabsTrigger value="income" data-testid="tab-recurring-income" className="text-xs sm:text-sm">
                      <span className="hidden sm:inline">Повторяющиеся </span>Доходы
                    </TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="expense" className="space-y-3">
                    {recurringTransactions
                      .filter(t => t.category === "expense" && t.partnerId === personalPartner.id)
                      .map(transaction => (
                        <div
                          key={transaction.id}
                          className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50"
                          data-testid={`recurring-item-${transaction.id}`}
                        >
                          <div className="flex items-center gap-3">
                            <Repeat className="w-5 h-5 text-red-600" />
                            <div>
                              <p className="font-medium">{transaction.title}</p>
                              <p className="text-sm text-gray-600">
                                {transaction.type === 'monthly' && transaction.frequency === 1 ? 'Ежемесячно' :
                                 transaction.type === 'monthly' ? `Раз в ${transaction.frequency} месяцев` :
                                 transaction.type === 'weekly' && transaction.frequency === 1 ? 'Еженедельно' :
                                 transaction.type === 'weekly' ? `Раз в ${transaction.frequency} недель` :
                                 transaction.type === 'yearly' && transaction.frequency === 1 ? 'Ежегодно' :
                                 transaction.type === 'yearly' ? `Раз в ${transaction.frequency} лет` :
                                 `Каждые ${transaction.frequency} дней`}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-semibold text-red-600">${transaction.amount}</span>
                          </div>
                        </div>
                      ))}
                    {recurringTransactions.filter(t => t.category === "expense" && t.partnerId === personalPartner.id).length === 0 && (
                      <p className="text-center text-gray-500 py-6">Нет повторяющихся расходов</p>
                    )}
                  </TabsContent>
                  
                  <TabsContent value="income" className="space-y-3">
                    {recurringTransactions
                      .filter(t => t.category === "income" && t.partnerId === personalPartner.id)
                      .map(transaction => (
                        <div
                          key={transaction.id}
                          className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50"
                          data-testid={`recurring-item-${transaction.id}`}
                        >
                          <div className="flex items-center gap-3">
                            <Repeat className="w-5 h-5 text-green-600" />
                            <div>
                              <p className="font-medium">{transaction.title}</p>
                              <p className="text-sm text-gray-600">
                                {transaction.type === 'monthly' && transaction.frequency === 1 ? 'Ежемесячно' :
                                 transaction.type === 'monthly' ? `Раз в ${transaction.frequency} месяцев` :
                                 transaction.type === 'weekly' && transaction.frequency === 1 ? 'Еженедельно' :
                                 transaction.type === 'weekly' ? `Раз в ${transaction.frequency} недель` :
                                 transaction.type === 'yearly' && transaction.frequency === 1 ? 'Ежегодно' :
                                 transaction.type === 'yearly' ? `Раз в ${transaction.frequency} лет` :
                                 `Каждые ${transaction.frequency} дней`}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-semibold text-green-600">${transaction.amount}</span>
                          </div>
                        </div>
                      ))}
                    {recurringTransactions.filter(t => t.category === "income" && t.partnerId === personalPartner.id).length === 0 && (
                      <p className="text-center text-gray-500 py-6">Нет повторяющихся доходов</p>
                    )}
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          )}

          {/* Календарь месяца */}
          {personalPartner && (
            <Card className="mb-4 sm:mb-8">
              <CardContent className="p-2 sm:p-4 lg:p-6">
                <CalendarGridView
                  partner={personalPartner}
                  transactions={calendarTransactions}
                  selectedMonth={selectedMonth}
                  onMonthChange={setSelectedMonth}
                  onDayClick={(date) => {
                    // Открыть детальный вид дня (пока ничего не делаем)
                  }}
                  onAddTransaction={(date, type) => {
                    // Открыть форму добавления транзакции (пока ничего не делаем)
                  }}
                />
              </CardContent>
            </Card>
          )}

        </main>

        {/* Create Partner Dialog */}
        <CreatePartnerDialog
          open={createPartnerDialogOpen}
          onOpenChange={setCreatePartnerDialogOpen}
          partnerType={creatingPartnerType}
        />

        {/* Edit Partner Dialog */}
        {editingPartner && (
          <EditPartnerDialog
            open={editPartnerDialogOpen}
            onOpenChange={setEditPartnerDialogOpen}
            partner={editingPartner}
          />
        )}

        {/* Recurring Transaction Dialog */}
        {personalPartner && (
          <Dialog open={recurringDialogOpen} onOpenChange={setRecurringDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {editingRecurring ? "Редактировать операцию" : "Новая повторяющаяся операция"}
                </DialogTitle>
              </DialogHeader>
              <RecurringTransactionForm
                partner={personalPartner}
                transaction={editingRecurring}
                onClose={() => {
                  setRecurringDialogOpen(false);
                  setEditingRecurring(undefined);
                }}
              />
            </DialogContent>
          </Dialog>
        )}

        {/* Welcome Tour */}
        <WelcomeTour
          isOpen={shouldShowTour}
          onClose={markWelcomeTourCompleted}
          onComplete={markWelcomeTourCompleted}
          userName={user?.email?.split('@')[0] || 'друг'}
        />
      </div>
    );
  }

  // ADVANCED TIER LAYOUT (default)
  return (
    <div className="font-sans bg-gray-50 min-h-screen">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-8 py-2 sm:py-4">
          {/* Period Filter */}
          <PeriodSelector
            periodType={periodType}
            setPeriodType={setPeriodType}
            selectedMonth={selectedMonth}
            setSelectedMonth={setSelectedMonth}
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            customStartDate={customStartDate}
            customEndDate={customEndDate}
            setCustomStartDate={setCustomStartDate}
            setCustomEndDate={setCustomEndDate}
          />
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-8 py-3 sm:py-6 lg:py-8">
        
        {/* Welcome Message for New Users */}
        {hasNoPartners && (
          <Card className="mb-4 sm:mb-8 bg-gradient-to-r from-blue-50 to-pink-50 border-blue-200">
            <CardContent className="p-4 sm:p-6 lg:p-8 text-center">
              <div className="w-12 h-12 sm:w-16 sm:h-16 bg-gradient-to-r from-blue-600 to-pink-600 rounded-full flex items-center justify-center mx-auto mb-3 sm:mb-4">
                <Users className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
              </div>
              <h2 className="text-lg sm:text-2xl font-bold text-gray-900 mb-2">Добро пожаловать в TogetherBudget!</h2>
              <p className="text-sm sm:text-base text-gray-600 mb-4 sm:mb-6 max-w-2xl mx-auto">
                Создайте профили партнеров для начала совместного планирования бюджета. 
                Вы сможете отслеживать доходы, расходы и планировать общие цели.
              </p>
              <div className="flex flex-col sm:flex-row justify-center gap-3 sm:gap-4">
                <Button 
                  className="bg-gradient-to-r from-blue-600 to-blue-700"
                  onClick={() => handleCreatePartner("A")}
                  data-testid="create-partner-a"
                  size="sm"
                >
                  <Plus className="w-3 h-3 sm:w-4 sm:h-4 mr-2" />
                  Создать партнера A
                </Button>
                <Button 
                  className="bg-gradient-to-r from-pink-600 to-pink-700"
                  onClick={() => handleCreatePartner("B")}
                  data-testid="create-partner-b"
                  size="sm"
                >
                  <Plus className="w-3 h-3 sm:w-4 sm:h-4 mr-2" />
                  Создать партнера B
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Partners Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-6 lg:gap-8 mb-4 sm:mb-8">
          {/* Partner A */}
          {partnerA ? (
            <Card>
              <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
                      <span className="text-white font-bold text-lg">
                        {partnerA.name[0].toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <h2 className="text-white font-semibold text-lg">{partnerA.name}</h2>
                      <Badge variant="secondary" className="bg-white/20 text-white border-white/30">
                        Partner A
                      </Badge>
                    </div>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="text-white/80 hover:text-white hover:bg-white/10"
                    onClick={() => handleEditPartner(partnerA)}
                  >
                    <Settings className="w-5 h-5" />
                  </Button>
                </div>
              </div>
              <CardContent className="p-6">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-2xl font-bold text-green-600">
                      ${metricsFromTransactions.partnerA.income.toLocaleString()}
                    </p>
                    <p className="text-sm text-gray-500">Total Income</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-red-600">
                      ${metricsFromTransactions.partnerA.expenses.toLocaleString()}
                    </p>
                    <p className="text-sm text-gray-500">Total Expenses</p>
                  </div>
                  <div>
                    <p className={`text-2xl font-bold ${metricsFromTransactions.partnerA.freeCapital >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                      ${metricsFromTransactions.partnerA.freeCapital.toLocaleString()}
                    </p>
                    <p className="text-sm text-gray-500">Free Capital</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <PartnerCard
              partner={null}
              partnerType="A"
              onInvite={() => handleInvitePartner("A")}
              onSettings={() => {}}
            />
          )}

          {/* Partner B */}
          {partnerB ? (
            <Card>
              <div className="bg-gradient-to-r from-pink-600 to-pink-700 px-6 py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
                      <span className="text-white font-bold text-lg">
                        {partnerB.name[0].toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <h2 className="text-white font-semibold text-lg">{partnerB.name}</h2>
                      <Badge variant="secondary" className="bg-white/20 text-white border-white/30">
                        Partner B
                      </Badge>
                    </div>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="text-white/80 hover:text-white hover:bg-white/10"
                    onClick={() => handleEditPartner(partnerB)}
                  >
                    <Settings className="w-5 h-5" />
                  </Button>
                </div>
              </div>
              <CardContent className="p-6">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-2xl font-bold text-green-600">
                      ${metricsFromTransactions.partnerB.income.toLocaleString()}
                    </p>
                    <p className="text-sm text-gray-500">Total Income</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-red-600">
                      ${metricsFromTransactions.partnerB.expenses.toLocaleString()}
                    </p>
                    <p className="text-sm text-gray-500">Total Expenses</p>
                  </div>
                  <div>
                    <p className={`text-2xl font-bold ${metricsFromTransactions.partnerB.freeCapital >= 0 ? 'text-pink-600' : 'text-red-600'}`}>
                      ${metricsFromTransactions.partnerB.freeCapital.toLocaleString()}
                    </p>
                    <p className="text-sm text-gray-500">Free Capital</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <PartnerCard
              partner={null}
              partnerType="B"
              onInvite={() => handleInvitePartner("B")}
              onSettings={() => {}}
            />
          )}
        </div>

        {/* Combined Statistics */}
        {hasBothPartners && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
            {/* Combined Free Capital */}
            <Card className="bg-gradient-to-r from-blue-50 to-pink-50 border-blue-200">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-gradient-to-r from-blue-600 to-pink-600 rounded-full flex items-center justify-center">
                      <Users className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900">Combined Capital</h3>
                      <p className="text-sm text-gray-600">Available for goals</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-pink-600 bg-clip-text text-transparent">
                      ${Math.abs(metricsFromTransactions.combined.freeCapital).toLocaleString()}
                    </p>
                    {metricsFromTransactions.combined.freeCapital < 0 && (
                      <p className="text-sm text-red-500">Deficit</p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Savings Rate */}
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center space-x-3 mb-4">
                  <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">Savings Rate</h3>
                    <p className="text-sm text-gray-600">Monthly efficiency</p>
                  </div>
                </div>
                <p className="text-3xl font-bold text-green-600">
                  {metricsFromTransactions.combined.income > 0 
                    ? ((metricsFromTransactions.combined.freeCapital / metricsFromTransactions.combined.income) * 100).toFixed(1)
                    : "0.0"}%
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  ${Math.abs(metricsFromTransactions.combined.freeCapital).toLocaleString()} of ${metricsFromTransactions.combined.income.toLocaleString()}
                </p>
              </CardContent>
            </Card>

            {/* Budget Status */}
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center space-x-3 mb-4">
                  <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
                    <Target className="w-5 h-5 text-purple-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">Budget Status</h3>
                    <p className="text-sm text-gray-600">Overall health</p>
                  </div>
                </div>
                <p className="text-3xl font-bold text-purple-600">
                  {metricsFromTransactions.combined.freeCapital >= 0 ? "Surplus" : "Deficit"}
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  Monthly financial position
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Financial Details and Charts */}
        {(partnerA || partnerB) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
            {/* Financial Summary */}
            {partnerA && (
              <div>
                <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                  <div className="w-6 h-6 bg-blue-600 rounded mr-3"></div>
                  {partnerA.name}'s Finances
                </h2>
                <FinancialSummary partner={partnerA} />
              </div>
            )}
            
            {partnerB && (
              <div>
                <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                  <div className="w-6 h-6 bg-pink-600 rounded mr-3"></div>
                  {partnerB.name}'s Finances
                </h2>
                <FinancialSummary partner={partnerB} />
              </div>
            )}
          </div>
        )}

        {/* Trend Charts */}
        {(partnerA || partnerB) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
            {partnerA && (
              <TrendChart
                userId={partnerA.userId || partnerA.id}
                partnerName={partnerA.name}
                partnerColor="blue"
                className="h-full"
              />
            )}
            {partnerB && (
              <TrendChart
                userId={partnerB.userId || partnerB.id}
                partnerName={partnerB.name}
                partnerColor="pink"
                className="h-full"
              />
            )}
          </div>
        )}

        {/* Capital Growth Chart */}
        {(partnerA || partnerB) && (
          <div className="mb-8">
            <CapitalGrowthChart />
          </div>
        )}

      </main>

      {/* Invite Partner Dialog */}
      {invitingPartner && (
        <InvitePartnerDialog
          open={inviteDialogOpen}
          onOpenChange={setInviteDialogOpen}
          inviterPartner={invitingPartner}
        />
      )}

      {/* Create Partner Dialog */}
      <CreatePartnerDialog
        open={createPartnerDialogOpen}
        onOpenChange={setCreatePartnerDialogOpen}
        partnerType={creatingPartnerType}
      />

      {/* Edit Partner Dialog */}
      {editingPartner && (
        <EditPartnerDialog
          open={editPartnerDialogOpen}
          onOpenChange={setEditPartnerDialogOpen}
          partner={editingPartner}
        />
      )}

      {/* Welcome Tour */}
      <WelcomeTour
        isOpen={shouldShowTour}
        onClose={markWelcomeTourCompleted}
        onComplete={markWelcomeTourCompleted}
        userName={user?.email?.split('@')[0] || 'друг'}
      />
    </div>
  );
}
