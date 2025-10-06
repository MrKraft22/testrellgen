import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import WalletManagement from "@/components/wallet-management";
import type { Partner } from "@shared/schema";

export default function WalletsPage() {
  const { data: partners = [], isLoading, error } = useQuery<Partner[]>({
    queryKey: ["/api/partners"],
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-pink-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center gap-4 mb-8">
            <div className="h-9 w-48 bg-gray-200 dark:bg-gray-700 rounded-md animate-pulse" />
            <div className="h-8 w-64 bg-gray-200 dark:bg-gray-700 rounded-md animate-pulse" />
          </div>
          <div className="space-y-4">
            <div className="h-64 bg-gray-200 dark:bg-gray-700 rounded-lg animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  // Handle authentication error - redirect to login
  if (error) {
    console.error('Failed to load partners:', error);
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-pink-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
        <div className="container mx-auto px-4 py-8">
          <div className="text-center py-12">
            <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-200 mb-4">
              Требуется авторизация
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              Пожалуйста, войдите в систему для управления кошельками
            </p>
            <Link href="/login">
              <Button data-testid="button-go-to-login">
                Войти в систему
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const partnerA = partners.find(p => p.color === 'blue');
  const partnerB = partners.find(p => p.color === 'pink');

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-pink-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <div className="container mx-auto px-2 sm:px-4 py-3 sm:py-6 lg:py-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 mb-4 sm:mb-8">
          <Link href="/">
            <Button variant="outline" size="sm" data-testid="button-back-dashboard" className="h-8 sm:h-9">
              <ArrowLeft className="h-3 w-3 sm:h-4 sm:w-4 mr-2" />
              <span className="text-xs sm:text-sm">Назад к дашборду</span>
            </Button>
          </Link>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold bg-gradient-to-r from-blue-600 to-pink-600 bg-clip-text text-transparent">
            Управление кошельками
          </h1>
        </div>

        <div className="space-y-4 sm:space-y-8">
          {partnerA && (
            <div>
              <h2 className="text-lg sm:text-xl lg:text-2xl font-bold mb-3 sm:mb-4 text-blue-600">
                {partnerA.name} - Кошельки
              </h2>
              <WalletManagement partner={partnerA} />
            </div>
          )}
          
          {partnerB && (
            <div className="mt-4 sm:mt-8">
              <h2 className="text-lg sm:text-xl lg:text-2xl font-bold mb-3 sm:mb-4 text-pink-600">
                {partnerB.name} - Кошельки
              </h2>
              <WalletManagement partner={partnerB} />
            </div>
          )}
          
          {partners.length === 0 && (
            <div className="text-center py-12">
              <p className="text-gray-500 dark:text-gray-400 mb-4">
                Для управления кошельками необходимо сначала создать партнёра
              </p>
              <Link href="/">
                <Button data-testid="button-setup-partners">
                  Настроить партнеров
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
