import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BarChart3, PieChart, Settings, TrendingUp, Calendar, DollarSign } from "lucide-react";
import CategoryManagement from "@/components/category-management";
import EnhancedStatistics from "@/components/enhanced-statistics";

export default function CategoriesPage() {
  const { user, partner } = useAuth();
  const [activeTab, setActiveTab] = useState("statistics");

  if (!user || !partner) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-purple-50">
        <div className="text-center">
          <div className="w-20 h-20 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-6">
            <BarChart3 className="w-10 h-10 text-white" />
          </div>
          <h2 className="text-3xl font-bold text-gray-900 mb-4">
            Авторизация требуется
          </h2>
          <p className="text-gray-600 mb-8 text-lg">
            Для доступа к статистике категорий необходимо войти в систему и создать профиль партнера.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Статистика по категориям
            </h1>
            <p className="text-gray-600 mt-2">
              Анализируйте расходы по категориям, отслеживайте тренды и управляйте бюджетом
            </p>
          </div>
          <Badge variant="secondary" className="text-sm">
            <Calendar className="w-4 h-4 mr-1" />
            {partner?.name || 'Партнер'}
          </Badge>
        </div>

        {/* Quick Stats Cards */}
        <div className="grid gap-6 md:grid-cols-4 mb-8">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Всего категорий</p>
                  <p className="text-2xl font-bold text-blue-600">
                    {/* Will be populated by statistics */}
                    --
                  </p>
                </div>
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <BarChart3 className="w-6 h-6 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Топ категория</p>
                  <p className="text-2xl font-bold text-purple-600">
                    {/* Will be populated by statistics */}
                    --
                  </p>
                </div>
                <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-purple-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Общие расходы</p>
                  <p className="text-2xl font-bold text-green-600">
                    {/* Will be populated by statistics */}
                    $--
                  </p>
                </div>
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                  <DollarSign className="w-6 h-6 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Распределение</p>
                  <p className="text-2xl font-bold text-orange-600">
                    {/* Will be populated by statistics */}
                    --%
                  </p>
                </div>
                <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center">
                  <PieChart className="w-6 h-6 text-orange-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-2 p-1 bg-white border">
            <TabsTrigger 
              value="statistics" 
              className="data-[state=active]:bg-blue-500 data-[state=active]:text-white"
              data-testid="tab-statistics"
            >
              <BarChart3 className="w-4 h-4 mr-2" />
              Аналитика и Графики
            </TabsTrigger>
            <TabsTrigger 
              value="management"
              className="data-[state=active]:bg-purple-500 data-[state=active]:text-white"
              data-testid="tab-management"
            >
              <Settings className="w-4 h-4 mr-2" />
              Управление категориями
            </TabsTrigger>
          </TabsList>

          {/* Statistics & Analytics Tab */}
          <TabsContent value="statistics" className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl text-blue-600">Детальная аналитика по категориям</CardTitle>
                    <CardDescription>
                      Диаграммы трат, тренды, сравнения с прошлыми периодами и топ категории
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {/* Enhanced Statistics Component with full analytics */}
                <EnhancedStatistics 
                  partner={{
                    ...partner,
                    // Mock additional Partner fields that EnhancedStatistics might need
                    userId: 0,
                    createdAt: null,
                    updatedAt: null,
                    activeIncome: null,
                    passiveIncome: null,
                    investmentReturns: null,
                    basicExpenses: null,
                    personalExpenses: null,
                    investments: null,
                  }} 
                  className="w-full"
                />
              </CardContent>
            </Card>
          </TabsContent>

          {/* Category Management Tab */}
          <TabsContent value="management" className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl text-purple-600">Управление категориями</CardTitle>
                    <CardDescription>
                      Создавайте, редактируйте и настраивайте категории для учёта расходов
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <CategoryManagement partnerId={partner.id} />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}