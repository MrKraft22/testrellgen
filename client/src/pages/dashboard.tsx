import { useQuery } from "@tanstack/react-query";
import { useState, useMemo, useCallback } from "react";
import { Plus, Users, Target, TrendingUp, Calendar, UserPlus, ChevronLeft, ChevronRight, Settings, Repeat, Edit2, Trash2 } from "lucide-react";
import { Link } from "wouter";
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
  const [periodType, setPeriodType] = useState<'month' | 'custom' | 'all'>('month');
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  });
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  
  // State для режима отображения (фактические/запланированные)
  const [viewMode, setViewMode] = useState<'actual' | 'planned'>('actual');
  
  // State для повторяющихся транзакций
  const [recurringDialogOpen, setRecurringDialogOpen] = useState(false);
  const [editingRecurring, setEditingRecurring] = useState<RecurringTransaction | undefined>(undefined);
  const [recurringTabValue, setRecurringTabValue] = useState<"expense" | "income">("expense");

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

    if (periodType === 'all') {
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
  }, [periodType, selectedMonth, customStartDate, customEndDate]);

  // 🚀 OPTIMIZATION: Memoize partner finding to prevent searching on every render
  const { partnerA, partnerB } = useMemo(() => ({
    partnerA: partners.find(p => p.color === "blue"),
    partnerB: partners.find(p => p.color === "pink")
  }), [partners]);

  // Для базового тарифа используем первого доступного партнера
  const personalPartner = partnerA || partnerB;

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
    const calculateMetrics = (transactions: any[]) => {
      const income = transactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);
      
      const expenses = transactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + Number(t.amount || 0), 0);
      
      return { income, expenses, freeCapital: income - expenses };
    };

    const metricsA = partnerA ? calculateMetrics(transactionsA) : { income: 0, expenses: 0, freeCapital: 0 };
    const metricsB = partnerB ? calculateMetrics(transactionsB) : { income: 0, expenses: 0, freeCapital: 0 };

    return {
      partnerA: metricsA,
      partnerB: metricsB,
      combined: {
        income: metricsA.income + metricsB.income,
        expenses: metricsA.expenses + metricsB.expenses,
        freeCapital: metricsA.freeCapital + metricsB.freeCapital
      }
    };
  }, [transactionsA, transactionsB, partnerA, partnerB]);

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
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold text-gray-900">TogetherBudget</h1>
                <p className="text-gray-600 mt-1">Личный бюджет</p>
              </div>
              <div className="flex items-center space-x-4">
                <Link href="/calendar">
                  <Button variant="outline" size="sm">
                    <Calendar className="w-4 h-4 mr-2" />
                    Calendar
                  </Button>
                </Link>
              </div>
            </div>

            {/* Period Filter */}
            <div className="mt-4 flex items-center justify-between border-t pt-4">
              <div className="flex items-center space-x-2">
                {periodType === 'month' && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const [year, month] = selectedMonth.split('-').map(Number);
                        const prevDate = new Date(year, month - 2, 1);
                        setSelectedMonth(`${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`);
                      }}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="text-lg font-semibold min-w-[200px] text-center">
                      {new Date(selectedMonth + '-01').toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const [year, month] = selectedMonth.split('-').map(Number);
                        const nextDate = new Date(year, month, 1);
                        setSelectedMonth(`${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}`);
                      }}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </>
                )}
                {periodType === 'all' && (
                  <span className="text-lg font-semibold">За всё время</span>
                )}
              </div>
              <div className="flex items-center space-x-2">
                <Button
                  variant={periodType === 'month' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setPeriodType('month')}
                >
                  Месяц
                </Button>
                <Button
                  variant={periodType === 'all' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setPeriodType('all')}
                >
                  Всё время
                </Button>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          
          {/* Basic Tier Welcome Message */}
          {hasNoPartners && (
            <Card className="mb-8 bg-gradient-to-r from-blue-50 to-blue-100 border-blue-200">
              <CardContent className="p-8 text-center">
                <div className="w-16 h-16 bg-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Users className="w-8 h-8 text-white" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Добро пожаловать в Базовый тариф!</h2>
                <p className="text-gray-600 mb-4 max-w-2xl mx-auto">
                  Начните отслеживать свои финансы в индивидуальном режиме. 
                  Используйте Telegram бот для учёта расходов, управляйте кошельками и анализируйте рост капитала.
                </p>
                <p className="text-sm text-gray-500">
                  Для совместного планирования с партнёром переключитесь на Продвинутый тариф
                </p>
              </CardContent>
            </Card>
          )}

          {/* Personal Balance Card */}
          {personalPartner && (
            <Card className="mb-8">
              <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
                      <span className="text-white font-bold text-lg">
                        {personalPartner.name[0].toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <h2 className="text-white font-semibold text-lg">{personalPartner.name}</h2>
                      <Badge variant="secondary" className="bg-white/20 text-white border-white/30">
                        Личный бюджет
                      </Badge>
                    </div>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="text-white/80 hover:text-white hover:bg-white/10"
                    onClick={() => handleEditPartner(personalPartner)}
                  >
                    <Settings className="w-5 h-5" />
                  </Button>
                </div>
              </div>
              <CardContent className="p-6">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-2xl font-bold text-green-600">
                      ${(personalPartner === partnerA ? metricsFromTransactions.partnerA.income : metricsFromTransactions.partnerB.income).toLocaleString()}
                    </p>
                    <p className="text-sm text-gray-500">Total Income</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-red-600">
                      ${(personalPartner === partnerA ? metricsFromTransactions.partnerA.expenses : metricsFromTransactions.partnerB.expenses).toLocaleString()}
                    </p>
                    <p className="text-sm text-gray-500">Total Expenses</p>
                  </div>
                  <div>
                    <p className={`text-2xl font-bold ${(personalPartner === partnerA ? metricsFromTransactions.partnerA.freeCapital : metricsFromTransactions.partnerB.freeCapital) >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
                      ${(personalPartner === partnerA ? metricsFromTransactions.partnerA.freeCapital : metricsFromTransactions.partnerB.freeCapital).toLocaleString()}
                    </p>
                    <p className="text-sm text-gray-500">Free Capital</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Capital Trend Indicator */}
          {personalPartner && (
            <CapitalTrendIndicator
              income={personalPartner === partnerA ? metricsFromTransactions.partnerA.income : metricsFromTransactions.partnerB.income}
              expenses={personalPartner === partnerA ? metricsFromTransactions.partnerA.expenses : metricsFromTransactions.partnerB.expenses}
              currentCapital={personalPartner === partnerA ? metricsFromTransactions.partnerA.freeCapital : metricsFromTransactions.partnerB.freeCapital}
              className="mb-8"
            />
          )}

          {/* Переключатель режима отображения */}
          {personalPartner && (
            <Card className="mb-6">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Выберите режим отображения</span>
                  <div className="flex gap-2">
                    <Button
                      variant={viewMode === 'actual' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setViewMode('actual')}
                      data-testid="button-view-actual"
                    >
                      Фактические
                    </Button>
                    <Button
                      variant={viewMode === 'planned' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setViewMode('planned')}
                      data-testid="button-view-planned"
                    >
                      Запланированные
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Financial Trend Chart */}
          {personalPartner && (
            <div className="mb-8">
              <TrendChart
                partner={{ 
                  name: personalPartner.name, 
                  color: personalPartner.color as "blue" | "pink",
                  activeIncome: personalPartner.activeIncome,
                  passiveIncome: personalPartner.passiveIncome,
                  investmentReturns: personalPartner.investmentReturns,
                  basicExpenses: personalPartner.basicExpenses,
                  personalExpenses: personalPartner.personalExpenses,
                  investments: personalPartner.investments
                }}
                className="h-full"
              />
            </div>
          )}

          {/* Capital Growth Chart */}
          {personalPartner && (
            <div className="mb-8">
              <CapitalGrowthChart />
            </div>
          )}

          {/* Секция "Планирование бюджета" */}
          {personalPartner && (
            <Card className="mb-8">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Calendar className="w-5 h-5 text-blue-600" />
                      Планирование бюджета
                    </CardTitle>
                    <p className="text-sm text-gray-600 mt-1">
                      Управляйте повторяющимися доходами, расходами и планируемыми покупками
                    </p>
                  </div>
                  <Button
                    onClick={() => {
                      setEditingRecurring(undefined);
                      setRecurringDialogOpen(true);
                    }}
                    size="sm"
                    className="bg-gradient-to-r from-blue-600 to-purple-600"
                    data-testid="button-add-recurring"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Добавить
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <Tabs value={recurringTabValue} onValueChange={(v) => setRecurringTabValue(v as "expense" | "income")}>
                  <TabsList className="grid w-full grid-cols-2 mb-4">
                    <TabsTrigger value="expense" data-testid="tab-recurring-expense">
                      Повторяющиеся расходы
                    </TabsTrigger>
                    <TabsTrigger value="income" data-testid="tab-recurring-income">
                      Повторяющиеся доходы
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
            <Card className="mb-8">
              <CardContent className="p-6">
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">TogetherBudget</h1>
              <p className="text-gray-600 mt-1">Совместное планирование бюджета</p>
            </div>
            <div className="flex items-center space-x-4">
              <Badge variant="outline" className="flex items-center space-x-1">
                <Users className="w-4 h-4" />
                <span>{partners.length}/2 Partners</span>
              </Badge>
              {!hasBothPartners && (
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => handleInvitePartner(!partnerA ? "A" : "B")}
                  data-testid="button-invite-partner"
                >
                  <UserPlus className="w-4 h-4 mr-2" />
                  Invite Partner
                </Button>
              )}
              <Link href="/calendar">
                <Button variant="outline" size="sm">
                  <Calendar className="w-4 h-4 mr-2" />
                  Calendar
                </Button>
              </Link>
            </div>
          </div>

          {/* Period Filter */}
          <div className="mt-4 flex items-center justify-between border-t pt-4">
            <div className="flex items-center space-x-2">
              {periodType === 'month' && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const [year, month] = selectedMonth.split('-').map(Number);
                      const prevDate = new Date(year, month - 2, 1);
                      setSelectedMonth(`${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`);
                    }}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-lg font-semibold min-w-[200px] text-center">
                    {new Date(selectedMonth + '-01').toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const [year, month] = selectedMonth.split('-').map(Number);
                      const nextDate = new Date(year, month, 1);
                      setSelectedMonth(`${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}`);
                    }}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </>
              )}
              {periodType === 'all' && (
                <span className="text-lg font-semibold">За всё время</span>
              )}
            </div>
            <div className="flex items-center space-x-2">
              <Button
                variant={periodType === 'month' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setPeriodType('month')}
              >
                Месяц
              </Button>
              <Button
                variant={periodType === 'all' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setPeriodType('all')}
              >
                Всё время
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Welcome Message for New Users */}
        {hasNoPartners && (
          <Card className="mb-8 bg-gradient-to-r from-blue-50 to-pink-50 border-blue-200">
            <CardContent className="p-8 text-center">
              <div className="w-16 h-16 bg-gradient-to-r from-blue-600 to-pink-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Users className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Добро пожаловать в TogetherBudget!</h2>
              <p className="text-gray-600 mb-6 max-w-2xl mx-auto">
                Создайте профили партнеров для начала совместного планирования бюджета. 
                Вы сможете отслеживать доходы, расходы и планировать общие цели.
              </p>
              <div className="flex justify-center space-x-4">
                <Button 
                  className="bg-gradient-to-r from-blue-600 to-blue-700"
                  onClick={() => handleCreatePartner("A")}
                  data-testid="create-partner-a"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Создать партнера A
                </Button>
                <Button 
                  className="bg-gradient-to-r from-pink-600 to-pink-700"
                  onClick={() => handleCreatePartner("B")}
                  data-testid="create-partner-b"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Создать партнера B
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Partners Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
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
                partner={{ 
                  name: partnerA.name, 
                  color: "blue",
                  activeIncome: partnerA.activeIncome,
                  passiveIncome: partnerA.passiveIncome,
                  investmentReturns: partnerA.investmentReturns,
                  basicExpenses: partnerA.basicExpenses,
                  personalExpenses: partnerA.personalExpenses,
                  investments: partnerA.investments
                }}
                className="h-full"
              />
            )}
            {partnerB && (
              <TrendChart
                partner={{ 
                  name: partnerB.name, 
                  color: "pink",
                  activeIncome: partnerB.activeIncome,
                  passiveIncome: partnerB.passiveIncome,
                  investmentReturns: partnerB.investmentReturns,
                  basicExpenses: partnerB.basicExpenses,
                  personalExpenses: partnerB.personalExpenses,
                  investments: partnerB.investments
                }}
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
