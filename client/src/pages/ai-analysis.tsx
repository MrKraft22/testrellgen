import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Goal } from "@shared/schema";
import { PremiumFeatureGate } from "@/components/premium-feature-gate";
import { 
  Brain, 
  TrendingUp, 
  TrendingDown, 
  Target,
  Lightbulb,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  Zap,
  PieChart,
  Calendar,
  Calculator,
  ExternalLink,
  Users,
  PlusCircle,
  ArrowRight
} from "lucide-react";

interface FinancialAnalysis {
  insights: string[];
  recommendations: string[];
  expenseOptimization: Array<{
    category: string;
    currentAmount: number;
    recommendedAmount: number;
    potentialSavings: number;
    reasoning: string;
  }>;
  goalRecommendations: Array<{
    goalId: number;
    suggestion: string;
    priority: 'high' | 'medium' | 'low';
    estimatedTimeframe: string;
  }>;
}

interface SmartTips {
  tips: string[];
}

interface GoalAnalysis {
  feasible: boolean;
  recommendedTimeframe: string;
  monthlyContributionNeeded: number;
  suggestions: string[];
}

export default function AIAnalysisPage() {
  const [selectedGoalId, setSelectedGoalId] = useState<number | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Main AI Analysis Query
  const { 
    data: analysis, 
    isLoading: analysisLoading, 
    error: analysisError,
    refetch: refetchAnalysis 
  } = useQuery<FinancialAnalysis>({
    queryKey: ['/api/ai/analysis'],
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: (failureCount, error: any) => {
      // Don't retry on 403 (permission issues)
      if (error?.status === 403) return false;
      return failureCount < 2;
    },
  });

  // Smart Tips Query
  const { 
    data: smartTips, 
    isLoading: tipsLoading, 
    error: tipsError,
    refetch: refetchTips 
  } = useQuery<SmartTips>({
    queryKey: ['/api/ai/tips'],
    staleTime: 10 * 60 * 1000, // 10 minutes
    retry: (failureCount, error: any) => {
      // Don't retry on 403 (permission issues)
      if (error?.status === 403) return false;
      return failureCount < 2;
    },
  });

  // Goals Query for Goal Analysis
  const { 
    data: goals, 
    isLoading: goalsLoading, 
    error: goalsError 
  } = useQuery<Goal[]>({
    queryKey: ['/api/goals'],
    staleTime: 1 * 60 * 1000,
  });

  // Goal Analysis Query (conditional)
  const { 
    data: goalAnalysis, 
    isLoading: goalAnalysisLoading,
    error: goalAnalysisError 
  } = useQuery<GoalAnalysis>({
    queryKey: [`/api/ai/goal-analysis/${selectedGoalId}`, selectedGoalId],
    enabled: !!selectedGoalId,
    staleTime: 5 * 60 * 1000,
    retry: (failureCount, error: any) => {
      // Don't retry on 403 (permission issues)
      if (error?.status === 403) return false;
      return failureCount < 2;
    },
  });

  // Refresh Analysis Mutation
  const refreshAnalysisMutation = useMutation({
    mutationFn: async () => {
      const [analysisRes, tipsRes] = await Promise.all([
        refetchAnalysis(),
        refetchTips()
      ]);
      
      // Check if either refetch failed and throw to trigger onError
      if (analysisRes.status === 'error') {
        throw analysisRes.error;
      }
      if (tipsRes.status === 'error') {
        throw tipsRes.error;
      }
      
      return { analysis: analysisRes.data, tips: tipsRes.data };
    },
    onSuccess: () => {
      toast({
        title: "✨ Анализ обновлен",
        description: "Получены новые AI рекомендации на основе ваших данных",
      });
    },
    onError: (error: any) => {
      const errorInfo = getErrorMessage(error);
      toast({
        title: errorInfo?.title || "⚠️ Ошибка обновления",
        description: errorInfo?.message || "Не удалось обновить AI анализ. Попробуйте позже.",
        variant: "destructive",
      });
    },
  });

  const getPriorityColor = (priority: 'high' | 'medium' | 'low') => {
    switch (priority) {
      case 'high': return 'bg-red-500';
      case 'medium': return 'bg-yellow-500';
      case 'low': return 'bg-green-500';
      default: return 'bg-gray-500';
    }
  };

  const getPriorityText = (priority: 'high' | 'medium' | 'low') => {
    switch (priority) {
      case 'high': return 'Высокий';
      case 'medium': return 'Средний';
      case 'low': return 'Низкий';
      default: return 'Неизвестно';
    }
  };

  // Function to get user-friendly error message
  const getErrorMessage = (error: any) => {
    if (!error) return null;
    
    // Handle 403 errors (most common issue)
    if (error.status === 403) {
      return {
        title: "Требуется профиль партнера",
        message: "Чтобы получить персональные AI рекомендации, вам нужно создать профиль партнера в системе.",
        action: "Перейдите в раздел 'Главная' и создайте профиль партнера для анализа ваших финансов.",
        icon: AlertTriangle,
        color: "text-orange-600"
      };
    }

    // Handle other HTTP errors
    if (error.status >= 400) {
      return {
        title: "Ошибка загрузки данных",
        message: `Сервер вернул ошибку ${error.status}. Попробуйте обновить страницу.`,
        action: "Если проблема продолжается, обратитесь в поддержку.",
        icon: AlertTriangle,
        color: "text-red-600"
      };
    }

    // Handle network errors
    return {
      title: "Проблема с подключением",
      message: "Не удалось загрузить данные. Проверьте интернет-соединение.",
      action: "Попробуйте обновить страницу или повторите попытку позже.",
      icon: AlertTriangle,
      color: "text-red-600"
    };
  };

  // Check if user has access to AI features
  const hasAIAccess = !analysisError && !tipsError;
  const aiErrorInfo = getErrorMessage(analysisError || tipsError);

  // Check data completeness for meaningful AI analysis
  const checkDataCompleteness = () => {
    const issues = [];
    const suggestions = [];
    
    // Check for goals
    if (!goals || goals.length === 0) {
      issues.push('Нет финансовых целей для анализа');
      suggestions.push({
        text: 'Создайте общие цели',
        action: 'goals',
        icon: Target,
        description: 'Добавьте цели чтобы получить персональные рекомендации по их достижению'
      });
    }

    // For now, assume we have partner data if we reach this point
    // (since the 403 error would have caught the missing partner profile issue)

    if (issues.length === 0) {
      return {
        level: 'complete',
        message: 'Данные готовы для полного AI анализа',
        suggestions: []
      };
    }

    if (issues.length <= 1) {
      return {
        level: 'good',
        message: 'Ваши данные почти готовы для полного анализа',
        issues,
        suggestions
      };
    }

    return {
      level: 'minimal',
      message: 'Для качественного AI анализа нужно дополнить данные',
      issues,
      suggestions
    };
  };

  const dataCompleteness = checkDataCompleteness();

  return (
    <PremiumFeatureGate
      featureName="AI Financial Analysis"
      description="Get AI-powered insights, expense optimization tips, and personalized financial recommendations."
    >
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-indigo-950">
        <div className="container mx-auto px-2 sm:px-4 lg:px-6 py-3 sm:py-6 lg:py-8 space-y-4 sm:space-y-8">
        {/* Header */}
        <div className="text-center space-y-3 sm:space-y-4">
          <div className="flex items-center justify-center gap-2 sm:gap-3">
            <Brain className="h-6 w-6 sm:h-8 sm:w-8 text-indigo-600" />
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 dark:text-white">
              AI Финансовый Анализ
            </h1>
          </div>
          <p className="text-sm sm:text-base lg:text-lg text-gray-600 dark:text-gray-300 px-2">
            Персональные рекомендации и инсайты на основе ваших финансовых данных
          </p>
          
          <Button 
            onClick={() => refreshAnalysisMutation.mutate()} 
            disabled={refreshAnalysisMutation.isPending || !hasAIAccess}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 h-9 sm:h-10"
            data-testid="refresh-analysis-button"
            size="sm"
          >
            {refreshAnalysisMutation.isPending ? (
              <>
                <div className="animate-spin h-3 w-3 sm:h-4 sm:w-4 border-2 border-white border-t-transparent rounded-full mr-2" />
                <span className="text-xs sm:text-sm">Анализирую...</span>
              </>
            ) : (
              <>
                <Zap className="h-3 w-3 sm:h-4 sm:w-4 mr-2" />
                <span className="text-xs sm:text-sm">Обновить анализ</span>
              </>
            )}
          </Button>
          
          {aiErrorInfo && (
            <Card className="border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-950/20">
              <CardContent className="pt-3 sm:pt-4 lg:pt-6 p-3 sm:p-4 lg:p-6">
                <div className="flex items-start gap-2 sm:gap-3">
                  <aiErrorInfo.icon className={`h-4 w-4 sm:h-5 sm:w-5 mt-0.5 ${aiErrorInfo.color} flex-shrink-0`} />
                  <div className="space-y-1 sm:space-y-2">
                    <h3 className="text-sm sm:text-base font-semibold text-gray-900 dark:text-white">
                      {aiErrorInfo.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-700 dark:text-gray-300">
                      {aiErrorInfo.message}
                    </p>
                    <p className="text-xs text-gray-600 dark:text-gray-400">
                      {aiErrorInfo.action}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <Tabs defaultValue="analysis" className="w-full">
          <TabsList className="grid w-full grid-cols-3 h-auto">
            <TabsTrigger value="analysis" data-testid="tab-analysis" className="text-xs sm:text-sm px-2 sm:px-3 py-2">
              <PieChart className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
              <span className="hidden sm:inline">Основной анализ</span>
              <span className="sm:hidden">Анализ</span>
            </TabsTrigger>
            <TabsTrigger value="tips" data-testid="tab-tips" className="text-xs sm:text-sm px-2 sm:px-3 py-2">
              <Lightbulb className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
              <span className="hidden sm:inline">Умные советы</span>
              <span className="sm:hidden">Советы</span>
            </TabsTrigger>
            <TabsTrigger value="goals" data-testid="tab-goals" className="text-xs sm:text-sm px-2 sm:px-3 py-2">
              <Target className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
              <span className="hidden sm:inline">Анализ целей</span>
              <span className="sm:hidden">Цели</span>
            </TabsTrigger>
          </TabsList>

          {/* Main Analysis Tab */}
          <TabsContent value="analysis" className="space-y-3 sm:space-y-6">
            {analysisLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[1, 2, 3, 4].map((i) => (
                  <Card key={i}>
                    <CardHeader>
                      <Skeleton className="h-6 w-3/4" />
                      <Skeleton className="h-4 w-1/2" />
                    </CardHeader>
                    <CardContent>
                      <Skeleton className="h-20 w-full" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : analysis ? (
              <>
                {/* Insights Section */}
                <Card className="border-blue-200 dark:border-blue-800">
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <TrendingUp className="h-5 w-5 mr-2 text-blue-600" />
                      Ключевые инсайты
                    </CardTitle>
                    <CardDescription>
                      AI анализ вашего финансового состояния
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {analysis.insights.map((insight, index) => (
                        <div 
                          key={index} 
                          className="p-4 bg-blue-50 dark:bg-blue-950/20 rounded-lg border-l-4 border-blue-500"
                          data-testid={`insight-${index}`}
                        >
                          <p className="text-gray-700 dark:text-gray-300">{insight}</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Recommendations Section */}
                <Card className="border-green-200 dark:border-green-800">
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <CheckCircle2 className="h-5 w-5 mr-2 text-green-600" />
                      Рекомендации
                    </CardTitle>
                    <CardDescription>
                      Действенные советы для улучшения финансов
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {analysis.recommendations.map((recommendation, index) => (
                        <div 
                          key={index} 
                          className="p-4 bg-green-50 dark:bg-green-950/20 rounded-lg border-l-4 border-green-500"
                          data-testid={`recommendation-${index}`}
                        >
                          <p className="text-gray-700 dark:text-gray-300">{recommendation}</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Expense Optimization */}
                {analysis.expenseOptimization.length > 0 && (
                  <Card className="border-orange-200 dark:border-orange-800">
                    <CardHeader>
                      <CardTitle className="flex items-center">
                        <Calculator className="h-5 w-5 mr-2 text-orange-600" />
                        Оптимизация расходов
                      </CardTitle>
                      <CardDescription>
                        Возможности для экономии и перераспределения бюджета
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        {analysis.expenseOptimization.map((optimization, index) => (
                          <div 
                            key={index} 
                            className="p-4 bg-orange-50 dark:bg-orange-950/20 rounded-lg"
                            data-testid={`optimization-${index}`}
                          >
                            <div className="flex justify-between items-start mb-3">
                              <h4 className="font-semibold text-gray-900 dark:text-white">
                                {optimization.category}
                              </h4>
                              <Badge className="bg-orange-600">
                                Экономия: ${optimization.potentialSavings.toLocaleString()}
                              </Badge>
                            </div>
                            <div className="grid grid-cols-2 gap-4 mb-3">
                              <div>
                                <p className="text-sm text-gray-600 dark:text-gray-400">Текущий расход:</p>
                                <p className="font-semibold text-red-600">
                                  ${optimization.currentAmount.toLocaleString()}
                                </p>
                              </div>
                              <div>
                                <p className="text-sm text-gray-600 dark:text-gray-400">Рекомендуемый:</p>
                                <p className="font-semibold text-green-600">
                                  ${optimization.recommendedAmount.toLocaleString()}
                                </p>
                              </div>
                            </div>
                            <p className="text-gray-700 dark:text-gray-300 text-sm">
                              {optimization.reasoning}
                            </p>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Goal Recommendations */}
                {analysis.goalRecommendations.length > 0 && (
                  <Card className="border-purple-200 dark:border-purple-800">
                    <CardHeader>
                      <CardTitle className="flex items-center">
                        <Target className="h-5 w-5 mr-2 text-purple-600" />
                        Рекомендации по целям
                      </CardTitle>
                      <CardDescription>
                        Персональные советы для достижения ваших финансовых целей
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        {analysis.goalRecommendations.map((goalRec, index) => (
                          <div 
                            key={index} 
                            className="p-4 bg-purple-50 dark:bg-purple-950/20 rounded-lg"
                            data-testid={`goal-recommendation-${index}`}
                          >
                            <div className="flex justify-between items-start mb-3">
                              <h4 className="font-semibold text-gray-900 dark:text-white">
                                Цель #{goalRec.goalId}
                              </h4>
                              <div className="flex items-center space-x-2">
                                <Badge className={getPriorityColor(goalRec.priority)}>
                                  {getPriorityText(goalRec.priority)}
                                </Badge>
                                <Badge variant="outline">
                                  <Calendar className="h-3 w-3 mr-1" />
                                  {goalRec.estimatedTimeframe}
                                </Badge>
                              </div>
                            </div>
                            <p className="text-gray-700 dark:text-gray-300">
                              {goalRec.suggestion}
                            </p>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </>
            ) : analysisError ? (
              <Card className="border-red-200 dark:border-red-800">
                <CardContent className="text-center py-8">
                  <AlertTriangle className="h-12 w-12 mx-auto text-red-600 mb-4" />
                  <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                    {getErrorMessage(analysisError)?.title}
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400 mb-2">
                    {getErrorMessage(analysisError)?.message}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-500">
                    {getErrorMessage(analysisError)?.action}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="text-center py-8">
                  <Brain className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                  <div className="space-y-4">
                    <p className="text-gray-600 dark:text-gray-400">
                      Нажмите "Обновить анализ" для получения персональных рекомендаций
                    </p>
                    
                    {dataCompleteness.level !== 'complete' && (
                      <div className={`p-4 rounded-lg border ${
                        dataCompleteness.level === 'minimal' 
                          ? 'bg-orange-50 dark:bg-orange-950/20 border-orange-200 dark:border-orange-800'
                          : 'bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800'
                      }`}>
                        <div className="space-y-4">
                          <div className="flex items-start space-x-3">
                            <Lightbulb className={`h-5 w-5 mt-0.5 ${
                              dataCompleteness.level === 'minimal' ? 'text-orange-600' : 'text-blue-600'
                            }`} />
                            <div className="text-left">
                              <h4 className={`font-medium mb-2 ${
                                dataCompleteness.level === 'minimal' 
                                  ? 'text-orange-900 dark:text-orange-100'
                                  : 'text-blue-900 dark:text-blue-100'
                              }`}>
                                💡 Совет для лучшего анализа
                              </h4>
                              <p className={`text-sm mb-3 ${
                                dataCompleteness.level === 'minimal'
                                  ? 'text-orange-700 dark:text-orange-300'
                                  : 'text-blue-700 dark:text-blue-300'
                              }`}>
                                {dataCompleteness.message}
                              </p>
                              
                              {dataCompleteness.suggestions && dataCompleteness.suggestions.length > 0 && (
                                <div className="space-y-3">
                                  {dataCompleteness.suggestions.map((suggestion, index) => (
                                    <div key={index} className="flex items-center justify-between p-3 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
                                      <div className="flex items-center space-x-3">
                                        <suggestion.icon className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                                        <div>
                                          <p className="font-medium text-gray-900 dark:text-white text-sm">
                                            {suggestion.text}
                                          </p>
                                          <p className="text-xs text-gray-600 dark:text-gray-400">
                                            {suggestion.description}
                                          </p>
                                        </div>
                                      </div>
                                      <Button 
                                        size="sm" 
                                        variant="outline"
                                        onClick={() => window.location.href = `/${suggestion.action}`}
                                        className="flex items-center space-x-1"
                                      >
                                        <span className="text-xs">Перейти</span>
                                        <ArrowRight className="h-3 w-3" />
                                      </Button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Smart Tips Tab */}
          <TabsContent value="tips" className="space-y-6">
            {tipsLoading ? (
              <Card>
                <CardHeader>
                  <Skeleton className="h-6 w-1/2" />
                  <Skeleton className="h-4 w-3/4" />
                </CardHeader>
                <CardContent className="space-y-3">
                  {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </CardContent>
              </Card>
            ) : smartTips?.tips ? (
              <Card className="border-yellow-200 dark:border-yellow-800">
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Lightbulb className="h-5 w-5 mr-2 text-yellow-600" />
                    Умные советы по расходам
                  </CardTitle>
                  <CardDescription>
                    Персональные рекомендации на основе ваших транзакций
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {smartTips.tips.map((tip, index) => (
                      <div 
                        key={index} 
                        className="flex items-start p-4 bg-yellow-50 dark:bg-yellow-950/20 rounded-lg"
                        data-testid={`tip-${index}`}
                      >
                        <Lightbulb className="h-5 w-5 text-yellow-600 mt-0.5 mr-3 flex-shrink-0" />
                        <p className="text-gray-700 dark:text-gray-300">{tip}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ) : tipsError ? (
              <Card className="border-red-200 dark:border-red-800">
                <CardContent className="text-center py-8">
                  <AlertTriangle className="h-12 w-12 mx-auto text-red-600 mb-4" />
                  <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                    {getErrorMessage(tipsError)?.title}
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400 mb-2">
                    {getErrorMessage(tipsError)?.message}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-500">
                    {getErrorMessage(tipsError)?.action}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="text-center py-8">
                  <Lightbulb className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                  <p className="text-gray-600 dark:text-gray-400">
                    Советы будут доступны после анализа ваших транзакций
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Goal Analysis Tab */}
          <TabsContent value="goals" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Target className="h-5 w-5 mr-2 text-indigo-600" />
                  Анализ достижимости целей
                </CardTitle>
                <CardDescription>
                  Выберите цель для получения детального AI анализа
                </CardDescription>
              </CardHeader>
              <CardContent>
                {goals && goals.length > 0 ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {goals.map((goal: any) => (
                        <Button
                          key={goal.id}
                          variant={selectedGoalId === goal.id ? "default" : "outline"}
                          className="p-4 h-auto text-left justify-start"
                          onClick={() => setSelectedGoalId(goal.id)}
                          data-testid={`select-goal-${goal.id}`}
                        >
                          <div className="space-y-1">
                            <p className="font-semibold">{goal.name || goal.title}</p>
                            <p className="text-sm opacity-70">
                              ${Number(goal.totalBudget || goal.total_budget || goal.targetAmount || 0).toLocaleString()} цель
                            </p>
                          </div>
                        </Button>
                      ))}
                    </div>

                    {selectedGoalId && (
                      <div className="mt-6">
                        {goalAnalysisLoading ? (
                          <Card>
                            <CardContent className="py-8">
                              <div className="flex items-center justify-center space-x-3">
                                <div className="animate-spin h-6 w-6 border-2 border-indigo-600 border-t-transparent rounded-full" />
                                <p>Анализирую достижимость цели...</p>
                              </div>
                            </CardContent>
                          </Card>
                        ) : goalAnalysis ? (
                          <Card className="border-indigo-200 dark:border-indigo-800">
                            <CardHeader>
                              <CardTitle className="flex items-center">
                                {goalAnalysis.feasible ? (
                                  <CheckCircle2 className="h-5 w-5 mr-2 text-green-600" />
                                ) : (
                                  <AlertTriangle className="h-5 w-5 mr-2 text-orange-600" />
                                )}
                                Результат анализа
                              </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-lg text-center">
                                  <p className="text-sm text-gray-600 dark:text-gray-400">
                                    Достижимость
                                  </p>
                                  <p className={`font-semibold text-lg ${
                                    goalAnalysis.feasible ? 'text-green-600' : 'text-orange-600'
                                  }`}>
                                    {goalAnalysis.feasible ? 'Реально' : 'Сложно'}
                                  </p>
                                </div>
                                <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-lg text-center">
                                  <p className="text-sm text-gray-600 dark:text-gray-400">
                                    Рекомендуемый срок
                                  </p>
                                  <p className="font-semibold text-lg text-blue-600">
                                    {goalAnalysis.recommendedTimeframe}
                                  </p>
                                </div>
                                <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-lg text-center">
                                  <p className="text-sm text-gray-600 dark:text-gray-400">
                                    Ежемесячно нужно
                                  </p>
                                  <p className="font-semibold text-lg text-indigo-600">
                                    ${goalAnalysis.monthlyContributionNeeded.toLocaleString()}
                                  </p>
                                </div>
                              </div>

                              <div className="space-y-3">
                                <h4 className="font-semibold text-gray-900 dark:text-white">
                                  Рекомендации:
                                </h4>
                                {goalAnalysis.suggestions.map((suggestion, index) => (
                                  <div 
                                    key={index} 
                                    className="p-3 bg-indigo-50 dark:bg-indigo-950/20 rounded-lg"
                                    data-testid={`goal-suggestion-${index}`}
                                  >
                                    <p className="text-gray-700 dark:text-gray-300">{suggestion}</p>
                                  </div>
                                ))}
                              </div>
                            </CardContent>
                          </Card>
                        ) : null}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Target className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                    <p className="text-gray-600 dark:text-gray-400">
                      Сначала создайте финансовые цели для анализа
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
    </PremiumFeatureGate>
  );
}