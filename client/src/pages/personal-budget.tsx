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
      <div className="container mx-auto px-4 py-8">
        {/* Навигация */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/">
            <Button variant="outline" size="sm" data-testid="button-back-dashboard">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Назад к общему бюджету
            </Button>
          </Link>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-pink-600 bg-clip-text text-transparent">
            Персональные бюджеты
          </h1>
        </div>

        {/* Табы для календаря, загрузки чеков и кошельков */}
        <Tabs defaultValue="calendar" className="w-full">
          <TabsList className="grid w-full grid-cols-3 max-w-2xl mx-auto mb-8">
            <TabsTrigger value="calendar" className="flex items-center gap-2" data-testid="tab-calendar">
              <Calendar className="w-4 h-4" />
              Календарь
            </TabsTrigger>
            <TabsTrigger value="wallets" className="flex items-center gap-2" data-testid="tab-wallets">
              <Wallet className="w-4 h-4" />
              Кошельки
            </TabsTrigger>
            <TabsTrigger value="receipt" className="flex items-center gap-2" data-testid="tab-receipt">
              <Camera className="w-4 h-4" />
              Загрузить чек
            </TabsTrigger>
          </TabsList>

          <TabsContent value="calendar" className="space-y-8">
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