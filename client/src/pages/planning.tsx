import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Calendar, Clock, Repeat, Target, TrendingUp, DollarSign, Plus, Users, Edit3, Trash2, MoreVertical, ShoppingBag } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { RecurringTransactionForm } from "@/components/recurring-transaction-form";
import { FuturePurchaseForm } from "@/components/future-purchase-form";
import type { RecurringTransaction, BudgetForecast, SavingsPlan, FuturePurchase, Partner } from "@shared/schema";

export default function PlanningPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("recurring");
  
  // Dialog states for recurring transactions
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<RecurringTransaction | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  // Dialog states for future purchases
  const [isPurchaseDialogOpen, setIsPurchaseDialogOpen] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState<FuturePurchase | null>(null);
  const [isPurchaseEditDialogOpen, setIsPurchaseEditDialogOpen] = useState(false);

  // Получаем данные партнеров для проверки доступа
  const { data: partners = [], isLoading: partnersLoading } = useQuery<Partner[]>({
    queryKey: ["/api/partners"],
  });

  // Получаем данные планирования
  const { data: recurringTransactions = [], isLoading: recurringLoading } = useQuery<RecurringTransaction[]>({
    queryKey: ["/api/planning/recurring-transactions"],
    enabled: partners.length > 0,
  });

  const { data: budgetForecasts = [], isLoading: forecastsLoading } = useQuery<BudgetForecast[]>({
    queryKey: ["/api/planning/budget-forecasts"],
    enabled: partners.length > 0,
  });

  const { data: savingsPlans = [], isLoading: savingsLoading } = useQuery<SavingsPlan[]>({
    queryKey: ["/api/planning/savings-plans"],
    enabled: partners.length > 0,
  });

  const { data: futurePurchases = [], isLoading: purchasesLoading } = useQuery<FuturePurchase[]>({
    queryKey: ["/api/planning/future-purchases"],
    enabled: partners.length > 0,
  });

  // Удаление recurring transaction  
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/planning/recurring-transactions/${id}`);
    },
    onSuccess: () => {
      toast({
        title: "Успешно!",
        description: "Повторяющаяся операция удалена",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/planning/recurring-transactions"] });
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка",
        description: error.message || "Не удалось удалить операцию",
        variant: "destructive",
      });
    },
  });

  // Удаление future purchase
  const deletePurchaseMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/planning/future-purchases/${id}`);
    },
    onSuccess: () => {
      toast({
        title: "Успешно!",
        description: "Покупка удалена",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/planning/future-purchases"] });
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка",
        description: error.message || "Не удалось удалить покупку",
        variant: "destructive",
      });
    },
  });

  // Функции для управления диалогами
  const handleEditTransaction = (transaction: RecurringTransaction) => {
    setEditingTransaction(transaction);
    setIsEditDialogOpen(true);
  };

  const handleEditPurchase = (purchase: FuturePurchase) => {
    setEditingPurchase(purchase);
    setIsPurchaseEditDialogOpen(true);
  };

  const handleDeleteTransaction = (id: number) => {
    if (window.confirm("Вы уверены, что хотите удалить эту операцию?")) {
      deleteMutation.mutate(id);
    }
  };

  const handleDeletePurchase = (id: number) => {
    if (window.confirm("Вы уверены, что хотите удалить эту покупку?")) {
      deletePurchaseMutation.mutate(id);
    }
  };

  // Если нет партнеров, показываем приглашение к настройке
  if (!partnersLoading && partners.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
        <div className="container mx-auto px-4 py-12">
          <div className="max-w-2xl mx-auto text-center">
            <div className="w-20 h-20 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-6">
              <Calendar className="w-10 h-10 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900 mb-4">Планирование бюджета</h1>
            <p className="text-gray-600 mb-8 text-lg">
              Создайте профиль партнера, чтобы начать планировать ваши финансы: 
              повторяющиеся траты, бюджетные прогнозы и планы накоплений.
            </p>
            <Link href="/">
              <Button size="lg" className="px-8" data-testid="button-setup-planning">
                <Users className="w-5 h-5 mr-2" />
                Настроить партнера
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (partnersLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
        <div className="container mx-auto px-4 py-8">
          {/* Skeleton loading */}
          <div className="space-y-6">
            <div className="h-8 w-64 bg-gray-200 rounded-md animate-pulse" />
            <div className="grid gap-6 md:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-32 bg-gray-200 rounded-lg animate-pulse" />
              ))}
            </div>
            <div className="h-96 bg-gray-200 rounded-lg animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  const userPartner = partners[0]; // Текущий пользователь

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <div className="container mx-auto px-2 sm:px-4 py-3 sm:py-6 lg:py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4 sm:mb-8">
          <div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Планирование бюджета
            </h1>
            <p className="text-xs sm:text-sm lg:text-base text-gray-600 mt-1 sm:mt-2">
              Управляйте повторяющимися тратами, прогнозами и планами накоплений
            </p>
          </div>
          <Badge variant="secondary" className="text-xs sm:text-sm">
            <Clock className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
            {userPartner?.name || 'Партнер'}
          </Badge>
        </div>

        {/* Summary Cards */}
        <div className="grid gap-3 sm:gap-4 lg:gap-6 grid-cols-1 sm:grid-cols-3 mb-4 sm:mb-8">
          <Card>
            <CardContent className="pt-3 sm:pt-4 lg:pt-6 p-3 sm:p-4 lg:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs sm:text-sm font-medium text-gray-600">Повторяющиеся</p>
                  <p className="text-xl sm:text-2xl font-bold text-blue-600">
                    {recurringTransactions.length}
                  </p>
                </div>
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <Repeat className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-3 sm:pt-4 lg:pt-6 p-3 sm:p-4 lg:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs sm:text-sm font-medium text-gray-600">Прогнозы</p>
                  <p className="text-xl sm:text-2xl font-bold text-purple-600">
                    {budgetForecasts.length}
                  </p>
                </div>
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-purple-100 rounded-full flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6 text-purple-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Накопления</p>
                  <p className="text-2xl font-bold text-green-600">
                    {savingsPlans.length}
                  </p>
                </div>
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                  <Target className="w-6 h-6 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 p-1 bg-white border">
            <TabsTrigger 
              value="recurring" 
              className="data-[state=active]:bg-blue-500 data-[state=active]:text-white"
              data-testid="tab-recurring"
            >
              <Repeat className="w-4 h-4 mr-2" />
              Повторяющиеся
            </TabsTrigger>
            <TabsTrigger 
              value="forecasts"
              className="data-[state=active]:bg-purple-500 data-[state=active]:text-white"
              data-testid="tab-forecasts"
            >
              <TrendingUp className="w-4 h-4 mr-2" />
              Прогнозы
            </TabsTrigger>
            <TabsTrigger 
              value="savings"
              className="data-[state=active]:bg-green-500 data-[state=active]:text-white"
              data-testid="tab-savings"
            >
              <Target className="w-4 h-4 mr-2" />
              Накопления
            </TabsTrigger>
            <TabsTrigger 
              value="purchases"
              className="data-[state=active]:bg-orange-500 data-[state=active]:text-white"
              data-testid="tab-purchases"
            >
              <ShoppingBag className="w-4 h-4 mr-2" />
              Будущие покупки
            </TabsTrigger>
          </TabsList>

          {/* Recurring Transactions Tab */}
          <TabsContent value="recurring" className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl text-blue-600">Повторяющиеся операции</CardTitle>
                    <CardDescription>
                      Автоматически отслеживайте регулярные доходы и расходы
                    </CardDescription>
                  </div>
                  <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
                    <DialogTrigger asChild>
                      <Button className="bg-blue-500 hover:bg-blue-600" data-testid="button-add-recurring">
                        <Plus className="w-4 h-4 mr-2" />
                        Добавить
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                      <RecurringTransactionForm
                        partner={userPartner}
                        onClose={() => setIsCreateDialogOpen(false)}
                      />
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                {recurringLoading ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-16 bg-gray-100 rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : recurringTransactions.length === 0 ? (
                  <div className="text-center py-12">
                    <Repeat className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500 mb-4">Нет повторяющихся операций</p>
                    <p className="text-sm text-gray-400">
                      Добавьте регулярные доходы или расходы для автоматического отслеживания
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {recurringTransactions.map((transaction) => (
                      <div key={transaction.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50">
                        <div className="flex items-center space-x-4">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                            transaction.category === 'income' ? 'bg-green-100' : 
                            transaction.category === 'expense' ? 'bg-red-100' : 'bg-blue-100'
                          }`}>
                            <DollarSign className={`w-5 h-5 ${
                              transaction.category === 'income' ? 'text-green-600' : 
                              transaction.category === 'expense' ? 'text-red-600' : 'text-blue-600'
                            }`} />
                          </div>
                          <div>
                            <p className="font-medium">{transaction.title}</p>
                            <p className="text-sm text-gray-500">{transaction.description}</p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-4">
                          <div className="text-right">
                            <p className={`font-semibold ${
                              transaction.category === 'income' ? 'text-green-600' : 
                              transaction.category === 'expense' ? 'text-red-600' : 'text-blue-600'
                            }`}>
                              {transaction.category === 'income' ? '+' : transaction.category === 'expense' ? '-' : ''}${Number(transaction.amount).toLocaleString()}
                            </p>
                            <p className="text-sm text-gray-500">
                              {transaction.type === 'monthly' ? `Каждые ${transaction.frequency} мес.` : 
                               transaction.type === 'weekly' ? `Каждые ${transaction.frequency} нед.` : 
                               transaction.type === 'yearly' ? `Каждые ${transaction.frequency} г.` : 
                               `Каждые ${transaction.frequency} период.`}
                            </p>
                          </div>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm" data-testid={`button-menu-${transaction.id}`}>
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem 
                                onClick={() => handleEditTransaction(transaction)}
                                data-testid={`button-edit-${transaction.id}`}
                              >
                                <Edit3 className="w-4 h-4 mr-2" />
                                Редактировать
                              </DropdownMenuItem>
                              <DropdownMenuItem 
                                onClick={() => handleDeleteTransaction(transaction.id)}
                                className="text-red-600 hover:text-red-700"
                                data-testid={`button-delete-${transaction.id}`}
                              >
                                <Trash2 className="w-4 h-4 mr-2" />
                                Удалить
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Budget Forecasts Tab */}
          <TabsContent value="forecasts" className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl text-purple-600">Бюджетные прогнозы</CardTitle>
                    <CardDescription>
                      Планируйте будущие финансы на основе текущих данных
                    </CardDescription>
                  </div>
                  <Button className="bg-purple-500 hover:bg-purple-600" data-testid="button-add-forecast">
                    <Plus className="w-4 h-4 mr-2" />
                    Создать прогноз
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {forecastsLoading ? (
                  <div className="space-y-4">
                    {[1, 2].map((i) => (
                      <div key={i} className="h-24 bg-gray-100 rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : budgetForecasts.length === 0 ? (
                  <div className="text-center py-12">
                    <TrendingUp className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500 mb-4">Нет бюджетных прогнозов</p>
                    <p className="text-sm text-gray-400">
                      Создайте прогноз для планирования финансов на будущее
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {budgetForecasts.map((forecast) => (
                      <div key={forecast.id} className="p-4 border rounded-lg hover:bg-gray-50">
                        <div className="flex items-center justify-between mb-2">
                          <h3 className="font-medium">{forecast.title}</h3>
                          <Badge variant="outline">{forecast.timeHorizon} лет</Badge>
                        </div>
                        <p className="text-sm text-gray-600 mb-3">{forecast.notes || 'Нет описания'}</p>
                        <div className="grid grid-cols-3 gap-4 text-sm">
                          <div>
                            <span className="text-gray-500">Доход:</span>
                            <p className="font-medium text-green-600">
                              ${(forecast.projectedIncome || 0).toLocaleString()}
                            </p>
                          </div>
                          <div>
                            <span className="text-gray-500">Расходы:</span>
                            <p className="font-medium text-red-600">
                              ${(forecast.projectedExpenses || 0).toLocaleString()}
                            </p>
                          </div>
                          <div>
                            <span className="text-gray-500">Прибыль:</span>
                            <p className="font-medium text-blue-600">
                              ${((Number(forecast.projectedIncome) || 0) - (Number(forecast.projectedExpenses) || 0)).toLocaleString()}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Savings Plans Tab */}
          <TabsContent value="savings" className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl text-green-600">Планы накоплений</CardTitle>
                    <CardDescription>
                      Достигайте финансовых целей с помощью планирования
                    </CardDescription>
                  </div>
                  <Button className="bg-green-500 hover:bg-green-600" data-testid="button-add-savings">
                    <Plus className="w-4 h-4 mr-2" />
                    Новый план
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {savingsLoading ? (
                  <div className="space-y-4">
                    {[1, 2].map((i) => (
                      <div key={i} className="h-32 bg-gray-100 rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : savingsPlans.length === 0 ? (
                  <div className="text-center py-12">
                    <Target className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500 mb-4">Нет планов накоплений</p>
                    <p className="text-sm text-gray-400">
                      Создайте план для достижения финансовых целей
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {savingsPlans.map((plan) => {
                      const currentAmount = Number(plan.currentAmount) || 0;
                      const targetAmount = Number(plan.targetAmount) || 0;
                      const progress = targetAmount > 0 ? (currentAmount / targetAmount) * 100 : 0;
                      const remainingAmount = targetAmount - currentAmount;
                      const daysLeft = plan.targetDate ? 
                        Math.ceil((new Date(plan.targetDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)) : 0;

                      return (
                        <div key={plan.id} className="p-4 border rounded-lg hover:bg-gray-50">
                          <div className="flex items-center justify-between mb-3">
                            <div>
                              <h3 className="font-medium">{plan.title}</h3>
                              <p className="text-sm text-gray-600">{plan.description}</p>
                            </div>
                            <Badge variant={daysLeft > 30 ? "default" : "destructive"}>
                              {daysLeft > 0 ? `${daysLeft} дней` : 'Просрочено'}
                            </Badge>
                          </div>
                          
                          <div className="space-y-3">
                            <div className="flex justify-between text-sm">
                              <span>${currentAmount.toLocaleString()} накоплено</span>
                              <span>Цель: ${targetAmount.toLocaleString()}</span>
                            </div>
                            <Progress value={progress} className="h-2" />
                            <div className="flex justify-between text-xs text-gray-500">
                              <span>{progress.toFixed(1)}% выполнено</span>
                              <span>Осталось: ${remainingAmount.toLocaleString()}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Future Purchases Tab */}
          <TabsContent value="purchases" className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl text-orange-600">Будущие покупки</CardTitle>
                    <CardDescription>
                      Планируйте крупные покупки или создавайте список желаний
                    </CardDescription>
                  </div>
                  <Dialog open={isPurchaseDialogOpen} onOpenChange={setIsPurchaseDialogOpen}>
                    <DialogTrigger asChild>
                      <Button className="bg-orange-500 hover:bg-orange-600" data-testid="button-add-purchase">
                        <Plus className="w-4 h-4 mr-2" />
                        Новая покупка
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                      {partners[0] && (
                        <FuturePurchaseForm 
                          partner={partners[0]} 
                          onClose={() => setIsPurchaseDialogOpen(false)} 
                        />
                      )}
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                {purchasesLoading ? (
                  <div className="space-y-4">
                    {[1, 2].map((i) => (
                      <div key={i} className="h-24 bg-gray-100 rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : futurePurchases.length === 0 ? (
                  <div className="text-center py-12">
                    <ShoppingBag className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500 mb-4">Нет будущих покупок</p>
                    <p className="text-sm text-gray-400">
                      Добавьте желаемую покупку с датой или без
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Planned Purchases (with date) */}
                    {futurePurchases.filter(p => p.targetDate).length > 0 && (
                      <div>
                        <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center">
                          <Calendar className="w-5 h-5 mr-2 text-orange-500" />
                          Запланированные покупки
                        </h3>
                        <div className="space-y-3">
                          {futurePurchases
                            .filter(p => p.targetDate)
                            .sort((a, b) => new Date(a.targetDate!).getTime() - new Date(b.targetDate!).getTime())
                            .map((purchase) => {
                              const daysLeft = Math.ceil((new Date(purchase.targetDate!).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
                              
                              return (
                                <div key={purchase.id} className="p-4 border border-orange-200 rounded-lg bg-orange-50/50 hover:bg-orange-50">
                                  <div className="flex items-center justify-between">
                                    <div className="flex-1">
                                      <div className="flex items-center justify-between mb-2">
                                        <h4 className="font-medium text-gray-900">{purchase.title}</h4>
                                        <DropdownMenu>
                                          <DropdownMenuTrigger asChild>
                                            <Button variant="ghost" size="sm" data-testid={`menu-purchase-${purchase.id}`}>
                                              <MoreVertical className="w-4 h-4" />
                                            </Button>
                                          </DropdownMenuTrigger>
                                          <DropdownMenuContent>
                                            <DropdownMenuItem onClick={() => handleEditPurchase(purchase)}>
                                              <Edit3 className="w-4 h-4 mr-2" />
                                              Редактировать
                                            </DropdownMenuItem>
                                            <DropdownMenuItem 
                                              onClick={() => handleDeletePurchase(purchase.id)}
                                              className="text-red-600"
                                            >
                                              <Trash2 className="w-4 h-4 mr-2" />
                                              Удалить
                                            </DropdownMenuItem>
                                          </DropdownMenuContent>
                                        </DropdownMenu>
                                      </div>
                                      {purchase.description && (
                                        <p className="text-sm text-gray-600 mb-2">{purchase.description}</p>
                                      )}
                                      <div className="flex items-center justify-between text-sm">
                                        <span className="font-semibold text-orange-600">
                                          ${Number(purchase.amount).toLocaleString()}
                                        </span>
                                        <Badge variant={daysLeft > 0 ? "default" : "destructive"}>
                                          {daysLeft > 0 ? `${daysLeft} дней` : 'Просрочено'}
                                        </Badge>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    )}

                    {/* Wishlist (without date) */}
                    {futurePurchases.filter(p => !p.targetDate).length > 0 && (
                      <div>
                        <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center">
                          <ShoppingBag className="w-5 h-5 mr-2 text-orange-500" />
                          Список желаний
                        </h3>
                        <div className="space-y-3">
                          {futurePurchases
                            .filter(p => !p.targetDate)
                            .map((purchase) => (
                              <div key={purchase.id} className="p-4 border rounded-lg hover:bg-gray-50">
                                <div className="flex items-center justify-between">
                                  <div className="flex-1">
                                    <div className="flex items-center justify-between mb-2">
                                      <h4 className="font-medium text-gray-900">{purchase.title}</h4>
                                      <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                          <Button variant="ghost" size="sm" data-testid={`menu-purchase-${purchase.id}`}>
                                            <MoreVertical className="w-4 h-4" />
                                          </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent>
                                          <DropdownMenuItem onClick={() => handleEditPurchase(purchase)}>
                                            <Edit3 className="w-4 h-4 mr-2" />
                                            Редактировать
                                          </DropdownMenuItem>
                                          <DropdownMenuItem 
                                            onClick={() => handleDeletePurchase(purchase.id)}
                                            className="text-red-600"
                                          >
                                            <Trash2 className="w-4 h-4 mr-2" />
                                            Удалить
                                          </DropdownMenuItem>
                                        </DropdownMenuContent>
                                      </DropdownMenu>
                                    </div>
                                    {purchase.description && (
                                      <p className="text-sm text-gray-600 mb-2">{purchase.description}</p>
                                    )}
                                    <span className="font-semibold text-orange-600">
                                      ${Number(purchase.amount).toLocaleString()}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Edit Dialog for Recurring Transactions */}
        <Dialog open={isEditDialogOpen} onOpenChange={(open) => {
          setIsEditDialogOpen(open);
          if (!open) setEditingTransaction(null);
        }}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            {editingTransaction && userPartner && (
              <RecurringTransactionForm
                partner={userPartner}
                transaction={editingTransaction}
                onClose={() => {
                  setIsEditDialogOpen(false);
                  setEditingTransaction(null);
                }}
              />
            )}
          </DialogContent>
        </Dialog>

        {/* Edit Dialog for Future Purchases */}
        <Dialog open={isPurchaseEditDialogOpen} onOpenChange={(open) => {
          setIsPurchaseEditDialogOpen(open);
          if (!open) setEditingPurchase(null);
        }}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            {editingPurchase && userPartner && (
              <FuturePurchaseForm
                partner={userPartner}
                purchase={editingPurchase}
                onClose={() => {
                  setIsPurchaseEditDialogOpen(false);
                  setEditingPurchase(null);
                }}
              />
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}