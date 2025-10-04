import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Camera, Calendar, Wallet } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PersonalBudget from "@/components/personal-budget";
import { ReceiptUpload } from "@/components/receipt-upload";
import WalletManagement from "@/components/wallet-management";
import { CalendarSkeleton } from "@/components/skeletons";
import type { Partner } from "@shared/schema";

export default function PersonalBudgetPage() {
  const { data: partners = [], isLoading } = useQuery<Partner[]>({
    queryKey: ["/api/partners"],
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-pink-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
        <div className="container mx-auto px-4 py-8">
          {/* Навигация skeleton */}
          <div className="flex items-center gap-4 mb-8">
            <div className="h-9 w-48 bg-gray-200 dark:bg-gray-700 rounded-md animate-pulse" />
            <div className="h-8 w-64 bg-gray-200 dark:bg-gray-700 rounded-md animate-pulse" />
          </div>
          
          {/* Calendar skeleton */}
          <CalendarSkeleton />
        </div>
      </div>
    );
  }

  const partnerA = partners.find(p => p.color === 'blue');
  const partnerB = partners.find(p => p.color === 'pink');

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-pink-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <div className="container mx-auto px-2 sm:px-4 py-3 sm:py-6 lg:py-8">
        {/* Навигация */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 mb-4 sm:mb-8">
          <Link href="/">
            <Button variant="outline" size="sm" data-testid="button-back-dashboard" className="h-8 sm:h-9">
              <ArrowLeft className="h-3 w-3 sm:h-4 sm:w-4 mr-2" />
              <span className="text-xs sm:text-sm">Назад к общему бюджету</span>
            </Button>
          </Link>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold bg-gradient-to-r from-blue-600 to-pink-600 bg-clip-text text-transparent">
            Персональные бюджеты
          </h1>
        </div>

        {/* Табы для календаря, загрузки чеков и кошельков */}
        <Tabs defaultValue="calendar" className="w-full">
          <TabsList className="grid w-full grid-cols-3 max-w-2xl mx-auto mb-4 sm:mb-8 h-auto">
            <TabsTrigger value="calendar" className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm px-2 sm:px-3 py-2" data-testid="tab-calendar">
              <Calendar className="w-3 h-3 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">Календарь</span>
              <span className="sm:hidden">Кал.</span>
            </TabsTrigger>
            <TabsTrigger value="wallets" className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm px-2 sm:px-3 py-2" data-testid="tab-wallets">
              <Wallet className="w-3 h-3 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">Кошельки</span>
              <span className="sm:hidden">Кош.</span>
            </TabsTrigger>
            <TabsTrigger value="receipt" className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm px-2 sm:px-3 py-2" data-testid="tab-receipt">
              <Camera className="w-3 h-3 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">Загрузить чек</span>
              <span className="sm:hidden">Чек</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="calendar" className="space-y-4 sm:space-y-8">
            {partnerA && (
              <PersonalBudget partner={partnerA} />
            )}
            
            {partnerB && (
              <PersonalBudget partner={partnerB} />
            )}
            
            {partners.length === 0 && (
              <div className="text-center py-12">
                <p className="text-gray-500 mb-4">Нет данных о партнерах</p>
                <Link href="/">
                  <Button data-testid="button-setup-partners">
                    Настроить партнеров
                  </Button>
                </Link>
              </div>
            )}
          </TabsContent>

          <TabsContent value="wallets" className="space-y-8">
            {partnerA && (
              <div>
                <h2 className="text-2xl font-bold mb-4 text-blue-600">
                  {partnerA.name} - Кошельки
                </h2>
                <WalletManagement partner={partnerA} />
              </div>
            )}
            
            {partnerB && (
              <div className="mt-8">
                <h2 className="text-2xl font-bold mb-4 text-pink-600">
                  {partnerB.name} - Кошельки
                </h2>
                <WalletManagement partner={partnerB} />
              </div>
            )}
            
            {partners.length === 0 && (
              <div className="text-center py-12">
                <p className="text-gray-500 mb-4">Нет данных о партнерах</p>
                <Link href="/">
                  <Button data-testid="button-setup-partners-wallets">
                    Настроить партнеров
                  </Button>
                </Link>
              </div>
            )}
          </TabsContent>

          <TabsContent value="receipt">
            <div className="max-w-4xl mx-auto">
              <div className="text-center mb-6">
                <h2 className="text-2xl font-bold mb-2">📱 Загрузка чеков</h2>
                <p className="text-gray-600">
                  Сфотографируйте чек и мы автоматически создадим транзакцию
                </p>
              </div>
              <ReceiptUpload 
                onTransactionCreated={() => {
                  // Refresh partners data when transaction is created
                  window.location.reload();
                }}
              />
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}